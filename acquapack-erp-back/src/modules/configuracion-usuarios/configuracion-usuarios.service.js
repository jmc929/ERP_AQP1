const { pool } = require("../../config/db");
const { logger } = require("../../common/logger");
const nivelesAccesoService = require("../niveles-acceso/niveles-acceso.service");
const { esNombreRolSuperAdmin } = require("../niveles-acceso/permisos.catalogo");

/**
 * Servicio para operaciones de configuración de usuarios
 */
class ConfiguracionUsuariosService {
	// ========== TIPO IDENTIFICACION ==========
	
	async obtenerTiposIdentificacion() {
		try {
			const result = await pool.query(
				"SELECT id_tipo_identificacion, nombre FROM public.tipo_identificacion ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "Tipos de identificación obtenidos exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener tipos de identificación");
			throw error;
		}
	}

	async crearTipoIdentificacion(datos) {
		try {
			const nombreExistente = await pool.query(
				"SELECT id_tipo_identificacion FROM public.tipo_identificacion WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe un tipo de identificación con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.tipo_identificacion (nombre) VALUES ($1) RETURNING id_tipo_identificacion, nombre",
				[datos.nombre]
			);

			logger.info({ tipoId: result.rows[0].id_tipo_identificacion }, "Tipo de identificación creado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear tipo de identificación");
			throw error;
		}
	}

	async actualizarTipoIdentificacion(id, datos) {
		try {
			const tipoExistente = await pool.query(
				"SELECT id_tipo_identificacion FROM public.tipo_identificacion WHERE id_tipo_identificacion = $1",
				[id]
			);

			if (tipoExistente.rows.length === 0) {
				throw new Error("Tipo de identificación no encontrado");
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_tipo_identificacion FROM public.tipo_identificacion WHERE nombre = $1 AND id_tipo_identificacion != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otro tipo de identificación con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.tipo_identificacion SET nombre = $1 WHERE id_tipo_identificacion = $2 RETURNING id_tipo_identificacion, nombre",
				[datos.nombre, id]
			);

			logger.info({ tipoId: id }, "Tipo de identificación actualizado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar tipo de identificación");
			throw error;
		}
	}

	async eliminarTipoIdentificacion(id) {
		try {
			const result = await pool.query(
				"DELETE FROM public.tipo_identificacion WHERE id_tipo_identificacion = $1 RETURNING id_tipo_identificacion",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("Tipo de identificación no encontrado");
			}

			logger.info({ tipoId: id }, "Tipo de identificación eliminado exitosamente");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar tipo de identificación");
			throw error;
		}
	}

	// ========== TIPO CONTRATO ==========

	async obtenerTiposContrato() {
		try {
			const result = await pool.query(
				"SELECT id_tipo_contrato, nombre FROM public.tipo_contrato ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "Tipos de contrato obtenidos exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener tipos de contrato");
			throw error;
		}
	}

	async crearTipoContrato(datos) {
		try {
			const nombreExistente = await pool.query(
				"SELECT id_tipo_contrato FROM public.tipo_contrato WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe un tipo de contrato con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.tipo_contrato (nombre) VALUES ($1) RETURNING id_tipo_contrato, nombre",
				[datos.nombre]
			);

			logger.info({ tipoId: result.rows[0].id_tipo_contrato }, "Tipo de contrato creado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear tipo de contrato");
			throw error;
		}
	}

	async actualizarTipoContrato(id, datos) {
		try {
			const tipoExistente = await pool.query(
				"SELECT id_tipo_contrato FROM public.tipo_contrato WHERE id_tipo_contrato = $1",
				[id]
			);

			if (tipoExistente.rows.length === 0) {
				throw new Error("Tipo de contrato no encontrado");
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_tipo_contrato FROM public.tipo_contrato WHERE nombre = $1 AND id_tipo_contrato != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otro tipo de contrato con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.tipo_contrato SET nombre = $1 WHERE id_tipo_contrato = $2 RETURNING id_tipo_contrato, nombre",
				[datos.nombre, id]
			);

			logger.info({ tipoId: id }, "Tipo de contrato actualizado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar tipo de contrato");
			throw error;
		}
	}

	async eliminarTipoContrato(id) {
		try {
			const result = await pool.query(
				"DELETE FROM public.tipo_contrato WHERE id_tipo_contrato = $1 RETURNING id_tipo_contrato",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("Tipo de contrato no encontrado");
			}

			logger.info({ tipoId: id }, "Tipo de contrato eliminado exitosamente");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar tipo de contrato");
			throw error;
		}
	}

	// ========== ESTADO CIVIL ==========

	async obtenerEstadosCiviles() {
		try {
			const result = await pool.query(
				"SELECT id_estado_civil, nombre FROM public.estado_civil ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "Estados civiles obtenidos exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener estados civiles");
			throw error;
		}
	}

	async crearEstadoCivil(datos) {
		try {
			const nombreExistente = await pool.query(
				"SELECT id_estado_civil FROM public.estado_civil WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe un estado civil con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.estado_civil (nombre) VALUES ($1) RETURNING id_estado_civil, nombre",
				[datos.nombre]
			);

			logger.info({ estadoId: result.rows[0].id_estado_civil }, "Estado civil creado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear estado civil");
			throw error;
		}
	}

	async actualizarEstadoCivil(id, datos) {
		try {
			const estadoExistente = await pool.query(
				"SELECT id_estado_civil FROM public.estado_civil WHERE id_estado_civil = $1",
				[id]
			);

			if (estadoExistente.rows.length === 0) {
				throw new Error("Estado civil no encontrado");
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_estado_civil FROM public.estado_civil WHERE nombre = $1 AND id_estado_civil != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otro estado civil con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.estado_civil SET nombre = $1 WHERE id_estado_civil = $2 RETURNING id_estado_civil, nombre",
				[datos.nombre, id]
			);

			logger.info({ estadoId: id }, "Estado civil actualizado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar estado civil");
			throw error;
		}
	}

	async eliminarEstadoCivil(id) {
		try {
			const result = await pool.query(
				"DELETE FROM public.estado_civil WHERE id_estado_civil = $1 RETURNING id_estado_civil",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("Estado civil no encontrado");
			}

			logger.info({ estadoId: id }, "Estado civil eliminado exitosamente");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar estado civil");
			throw error;
		}
	}

	// ========== ARL ==========

	async obtenerArls() {
		try {
			const result = await pool.query(
				"SELECT id_arl, nombre FROM public.arl ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "ARLs obtenidas exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener ARLs");
			throw error;
		}
	}

	async crearArl(datos) {
		try {
			const nombreExistente = await pool.query(
				"SELECT id_arl FROM public.arl WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe una ARL con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.arl (nombre) VALUES ($1) RETURNING id_arl, nombre",
				[datos.nombre]
			);

			logger.info({ arlId: result.rows[0].id_arl }, "ARL creada exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear ARL");
			throw error;
		}
	}

	async actualizarArl(id, datos) {
		try {
			const arlExistente = await pool.query(
				"SELECT id_arl FROM public.arl WHERE id_arl = $1",
				[id]
			);

			if (arlExistente.rows.length === 0) {
				throw new Error("ARL no encontrada");
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_arl FROM public.arl WHERE nombre = $1 AND id_arl != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otra ARL con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.arl SET nombre = $1 WHERE id_arl = $2 RETURNING id_arl, nombre",
				[datos.nombre, id]
			);

			logger.info({ arlId: id }, "ARL actualizada exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar ARL");
			throw error;
		}
	}

	async eliminarArl(id) {
		try {
			const result = await pool.query(
				"DELETE FROM public.arl WHERE id_arl = $1 RETURNING id_arl",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("ARL no encontrada");
			}

			logger.info({ arlId: id }, "ARL eliminada exitosamente");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar ARL");
			throw error;
		}
	}

	// ========== EPS ==========

	async obtenerEpss() {
		try {
			const result = await pool.query(
				"SELECT id_eps, nombre FROM public.eps ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "EPSs obtenidas exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener EPSs");
			throw error;
		}
	}

	async crearEps(datos) {
		try {
			const nombreExistente = await pool.query(
				"SELECT id_eps FROM public.eps WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe una EPS con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.eps (nombre) VALUES ($1) RETURNING id_eps, nombre",
				[datos.nombre]
			);

			logger.info({ epsId: result.rows[0].id_eps }, "EPS creada exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear EPS");
			throw error;
		}
	}

	async actualizarEps(id, datos) {
		try {
			const epsExistente = await pool.query(
				"SELECT id_eps FROM public.eps WHERE id_eps = $1",
				[id]
			);

			if (epsExistente.rows.length === 0) {
				throw new Error("EPS no encontrada");
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_eps FROM public.eps WHERE nombre = $1 AND id_eps != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otra EPS con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.eps SET nombre = $1 WHERE id_eps = $2 RETURNING id_eps, nombre",
				[datos.nombre, id]
			);

			logger.info({ epsId: id }, "EPS actualizada exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar EPS");
			throw error;
		}
	}

	async eliminarEps(id) {
		try {
			const result = await pool.query(
				"DELETE FROM public.eps WHERE id_eps = $1 RETURNING id_eps",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("EPS no encontrada");
			}

			logger.info({ epsId: id }, "EPS eliminada exitosamente");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar EPS");
			throw error;
		}
	}

	// ========== CAJA COMPENSACION ==========

	async obtenerCajasCompensacion() {
		try {
			const result = await pool.query(
				"SELECT id_caja_compensacion, nombre FROM public.caja_compensacion ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "Cajas de compensación obtenidas exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener cajas de compensación");
			throw error;
		}
	}

	async crearCajaCompensacion(datos) {
		try {
			const nombreExistente = await pool.query(
				"SELECT id_caja_compensacion FROM public.caja_compensacion WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe una caja de compensación con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.caja_compensacion (nombre) VALUES ($1) RETURNING id_caja_compensacion, nombre",
				[datos.nombre]
			);

			logger.info({ cajaId: result.rows[0].id_caja_compensacion }, "Caja de compensación creada exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear caja de compensación");
			throw error;
		}
	}

	async actualizarCajaCompensacion(id, datos) {
		try {
			const cajaExistente = await pool.query(
				"SELECT id_caja_compensacion FROM public.caja_compensacion WHERE id_caja_compensacion = $1",
				[id]
			);

			if (cajaExistente.rows.length === 0) {
				throw new Error("Caja de compensación no encontrada");
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_caja_compensacion FROM public.caja_compensacion WHERE nombre = $1 AND id_caja_compensacion != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otra caja de compensación con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.caja_compensacion SET nombre = $1 WHERE id_caja_compensacion = $2 RETURNING id_caja_compensacion, nombre",
				[datos.nombre, id]
			);

			logger.info({ cajaId: id }, "Caja de compensación actualizada exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar caja de compensación");
			throw error;
		}
	}

	async eliminarCajaCompensacion(id) {
		try {
			const result = await pool.query(
				"DELETE FROM public.caja_compensacion WHERE id_caja_compensacion = $1 RETURNING id_caja_compensacion",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("Caja de compensación no encontrada");
			}

			logger.info({ cajaId: id }, "Caja de compensación eliminada exitosamente");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar caja de compensación");
			throw error;
		}
	}

	// ========== FONDO PENSIONES ==========

	async obtenerFondosPensiones() {
		try {
			const result = await pool.query(
				"SELECT id_fondo_pensiones, nombre FROM public.fondo_pensiones ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "Fondos de pensiones obtenidos exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener fondos de pensiones");
			throw error;
		}
	}

	async crearFondoPensiones(datos) {
		try {
			const nombreExistente = await pool.query(
				"SELECT id_fondo_pensiones FROM public.fondo_pensiones WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe un fondo de pensiones con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.fondo_pensiones (nombre) VALUES ($1) RETURNING id_fondo_pensiones, nombre",
				[datos.nombre]
			);

			logger.info({ fondoId: result.rows[0].id_fondo_pensiones }, "Fondo de pensiones creado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear fondo de pensiones");
			throw error;
		}
	}

	async actualizarFondoPensiones(id, datos) {
		try {
			const fondoExistente = await pool.query(
				"SELECT id_fondo_pensiones FROM public.fondo_pensiones WHERE id_fondo_pensiones = $1",
				[id]
			);

			if (fondoExistente.rows.length === 0) {
				throw new Error("Fondo de pensiones no encontrado");
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_fondo_pensiones FROM public.fondo_pensiones WHERE nombre = $1 AND id_fondo_pensiones != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otro fondo de pensiones con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.fondo_pensiones SET nombre = $1 WHERE id_fondo_pensiones = $2 RETURNING id_fondo_pensiones, nombre",
				[datos.nombre, id]
			);

			logger.info({ fondoId: id }, "Fondo de pensiones actualizado exitosamente");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar fondo de pensiones");
			throw error;
		}
	}

	async eliminarFondoPensiones(id) {
		try {
			const result = await pool.query(
				"DELETE FROM public.fondo_pensiones WHERE id_fondo_pensiones = $1 RETURNING id_fondo_pensiones",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("Fondo de pensiones no encontrado");
			}

			logger.info({ fondoId: id }, "Fondo de pensiones eliminado exitosamente");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar fondo de pensiones");
			throw error;
		}
	}

	// ========== ROLES ==========

	async obtenerRoles() {
		try {
			const result = await pool.query(
				"SELECT id_rol, nombre FROM public.rol ORDER BY nombre"
			);
			logger.info({ count: result.rows.length }, "Roles obtenidos exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener roles");
			throw error;
		}
	}

	_errorRol(mensaje, statusCode) {
		const err = new Error(mensaje);
		err.statusCode = statusCode;
		return err;
	}

	async crearRol(datos, { ejecutorEsSuperAdmin = false } = {}) {
		try {
			// El acceso total se determina por el nombre del rol
			if (!ejecutorEsSuperAdmin && esNombreRolSuperAdmin(datos.nombre)) {
				throw this._errorRol("Solo un Super Administrador puede crear un rol con ese nombre", 403);
			}

			const nombreExistente = await pool.query(
				"SELECT id_rol FROM public.rol WHERE nombre = $1",
				[datos.nombre]
			);

			if (nombreExistente.rows.length > 0) {
				throw new Error("Ya existe un rol con este nombre");
			}

			const result = await pool.query(
				"INSERT INTO public.rol (nombre) VALUES ($1) RETURNING id_rol, nombre",
				[datos.nombre]
			);

			logger.info({ rolId: result.rows[0].id_rol }, "Rol creado exitosamente");
			nivelesAccesoService.invalidarCachePermisos();
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear rol");
			throw error;
		}
	}

	async actualizarRol(id, datos, { ejecutorEsSuperAdmin = false } = {}) {
		try {
			const rolExistente = await pool.query(
				"SELECT id_rol, nombre FROM public.rol WHERE id_rol = $1",
				[id]
			);

			if (rolExistente.rows.length === 0) {
				throw new Error("Rol no encontrado");
			}

			const eraSuper = esNombreRolSuperAdmin(rolExistente.rows[0].nombre);
			const seraSuper = esNombreRolSuperAdmin(datos.nombre);
			if (!ejecutorEsSuperAdmin && (eraSuper || seraSuper)) {
				throw this._errorRol(
					"Solo un Super Administrador puede modificar el rol Super Administrador o usar ese nombre",
					403
				);
			}
			if (eraSuper && !seraSuper) {
				throw this._errorRol(
					"El rol Super Administrador no puede renombrarse porque perdería el acceso total",
					400
				);
			}

			if (datos.nombre) {
				const nombreExistente = await pool.query(
					"SELECT id_rol FROM public.rol WHERE nombre = $1 AND id_rol != $2",
					[datos.nombre, id]
				);

				if (nombreExistente.rows.length > 0) {
					throw new Error("Ya existe otro rol con este nombre");
				}
			}

			const result = await pool.query(
				"UPDATE public.rol SET nombre = $1 WHERE id_rol = $2 RETURNING id_rol, nombre",
				[datos.nombre, id]
			);

			logger.info({ rolId: id }, "Rol actualizado exitosamente");
			nivelesAccesoService.invalidarCachePermisos();
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar rol");
			throw error;
		}
	}

	async eliminarRol(id) {
		try {
			const rolExistente = await pool.query(
				"SELECT nombre FROM public.rol WHERE id_rol = $1",
				[id]
			);
			if (esNombreRolSuperAdmin(rolExistente.rows[0]?.nombre)) {
				throw this._errorRol("El rol Super Administrador no puede eliminarse", 400);
			}

			const result = await pool.query(
				"DELETE FROM public.rol WHERE id_rol = $1 RETURNING id_rol",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("Rol no encontrado");
			}

			logger.info({ rolId: id }, "Rol eliminado exitosamente");
			nivelesAccesoService.invalidarCachePermisos();
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar rol");
			throw error;
		}
	}

	// ========== TIPOS DE DOCUMENTO DE USUARIO ==========

	_normalizarCodigoDocumento(texto) {
		return String(texto || "")
			.normalize("NFD")
			.replace(/[\u0300-\u036f]/g, "")
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "_")
			.replace(/^_|_$/g, "") // el paso anterior ya deja como máximo un "_" por extremo
			.slice(0, 80);
	}

	_validarDatosTipoDocumento(datos, esActualizacion = false) {
		const etapasValidas = new Set(["INGRESO", "VIGENCIA", "EGRESO"]);
		const prioridadesValidas = new Set(["alta", "media", "baja"]);

		if (!esActualizacion || datos.nombre !== undefined) {
			if (!datos.nombre || !String(datos.nombre).trim()) {
				throw new Error("El nombre es obligatorio");
			}
		}

		const etapa = datos.etapa !== undefined ? String(datos.etapa).trim().toUpperCase() : undefined;
		if (etapa !== undefined && !etapasValidas.has(etapa)) {
			throw new Error("La etapa debe ser INGRESO, VIGENCIA o EGRESO");
		}

		const prioridad =
			datos.prioridad_alerta !== undefined ? String(datos.prioridad_alerta).trim().toLowerCase() : undefined;
		if (prioridad !== undefined && !prioridadesValidas.has(prioridad)) {
			throw new Error("La prioridad de alerta debe ser alta, media o baja");
		}

		let vigenciaMeses = datos.vigencia_meses;
		if (vigenciaMeses === "" || vigenciaMeses === null) {
			vigenciaMeses = null;
		} else if (vigenciaMeses !== undefined) {
			const num = Number(vigenciaMeses);
			if (!Number.isInteger(num) || num <= 0) {
				throw new Error("La vigencia en meses debe ser un entero positivo");
			}
			vigenciaMeses = num;
		}

		return { etapa, prioridad, vigenciaMeses };
	}

	async obtenerTiposDocumentoUsuario(incluirInactivos = true) {
		try {
			const query = incluirInactivos
				? `SELECT id_tipo_documento, codigo, nombre, etapa, obligatorio,
						permite_multiples, requiere_fecha, vigencia_meses,
						prioridad_alerta, activo, orden
					FROM public.tbl_tipo_documento_usuario
					ORDER BY orden ASC, nombre ASC`
				: `SELECT id_tipo_documento, codigo, nombre, etapa, obligatorio,
						permite_multiples, requiere_fecha, vigencia_meses,
						prioridad_alerta, activo, orden
					FROM public.tbl_tipo_documento_usuario
					WHERE activo = true
					ORDER BY orden ASC, nombre ASC`;
			const result = await pool.query(query);
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener tipos de documento de usuario");
			throw error;
		}
	}

	async crearTipoDocumentoUsuario(datos) {
		try {
			const { etapa, prioridad, vigenciaMeses } = this._validarDatosTipoDocumento(datos, false);
			const nombre = String(datos.nombre).trim();
			const codigo = this._normalizarCodigoDocumento(datos.codigo || nombre);
			if (!codigo) {
				throw new Error("No se pudo generar un código válido para el tipo de documento");
			}

			const existente = await pool.query(
				"SELECT id_tipo_documento FROM public.tbl_tipo_documento_usuario WHERE codigo = $1 OR LOWER(nombre) = LOWER($2)",
				[codigo, nombre]
			);
			if (existente.rows.length > 0) {
				throw new Error("Ya existe un tipo de documento con este nombre o código");
			}

			const orden = datos.orden !== undefined && datos.orden !== "" ? Number(datos.orden) || 0 : 0;

			const result = await pool.query(
				`INSERT INTO public.tbl_tipo_documento_usuario (
					codigo, nombre, etapa, obligatorio, permite_multiples,
					requiere_fecha, vigencia_meses, prioridad_alerta, activo, orden
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
				RETURNING id_tipo_documento, codigo, nombre, etapa, obligatorio,
					permite_multiples, requiere_fecha, vigencia_meses,
					prioridad_alerta, activo, orden`,
				[
					codigo,
					nombre,
					etapa || "INGRESO",
					datos.obligatorio !== undefined ? Boolean(datos.obligatorio) : true,
					datos.permite_multiples !== undefined ? Boolean(datos.permite_multiples) : false,
					datos.requiere_fecha !== undefined ? Boolean(datos.requiere_fecha) : false,
					vigenciaMeses ?? null,
					prioridad || "alta",
					datos.activo !== undefined ? Boolean(datos.activo) : true,
					orden,
				]
			);

			logger.info({ tipoDocId: result.rows[0].id_tipo_documento }, "Tipo de documento de usuario creado");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al crear tipo de documento de usuario");
			throw error;
		}
	}

	async actualizarTipoDocumentoUsuario(id, datos) {
		try {
			const actualRes = await pool.query(
				`SELECT id_tipo_documento, codigo, nombre, etapa, obligatorio,
					permite_multiples, requiere_fecha, vigencia_meses,
					prioridad_alerta, activo, orden
				FROM public.tbl_tipo_documento_usuario
				WHERE id_tipo_documento = $1`,
				[id]
			);

			if (actualRes.rows.length === 0) {
				throw new Error("Tipo de documento no encontrado");
			}

			const actual = actualRes.rows[0];
			const { etapa, prioridad, vigenciaMeses } = this._validarDatosTipoDocumento(datos, true);

			const nombre = datos.nombre !== undefined ? String(datos.nombre).trim() : actual.nombre;
			const codigo =
				datos.codigo !== undefined && String(datos.codigo).trim() !== ""
					? this._normalizarCodigoDocumento(datos.codigo)
					: actual.codigo;

			const duplicado = await pool.query(
				`SELECT id_tipo_documento FROM public.tbl_tipo_documento_usuario
				WHERE (codigo = $1 OR LOWER(nombre) = LOWER($2)) AND id_tipo_documento != $3`,
				[codigo, nombre, id]
			);
			if (duplicado.rows.length > 0) {
				throw new Error("Ya existe otro tipo de documento con este nombre o código");
			}

			const result = await pool.query(
				`UPDATE public.tbl_tipo_documento_usuario
				SET
					codigo = $1,
					nombre = $2,
					etapa = $3,
					obligatorio = $4,
					permite_multiples = $5,
					requiere_fecha = $6,
					vigencia_meses = $7,
					prioridad_alerta = $8,
					activo = $9,
					orden = $10,
					updated_at = CURRENT_TIMESTAMP
				WHERE id_tipo_documento = $11
				RETURNING id_tipo_documento, codigo, nombre, etapa, obligatorio,
					permite_multiples, requiere_fecha, vigencia_meses,
					prioridad_alerta, activo, orden`,
				[
					codigo,
					nombre,
					etapa || actual.etapa,
					datos.obligatorio !== undefined ? Boolean(datos.obligatorio) : actual.obligatorio,
					datos.permite_multiples !== undefined ? Boolean(datos.permite_multiples) : actual.permite_multiples,
					datos.requiere_fecha !== undefined ? Boolean(datos.requiere_fecha) : actual.requiere_fecha,
					vigenciaMeses !== undefined ? vigenciaMeses : actual.vigencia_meses,
					prioridad || actual.prioridad_alerta,
					datos.activo !== undefined ? Boolean(datos.activo) : actual.activo,
					datos.orden !== undefined && datos.orden !== "" ? Number(datos.orden) || 0 : actual.orden,
					id,
				]
			);

			logger.info({ tipoDocId: id }, "Tipo de documento de usuario actualizado");
			return result.rows[0];
		} catch (error) {
			logger.error({ err: error }, "Error al actualizar tipo de documento de usuario");
			throw error;
		}
	}

	async eliminarTipoDocumentoUsuario(id) {
		try {
			const enUso = await pool.query(
				"SELECT COUNT(*)::int AS total FROM public.tbl_usuario_documentos WHERE id_tipo_documento = $1",
				[id]
			);
			if ((enUso.rows[0]?.total || 0) > 0) {
				throw new Error(
					"Este tipo de documento tiene archivos o registros asociados. Desactívelo en lugar de eliminarlo"
				);
			}

			const result = await pool.query(
				"DELETE FROM public.tbl_tipo_documento_usuario WHERE id_tipo_documento = $1 RETURNING id_tipo_documento",
				[id]
			);

			if (result.rows.length === 0) {
				throw new Error("Tipo de documento no encontrado");
			}

			logger.info({ tipoDocId: id }, "Tipo de documento de usuario eliminado");
			return true;
		} catch (error) {
			logger.error({ err: error }, "Error al eliminar tipo de documento de usuario");
			throw error;
		}
	}
}

module.exports = new ConfiguracionUsuariosService();

