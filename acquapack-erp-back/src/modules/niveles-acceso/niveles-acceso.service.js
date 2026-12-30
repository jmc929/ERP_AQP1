const { pool } = require("../../config/db");
const { env } = require("../../config/env");
const { logger } = require("../../common/logger");
const {
	PERMISOS_CATALOGO,
	TODOS_LOS_CODIGOS_PERMISOS,
	CODIGOS_PERMISOS_OPERARIO_DEFAULT,
	CODIGOS_PERMISOS_ADMIN_DEFAULT,
	MAPA_CATALOGO_POR_CODIGO,
	normalizarCodigosPermisos,
	construirArbolPermisos,
	esNombreRolSuperAdmin,
} = require("./permisos.catalogo");

const OPERARIO_ROLE_IDS = new Set([8, 9, 10, 11]);
const CACHE_TTL_MS = 15_000;

/**
 * Servicio para el módulo Niveles de Acceso (RBAC dinámico por rol y usuarios por rol).
 */
class NivelesAccesoService {
	constructor() {
		this._cacheUsuarios = new Map();
		this._catalogoSincronizado = false;
	}

	/**
	 * Invalida la caché en memoria de permisos por usuario (se invoca al cambiar permisos o roles).
	 */
	invalidarCachePermisos() {
		this._cacheUsuarios.clear();
	}

	/**
	 * Determina permisos de respaldo a partir de la lista de roles (usado si la tabla aún no existe o en mocks de test).
	 * @param {Array<Object>} roles
	 * @returns {{ es_super_admin: boolean, permisos: string[] }}
	 */
	obtenerPermisosFallbackPorRoles(roles = []) {
		const listaRoles = Array.isArray(roles) ? roles : [];
		const esSuper = listaRoles.some((r) =>
			esNombreRolSuperAdmin(r?.nombre_rol || r?.nombre)
		);
		if (esSuper) {
			return {
				es_super_admin: true,
				permisos: [...TODOS_LOS_CODIGOS_PERMISOS],
			};
		}

		if (listaRoles.length === 0) {
			return {
				es_super_admin: false,
				permisos: [],
			};
		}

		const tieneRolNoOperario = listaRoles.some(
			(r) => !OPERARIO_ROLE_IDS.has(Number(r?.id_rol))
		);
		if (!tieneRolNoOperario) {
			return {
				es_super_admin: false,
				permisos: [...CODIGOS_PERMISOS_OPERARIO_DEFAULT],
			};
		}

		return {
			es_super_admin: false,
			permisos: [...CODIGOS_PERMISOS_ADMIN_DEFAULT],
		};
	}

	/**
	 * Resuelve los permisos efectivos de un usuario autenticado uniendo todos sus roles activos.
	 * @param {Object} user - Objeto `req.user` ({ id / id_usuarios, roles })
	 * @returns {Promise<{ es_super_admin: boolean, roles: Array<Object>, permisos: string[] }>}
	 */
	async obtenerPermisosEfectivosUsuario(user) {
		const rolesToken = Array.isArray(user?.roles) ? user.roles : [];
		const idUsuario = Number(user?.id_usuarios ?? user?.id);
		if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
			return {
				es_super_admin: false,
				roles: [],
				permisos: [],
			};
		}

		const usarCache = env.NODE_ENV !== "test";
		if (usarCache) {
			const entrada = this._cacheUsuarios.get(idUsuario);
			if (entrada && entrada.expiraEn > Date.now()) {
				return entrada.valor;
			}
		}

