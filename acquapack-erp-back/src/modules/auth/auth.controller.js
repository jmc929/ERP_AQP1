const { pool } = require("../../config/db");
const { env } = require("../../config/env");
const { logger } = require("../../common/logger");
const { hashPassword, verifyPassword } = require("../../common/security/password");
const { signToken } = require("../../common/security/jwt");
const nivelesAccesoService = require("../niveles-acceso/niveles-acceso.service");
const {
	TODOS_LOS_CODIGOS_PERMISOS,
	normalizarCodigosPermisos,
	esNombreRolSuperAdmin,
} = require("../niveles-acceso/permisos.catalogo");

function esUsuarioActivo(usuario) {
	if (usuario.estado_nombre !== undefined && usuario.estado_nombre !== null) {
		return String(usuario.estado_nombre).trim().toLowerCase() === "activo";
	}
	return Number(usuario.id_estado) === 1;
}

async function login(req, res) {
	try {
		const { documento, password } = req.body;

		if (!documento || !password) {
			return res.status(400).json({
				error: "Campos requeridos faltantes",
				message: "El documento y la contraseña son obligatorios",
			});
		}

		logger.info({ documento }, "Intentando autenticar usuario");

		const query = `
			SELECT 
				u.id_usuarios,
				u.documento,
				u.nombre,
				u.apellido,
				u.correo_electronico,
				u.id_estado,
				u.password,
				e.nombre as estado_nombre,
				COALESCE(
					json_agg(
						json_build_object(
							'id_rol', r.id_rol,
							'nombre_rol', r.nombre
						)
					) FILTER (WHERE r.id_rol IS NOT NULL),
					'[]'::json
				) as roles,
				true as __has_permisos_col,
				COALESCE(
					(
						SELECT ARRAY_AGG(DISTINCT p.codigo)
						FROM public.usuarios_x_rol uxr_p
						JOIN public.tbl_rol_permisos rp ON rp.id_rol = uxr_p.id_rol
						JOIN public.tbl_permisos p ON p.id_permiso = rp.id_permiso AND p.activo = true
						WHERE uxr_p.id_usuarios = u.id_usuarios
					),
					ARRAY[]::varchar[]
				) as permisos_codigos
			FROM usuarios u
			LEFT JOIN public.estado e ON u.id_estado = e.id_estado
			LEFT JOIN usuarios_x_rol uxr ON u.id_usuarios = uxr.id_usuarios
			LEFT JOIN rol r ON uxr.id_rol = r.id_rol
			WHERE u.documento = $1
			GROUP BY u.id_usuarios, u.documento, u.nombre, u.apellido, u.correo_electronico, u.id_estado, u.password, e.nombre
		`;

		const result = await pool.query(query, [documento]);

		if (result.rows.length === 0) {
			logger.warn({ documento }, "Intento de login fallido - usuario no encontrado");
			return res.status(401).json({
				error: "Credenciales inválidas",
				message: "El documento o la contraseña son incorrectos",
			});
		}

		const fila = result.rows[0];
		const { valid, needsRehash } = await verifyPassword(String(password), fila.password);

		if (!valid) {
			logger.warn({ documento }, "Intento de login fallido - contraseña incorrecta");
			return res.status(401).json({
				error: "Credenciales inválidas",
				message: "El documento o la contraseña son incorrectos",
			});
		}

		if (!esUsuarioActivo(fila)) {
			logger.warn({ documento, idEstado: fila.id_estado }, "Intento de login bloqueado - usuario inactivo");
			return res.status(403).json({
				error: "Usuario inactivo",
				message: "Su cuenta no se encuentra activa. Contacte al administrador.",
			});
		}

		// Migración transparente de contraseñas heredadas en texto plano a hash scrypt
		if (needsRehash) {
			try {
				const nuevoHash = await hashPassword(String(password));
				await pool.query("UPDATE usuarios SET password = $1 WHERE id_usuarios = $2", [
					nuevoHash,
					fila.id_usuarios,
				]);
				logger.info({ usuarioId: fila.id_usuarios }, "Contraseña migrada automáticamente a hash scrypt");
			} catch (rehashError) {
				logger.warn({ err: rehashError, usuarioId: fila.id_usuarios }, "No se pudo migrar contraseña a hash");
			}
		}

		const roles = typeof fila.roles === "string" ? JSON.parse(fila.roles) : (fila.roles || []);
		const esSuperAdmin = roles.some((r) =>
			esNombreRolSuperAdmin(r?.nombre_rol || r?.nombre)
		);

		let permisos;
		if (esSuperAdmin) {
			permisos = [...TODOS_LOS_CODIGOS_PERMISOS];
		} else if (fila.__has_permisos_col === true) {
			permisos = normalizarCodigosPermisos(
				Array.isArray(fila.permisos_codigos) ? fila.permisos_codigos : []
			);
		} else {
			permisos = nivelesAccesoService.obtenerPermisosFallbackPorRoles(roles).permisos;
		}

		const usuario = {
			id_usuarios: fila.id_usuarios,
			documento: fila.documento,
			nombre: fila.nombre,
			apellido: fila.apellido,
			correo_electronico: fila.correo_electronico,
			id_estado: fila.id_estado,
			roles,
			es_super_admin: esSuperAdmin,
			permisos,
		};

		const token = signToken(
			{
				sub: usuario.id_usuarios,
				id_usuarios: usuario.id_usuarios,
				documento: usuario.documento,
				roles: usuario.roles,
			},
			{
				secret: env.JWT_SECRET,
				expiresIn: env.JWT_EXPIRES_IN,
			}
		);

		logger.info({ documento, usuarioId: usuario.id_usuarios }, "Usuario autenticado exitosamente");

		return res.json({
			success: true,
			message: "Login exitoso",
			token,
			usuario,
		});
	} catch (error) {
		logger.error({ err: error }, "Error al realizar login");
		return res.status(500).json({
			error: "Error interno del servidor",
			message: error.message,
		});
	}
}

function obtenerPerfilActual(req, res) {
	return res.json({
		success: true,
		usuario: req.user,
	});
}

module.exports = { login, obtenerPerfilActual };