		try {
			const result = await pool.query(
				`
				SELECT
					true AS __permisos_query,
					COALESCE(
						(
							SELECT json_agg(
								json_build_object(
									'id_rol', r2.id_rol,
									'nombre_rol', r2.nombre
								)
								ORDER BY r2.id_rol ASC
							)
							FROM public.usuarios_x_rol uxr2
							JOIN public.rol r2 ON r2.id_rol = uxr2.id_rol
							WHERE uxr2.id_usuarios = $1
						),
						'[]'::json
					) AS roles,
					COALESCE(
						(
							SELECT ARRAY_AGG(DISTINCT p.codigo)
							FROM public.usuarios_x_rol uxr3
							JOIN public.tbl_rol_permisos rp ON rp.id_rol = uxr3.id_rol
							JOIN public.tbl_permisos p ON p.id_permiso = rp.id_permiso AND p.activo = true
							WHERE uxr3.id_usuarios = $1
						),
						ARRAY[]::varchar[]
					) AS codigos
				`,
				[idUsuario]
			);

			const fila = result?.rows?.[0];
			if (!fila || fila.__permisos_query !== true) {
				const fallback = this.obtenerPermisosFallbackPorRoles(rolesToken);
				return {
					...fallback,
					roles: rolesToken,
				};
			}

			const rolesDb =
				typeof fila.roles === "string"
					? JSON.parse(fila.roles)
					: Array.isArray(fila.roles)
						? fila.roles
						: [];

			if (rolesDb.some((r) => esNombreRolSuperAdmin(r?.nombre_rol || r?.nombre))) {
				const valorSuper = {
					es_super_admin: true,
					roles: rolesDb,
					permisos: [...TODOS_LOS_CODIGOS_PERMISOS],
				};
				if (usarCache) {
					this._cacheUsuarios.set(idUsuario, {
						valor: valorSuper,
						expiraEn: Date.now() + CACHE_TTL_MS,
					});
				}
				return valorSuper;
			}

			const codigosNormalizados = normalizarCodigosPermisos(
				Array.isArray(fila.codigos) ? fila.codigos : []
			);

			const valor = {
				es_super_admin: false,
				roles: rolesDb,
				permisos: codigosNormalizados,
			};

			if (usarCache) {
				this._cacheUsuarios.set(idUsuario, {
					valor,
					expiraEn: Date.now() + CACHE_TTL_MS,
				});
			}

			return valor;
		} catch (error) {
			if (env.NODE_ENV !== "test") {
				// Solo se usa el perfil de respaldo si la migración 0010 aún no se aplicó (42P01: tabla inexistente).
				// Ante cualquier otro fallo de BD no se confía en los roles del token.
				if (error?.code !== "42P01") {
					throw error;
				}
				logger.warn(
					{ err: error, idUsuario },
					"Fallo consultando tbl_rol_permisos; aplicando perfil fallback por rol"
				);
			}
			const fallback = this.obtenerPermisosFallbackPorRoles(rolesToken);
			return {
				...fallback,
				roles: rolesToken,
			};
		}
	}

	/**
	 * Sincroniza de forma idempotente el catálogo en BD si falta algún código nuevo del código fuente.
	 */
	async sincronizarCatalogoEnBd() {
		if (this._catalogoSincronizado && env.NODE_ENV !== "test") {
			return;
		}
		const valores = [];
		const placeholders = [];
		let idx = 1;

		for (const item of PERMISOS_CATALOGO) {
			placeholders.push(
				`($${idx++}, $${idx++}, $${idx++}, $${idx++}, $${idx++}, $${idx++}, $${idx++}, true)`
			);
			valores.push(
				item.codigo,
				item.codigo_padre,
				item.nivel,
				item.nombre,
				item.descripcion,
				item.ruta,
				item.orden
			);
		}

		await pool.query(
			`
			INSERT INTO public.tbl_permisos (
				codigo, codigo_padre, nivel, nombre, descripcion, ruta, orden, activo
			)
			VALUES ${placeholders.join(", ")}
			ON CONFLICT (codigo) DO UPDATE SET
				codigo_padre = EXCLUDED.codigo_padre,
				nivel = EXCLUDED.nivel,
				nombre = EXCLUDED.nombre,
				descripcion = EXCLUDED.descripcion,
				ruta = EXCLUDED.ruta,
				orden = EXCLUDED.orden,
				activo = true
			`,
			valores
		);
		this._catalogoSincronizado = true;
	}

	/**
	 * Obtiene el catálogo completo de permisos (lista plana y árbol jerárquico).
	 */
	async obtenerCatalogoPermisos() {
		await this.sincronizarCatalogoEnBd().catch(() => {});
		const result = await pool.query(
			`
			SELECT
				id_permiso,
				codigo,
				codigo_padre,
				nivel,
				nombre,
				descripcion,
				ruta,
				orden,
				activo
			FROM public.tbl_permisos
			WHERE activo = true
			ORDER BY orden ASC, id_permiso ASC
			`
		);

		const lista =
			Array.isArray(result.rows) && result.rows.length > 0
				? result.rows
				: PERMISOS_CATALOGO;

		return {
			catalogo: lista,
			arbol: construirArbolPermisos(lista),
			total: lista.length,
		};
	}

	/**
	 * Obtiene todos los roles con sus permisos activos, usuarios asignados y directorio de usuarios disponibles.
	 */
	async obtenerRolesDetallados() {
		await this.sincronizarCatalogoEnBd().catch(() => {});

		const [rolesRes, permisosPorRolRes, usuariosRes] = await Promise.all([
			pool.query(
				`
				SELECT id_rol, nombre
				FROM public.rol
				ORDER BY id_rol ASC
				`
			),
			pool.query(
				`
				SELECT rp.id_rol, p.codigo
				FROM public.tbl_rol_permisos rp
				JOIN public.tbl_permisos p ON p.id_permiso = rp.id_permiso
				WHERE p.activo = true
				ORDER BY p.orden ASC
				`
			),
			pool.query(
				`
				SELECT
					u.id_usuarios,
					u.documento,
					u.nombre,
					u.apellido,
					u.correo_electronico,
					u.fecha_egreso,
					u.id_estado,
					e.nombre AS estado_nombre,
					COALESCE(
						json_agg(
							DISTINCT jsonb_build_object(
								'id_rol', r.id_rol,
								'nombre_rol', r.nombre
							)
						) FILTER (WHERE r.id_rol IS NOT NULL),
						'[]'::json
					) AS roles
				FROM public.usuarios u
				LEFT JOIN public.estado e ON e.id_estado = u.id_estado
				LEFT JOIN public.usuarios_x_rol uxr ON uxr.id_usuarios = u.id_usuarios
				LEFT JOIN public.rol r ON r.id_rol = uxr.id_rol
				GROUP BY
					u.id_usuarios,
					u.documento,
					u.nombre,
					u.apellido,
					u.correo_electronico,
					u.fecha_egreso,
					u.id_estado,
					e.nombre
				ORDER BY u.nombre ASC NULLS LAST, u.apellido ASC NULLS LAST
				`
			),
		]);

		const mapaCodigosPorRol = new Map();
		for (const row of permisosPorRolRes.rows || []) {
			const idRol = Number(row.id_rol);
			const lista = mapaCodigosPorRol.get(idRol) || [];
			lista.push(row.codigo);
			mapaCodigosPorRol.set(idRol, lista);
		}

		const todosUsuarios = (usuariosRes.rows || []).map((u) => {
			const roles =
				typeof u.roles === "string"
					? JSON.parse(u.roles)
					: Array.isArray(u.roles)
						? u.roles
						: [];
			const estLower = String(u.estado_nombre || "").toLowerCase();
			const activo =
				!(Number(u.id_estado) === 2 || estLower.includes("inactivo") || Boolean(u.fecha_egreso));
			return {
				id_usuarios: Number(u.id_usuarios),
				documento: u.documento || "",
				nombre: u.nombre || "",
				apellido: u.apellido || "",
				correo_electronico: u.correo_electronico || null,
				fecha_egreso: u.fecha_egreso || null,
				id_estado: u.id_estado,
				estado_nombre: u.estado_nombre || (activo ? "Activo" : "Inactivo"),
				activo,
				roles,
			};
		});

		const roles = (rolesRes.rows || [])
			.map((rolRow) => {
				const idRol = Number(rolRow.id_rol);
				const esSuperAdmin = esNombreRolSuperAdmin(rolRow.nombre);
				const permisos = esSuperAdmin
					? [...TODOS_LOS_CODIGOS_PERMISOS]
					: normalizarCodigosPermisos(mapaCodigosPorRol.get(idRol) || []);

				const usuariosDelRol = todosUsuarios
					.filter((u) => u.roles.some((r) => Number(r.id_rol) === idRol))
					.map((u) => ({
						...u,
						otros_roles: u.roles.filter((r) => Number(r.id_rol) !== idRol),
					}));

				const totalUsuariosActivos = usuariosDelRol.filter((u) => u.activo).length;

				return {
					id_rol: idRol,
					nombre: rolRow.nombre || `Rol #${idRol}`,
					es_super_admin: esSuperAdmin,
					es_operario_planta: !esSuperAdmin && OPERARIO_ROLE_IDS.has(idRol),
					total_permisos: permisos.length,
					permisos,
					total_usuarios: usuariosDelRol.length,
					total_usuarios_activos: totalUsuariosActivos,
					usuarios: usuariosDelRol,
				};
			})
			.sort((a, b) => {
				if (a.es_super_admin !== b.es_super_admin) {
					return a.es_super_admin ? -1 : 1;
				}
				return String(a.nombre).localeCompare(String(b.nombre), "es");
			});

		return {
			roles,
			usuarios_directorio: todosUsuarios,
		};
	}

	/**
	 * Impide que se otorgue o altere un Super Administrador desde el módulo de usuarios sin serlo.
	 * @param {{ query: Function }} db - Pool o cliente de la transacción en curso
	 * @param {Object} opciones
	 * @param {number|null} [opciones.idUsuario] - Usuario a modificar (null al crear)
	 * @param {Array<number>} [opciones.roles] - Roles que quedarían asignados (undefined si no cambian)
	 * @param {boolean} [opciones.ejecutorEsSuperAdmin]
	 * @param {number|null} [opciones.idEjecutor]
	 */
	async validarCambioUsuario(
		db,
		{ idUsuario = null, roles, ejecutorEsSuperAdmin = false, idEjecutor = null } = {}
	) {
		const rechazar = (mensaje, statusCode) => {
			const err = new Error(mensaje);
			err.statusCode = statusCode;
			throw err;
		};
		const incluyeSuper = (result) =>
			(result?.rows || []).some((r) => esNombreRolSuperAdmin(r?.nombre));

		const esMismoUsuario = idUsuario !== null && Number(idEjecutor) === Number(idUsuario);
		const cambiaRoles = Array.isArray(roles);

		if (ejecutorEsSuperAdmin && !(esMismoUsuario && cambiaRoles)) {
			return;
		}

		const otorgaSuper =
			cambiaRoles && roles.length > 0
				? incluyeSuper(
						await db.query("SELECT nombre FROM public.rol WHERE id_rol = ANY($1::int[])", [roles])
					)
				: false;

		if (ejecutorEsSuperAdmin) {
			if (!otorgaSuper) {
				rechazar("No puedes quitarte a ti mismo el rol de Super Administrador", 400);
			}
			return;
		}

		if (otorgaSuper) {
			rechazar("Solo un Super Administrador puede asignar el rol Super Administrador", 403);
		}

		if (idUsuario !== null) {
			const rolesActuales = await db.query(
				`SELECT r.nombre
				 FROM public.usuarios_x_rol uxr
				 JOIN public.rol r ON r.id_rol = uxr.id_rol
				 WHERE uxr.id_usuarios = $1`,
				[idUsuario]
			);
			if (incluyeSuper(rolesActuales)) {
				rechazar("Solo un Super Administrador puede modificar a otro Super Administrador", 403);
			}
		}
	}

	/**
	 * Actualiza la lista completa de interruptores de permisos activos para un rol.
	 * @param {number} idRol
	 * @param {string[]} codigosPermisos
	 */
	async actualizarPermisosRol(idRol, codigosPermisos) {
		const idRolNum = Number(idRol);
		if (!Number.isInteger(idRolNum) || idRolNum <= 0) {
			const err = new Error("ID de rol inválido");
			err.statusCode = 400;
			throw err;
		}
		if (!Array.isArray(codigosPermisos)) {
			const err = new Error("El campo permisos debe ser un arreglo de códigos");
			err.statusCode = 400;
			throw err;
		}

		// Validar que no se envíen códigos inexistentes
		const codigosInvalidos = codigosPermisos.filter(
			(c) => typeof c !== "string" || !MAPA_CATALOGO_POR_CODIGO.has(c.trim())
		);
		if (codigosInvalidos.length > 0) {
			const err = new Error(`Código(s) de permiso no válido(s): ${codigosInvalidos.join(", ")}`);
			err.statusCode = 400;
			throw err;
		}

		await this.sincronizarCatalogoEnBd().catch(() => {});

		const rolRes = await pool.query(
			"SELECT id_rol, nombre FROM public.rol WHERE id_rol = $1",
			[idRolNum]
		);
		if (rolRes.rows.length === 0) {
			const err = new Error("Rol no encontrado");
			err.statusCode = 404;
			throw err;
		}

		const rol = rolRes.rows[0];
		if (esNombreRolSuperAdmin(rol.nombre)) {
			const err = new Error(
				"El rol Super Administrador tiene acceso total permanente y sus permisos no pueden desactivarse"
			);
			err.statusCode = 400;
			throw err;
		}

		const codigosNormalizados = normalizarCodigosPermisos(codigosPermisos);
		const client = await pool.connect();

		try {
			await client.query("BEGIN");

			await client.query("DELETE FROM public.tbl_rol_permisos WHERE id_rol = $1", [
				idRolNum,
			]);

			if (codigosNormalizados.length > 0) {
				await client.query(
					`
					INSERT INTO public.tbl_rol_permisos (id_rol, id_permiso)
					SELECT $1, p.id_permiso
					FROM public.tbl_permisos p
					WHERE p.codigo = ANY($2::varchar[])
					ON CONFLICT (id_rol, id_permiso) DO NOTHING
					`,
					[idRolNum, codigosNormalizados]
				);
			}

			await client.query("COMMIT");
		} catch (error) {
			await client.query("ROLLBACK");
			throw error;
		} finally {
			client.release();
		}

		this.invalidarCachePermisos();
		logger.info(
			{ idRol: idRolNum, rol: rol.nombre, totalPermisos: codigosNormalizados.length },
			"Permisos de rol actualizados exitosamente"
		);

		return {
			id_rol: idRolNum,
			nombre: rol.nombre,
			permisos: codigosNormalizados,
			total_permisos: codigosNormalizados.length,
		};
	}

	/**
	 * Asigna un usuario existente a un rol evitando duplicados en usuarios_x_rol.
	 * @param {number} idRol
	 * @param {number} idUsuario
	 */
	async asignarUsuarioARol(idRol, idUsuario, ejecutorEsSuperAdmin = true) {
		const idRolNum = Number(idRol);
		const idUsuarioNum = Number(idUsuario);

		if (!Number.isInteger(idRolNum) || idRolNum <= 0) {
			const err = new Error("ID de rol inválido");
			err.statusCode = 400;
			throw err;
		}
		if (!Number.isInteger(idUsuarioNum) || idUsuarioNum <= 0) {
			const err = new Error("ID de usuario inválido");
			err.statusCode = 400;
			throw err;
		}

		const [rolRes, usuarioRes, existeRes] = await Promise.all([
			pool.query("SELECT id_rol, nombre FROM public.rol WHERE id_rol = $1", [idRolNum]),
			pool.query(
				"SELECT id_usuarios, nombre, apellido, documento FROM public.usuarios WHERE id_usuarios = $1",
				[idUsuarioNum]
			),
			pool.query(
				"SELECT id_usuarios_x_rol FROM public.usuarios_x_rol WHERE id_usuarios = $1 AND id_rol = $2 LIMIT 1",
				[idUsuarioNum, idRolNum]
			),
		]);

		if (rolRes.rows.length === 0) {
			const err = new Error("Rol no encontrado");
			err.statusCode = 404;
			throw err;
		}
		if (!ejecutorEsSuperAdmin && esNombreRolSuperAdmin(rolRes.rows[0].nombre)) {
			const err = new Error(
				"Solo un Super Administrador puede asignar usuarios al rol Super Administrador"
			);
			err.statusCode = 403;
			throw err;
		}
		if (usuarioRes.rows.length === 0) {
			const err = new Error("Usuario no encontrado");
			err.statusCode = 404;
			throw err;
		}

		if (existeRes.rows.length === 0) {
			await pool.query(
				"INSERT INTO public.usuarios_x_rol (id_usuarios, id_rol) VALUES ($1, $2)",
				[idUsuarioNum, idRolNum]
			);
		}

		this.invalidarCachePermisos();
		logger.info(
			{ idRol: idRolNum, idUsuario: idUsuarioNum },
			"Usuario asignado a rol desde Niveles de Acceso"
		);

		return {
			rol: rolRes.rows[0],
			usuario: usuarioRes.rows[0],
			ya_asignado: existeRes.rows.length > 0,
		};
	}

	/**
	 * Retira un usuario de un rol protegiendo que siempre quede al menos un Super Administrador activo.
	 * @param {number} idRol
	 * @param {number} idUsuario
	 * @param {number|null} idUsuarioEjecutor
	 */
	async quitarUsuarioDeRol(
		idRol,
		idUsuario,
		idUsuarioEjecutor = null,
		ejecutorEsSuperAdmin = true
	) {
		const idRolNum = Number(idRol);
		const idUsuarioNum = Number(idUsuario);

		if (!Number.isInteger(idRolNum) || idRolNum <= 0) {
			const err = new Error("ID de rol inválido");
			err.statusCode = 400;
			throw err;
		}
		if (!Number.isInteger(idUsuarioNum) || idUsuarioNum <= 0) {
			const err = new Error("ID de usuario inválido");
			err.statusCode = 400;
			throw err;
		}

		const rolRes = await pool.query(
			"SELECT id_rol, nombre FROM public.rol WHERE id_rol = $1",
			[idRolNum]
		);
		if (rolRes.rows.length === 0) {
			const err = new Error("Rol no encontrado");
			err.statusCode = 404;
			throw err;
		}

		const rol = rolRes.rows[0];
		if (esNombreRolSuperAdmin(rol.nombre)) {
			if (!ejecutorEsSuperAdmin) {
				const err = new Error(
					"Solo un Super Administrador puede retirar usuarios del rol Super Administrador"
				);
				err.statusCode = 403;
				throw err;
			}
			if (idUsuarioEjecutor && Number(idUsuarioEjecutor) === idUsuarioNum) {
				const err = new Error(
					"No puedes quitarte a ti mismo el rol de Super Administrador"
				);
				err.statusCode = 400;
				throw err;
			}

			const conteoSuperRes = await pool.query(
				`
				SELECT COUNT(DISTINCT u.id_usuarios)::int AS total_activos
				FROM public.usuarios_x_rol uxr
				JOIN public.rol r ON r.id_rol = uxr.id_rol
				JOIN public.usuarios u ON u.id_usuarios = uxr.id_usuarios
				LEFT JOIN public.estado e ON e.id_estado = u.id_estado
				WHERE u.id_usuarios != $1
				  AND (
					LOWER(TRIM(COALESCE(r.nombre, ''))) LIKE '%super administrador%'
					OR LOWER(TRIM(COALESCE(r.nombre, ''))) LIKE '%superadministrador%'
					OR LOWER(TRIM(COALESCE(r.nombre, ''))) = 'super admin'
				  )
				  AND NOT (
					u.id_estado = 2
					OR LOWER(COALESCE(e.nombre, '')) LIKE '%inactivo%'
					OR u.fecha_egreso IS NOT NULL
				  )
				`,
				[idUsuarioNum]
			);

			const restantes = Number(conteoSuperRes.rows?.[0]?.total_activos) || 0;
			if (restantes < 1) {
				const err = new Error(
					"Debe permanecer al menos un usuario activo con rol Super Administrador"
				);
				err.statusCode = 400;
				throw err;
			}
		}

		const deleteRes = await pool.query(
			"DELETE FROM public.usuarios_x_rol WHERE id_usuarios = $1 AND id_rol = $2 RETURNING id_usuarios_x_rol",
			[idUsuarioNum, idRolNum]
		);

		if (deleteRes.rows.length === 0) {
			const err = new Error("El usuario no pertenece a este rol");
			err.statusCode = 404;
			throw err;
		}

		this.invalidarCachePermisos();
		logger.info(
			{ idRol: idRolNum, idUsuario: idUsuarioNum, ejecutor: idUsuarioEjecutor },
			"Usuario retirado del rol desde Niveles de Acceso"
		);

		return true;
	}
}

module.exports = new NivelesAccesoService();
