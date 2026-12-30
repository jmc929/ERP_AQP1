const { pool } = require("../../config/db");
const { prisma } = require("../../config/prisma");
const { logger } = require("../../common/logger");

const ZONA_HORARIA_COLOMBIA = "America/Bogota";
// Regla operativa con 15 minutos de gabela para el turno saliente (hora Colombia):
// - Diurno:   06:15 a 18:14 (inclusive) -> [375, 1095)
// - Nocturno: 18:15 a 06:14 (inclusive) -> [1095, 1440) U [0, 375)
const INICIO_DIURNO_MINUTOS = 6 * 60 + 15; // 06:15
const INICIO_NOCTURNO_MINUTOS = 18 * 60 + 15; // 18:15
const INICIO_DIURNO_MS = INICIO_DIURNO_MINUTOS * 60 * 1000;

const colombiaTimeFormatter = new Intl.DateTimeFormat("en-US", {
	timeZone: ZONA_HORARIA_COLOMBIA,
	hour: "2-digit",
	minute: "2-digit",
	hourCycle: "h23",
});

const colombiaDateFormatter = new Intl.DateTimeFormat("en-US", {
	timeZone: ZONA_HORARIA_COLOMBIA,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

/**
 * Calcula la fecha operativa del turno (YYYY-MM-DD) en hora Colombia (America/Bogota).
 * Un día operativo inicia a las 06:15 y termina a las 06:14:59 del día siguiente:
 * - 27/11 06:15 .. 27/11 18:14 -> 2026-11-27 (Diurno)
 * - 27/11 18:15 .. 28/11 06:14 -> 2026-11-27 (Nocturno)
 * @param {Date|string|number} fechaHora
 * @returns {string} Fecha en formato YYYY-MM-DD
 */
function calcularFechaTurnoColombia(fechaHora = new Date()) {
	const fecha = fechaHora instanceof Date ? fechaHora : new Date(fechaHora);
	if (Number.isNaN(fecha.getTime())) {
		throw new Error("Fecha/hora inválida para calcular la fecha del turno");
	}

	const fechaDesplazada = new Date(fecha.getTime() - INICIO_DIURNO_MS);
	const parts = colombiaDateFormatter.formatToParts(fechaDesplazada);
	const year = parts.find((p) => p.type === "year")?.value;
	const month = parts.find((p) => p.type === "month")?.value;
	const day = parts.find((p) => p.type === "day")?.value;

	return `${year}-${month}-${day}`;
}

/**
 * Obtiene hora, minuto y minutos transcurridos del día en hora Colombia (America/Bogota)
 * de forma independiente a la zona horaria del servidor/contenedor.
 * @param {Date|string|number} fechaHora
 * @returns {{ hora: number, minuto: number, totalMinutos: number }}
 */
function obtenerHoraColombia(fechaHora = new Date()) {
	const fecha = fechaHora instanceof Date ? fechaHora : new Date(fechaHora);
	if (Number.isNaN(fecha.getTime())) {
		throw new Error("Fecha/hora inválida para determinar el turno");
	}

	const parts = colombiaTimeFormatter.formatToParts(fecha);
	const hora = Number(parts.find((p) => p.type === "hour")?.value);
	const minuto = Number(parts.find((p) => p.type === "minute")?.value);

	return {
		hora,
		minuto,
		totalMinutos: hora * 60 + minuto,
	};
}

/**
 * Selecciona el turno correspondiente en una lista de turnos según la hora Colombia
 * con 15 minutos de gabela (Diurno: 06:15-18:14, Nocturno: 18:15-06:14).
 * @param {Array} turnos
 * @param {Date|string|number} fechaHora
 * @returns {Object|null}
 */
function seleccionarTurnoPorHoraColombia(turnos, fechaHora = new Date()) {
	if (!Array.isArray(turnos) || turnos.length === 0) {
		return null;
	}

	const { totalMinutos } = obtenerHoraColombia(fechaHora);
	const esDiurno =
		totalMinutos >= INICIO_DIURNO_MINUTOS && totalMinutos < INICIO_NOCTURNO_MINUTOS;

	for (const turno of turnos) {
		const nombreLower = String(turno?.nombre || "").toLowerCase();
		if (esDiurno && nombreLower.includes("diurno")) {
			return turno;
		}
		if (!esDiurno && nombreLower.includes("nocturno")) {
			return turno;
		}
	}

	return turnos[0];
}

/**
 * Servicio para operaciones relacionadas con producción
 */
class ProduccionService {
	/**
	 * Obtiene todos los turnos
	 * @returns {Promise<Array>} Lista de turnos
	 */
	async obtenerTurnos() {
		try {
			const result = await pool.query(`
				SELECT 
					t.id_turno,
					t.nombre,
					t.horario
				FROM public.turno t
				ORDER BY t.id_turno
			`);
			logger.info({ count: result.rows.length }, "Turnos obtenidos exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener turnos");
			throw error;
		}
	}

	/**
	 * Calcula la fecha operativa del turno (YYYY-MM-DD) en hora Colombia (06:15 a 06:14)
	 * @param {Date|string|null} fechaHora
	 * @returns {string}
	 */
	calcularFechaTurno(fechaHora = null) {
		return calcularFechaTurnoColombia(fechaHora || new Date());
	}

	/**
	 * Determina el turno según la hora actual en Colombia (America/Bogota)
	 * con 15 minutos de gabela para el turno anterior:
	 * - Diurno: 06:15 a 18:14 (hora Colombia)
	 * - Nocturno: 18:15 a 06:14 (hora Colombia)
	 * @param {Date|string|null} fechaHora - Fecha y hora a evaluar (opcional, por defecto ahora)
	 * @returns {Promise<Object|null>} Turno correspondiente (incluyendo fecha_turno) o null
	 */
	async determinarTurnoPorHora(fechaHora = null) {
		try {
			const ahora = fechaHora || new Date();

			// Obtener todos los turnos
			const turnos = await this.obtenerTurnos();

			const turno = seleccionarTurnoPorHoraColombia(turnos, ahora);
			if (!turno) {
				return null;
			}
			return {
				...turno,
				fecha_turno: calcularFechaTurnoColombia(ahora),
			};
		} catch (error) {
			logger.error({ err: error }, "Error al determinar turno por hora");
			throw error;
		}
	}

	/**
	 * Obtiene todas las medidas
	 * @returns {Promise<Array>} Lista de medidas
	 */
	async obtenerMedidas() {
		try {
			const result = await pool.query(`
				SELECT 
					m.id_medida,
					m.nombre
				FROM public.medida m
				ORDER BY m.nombre
			`);
			logger.info({ count: result.rows.length }, "Medidas obtenidas exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener medidas");
			throw error;
		}
	}

	/**
	 * Obtiene máquinas filtradas por tipo de máquina
	 * @param {number} idTipoMaquina - ID del tipo de máquina (opcional)
	 * @returns {Promise<Array>} Lista de máquinas
	 */
	async obtenerMaquinas(idTipoMaquina = null) {
		try {
			let query = `
				SELECT 
					m.id_maquina,
					m.id_tipo_maquina,
					m.nombre,
					m.observaciones,
					tm.nombre as tipo_maquina_nombre
				FROM public.maquinas m
				LEFT JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
			`;

			const params = [];
			if (idTipoMaquina) {
				query += ` WHERE m.id_tipo_maquina = $1`;
				params.push(idTipoMaquina);
			}

			query += ` ORDER BY m.nombre`;

			const result = await pool.query(query, params);
			logger.info({ count: result.rows.length, idTipoMaquina }, "Máquinas obtenidas exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener máquinas");
			throw error;
		}
	}

	/**
	 * Obtiene productos activos, opcionalmente filtrados por grupo
	 * @param {number} idGrupoProducto - ID del grupo de producto (opcional)
	 * @returns {Promise<Array>} Lista de productos
	 */
	async obtenerProductos(idGrupoProducto = null) {
		try {
			let query = `
				SELECT 
					p.id_producto,
					p.codigo,
					p.nombre,
					p.id_grupos_producto,
					gp.nombre as grupo_nombre,
					m.nombre as medida_nombre
				FROM public.producto p
				LEFT JOIN public.medida m ON p.id_medida = m.id_medida
				LEFT JOIN public.grupos_productos gp ON p.id_grupos_producto = gp.id_grupos_productos
				WHERE p.id_estado IS NULL OR p.id_estado NOT IN (
					SELECT id_estado FROM public.estado WHERE nombre = 'Eliminado'
				)
			`;

			const params = [];
			if (idGrupoProducto) {
				query += ` AND p.id_grupos_producto = $1`;
				params.push(idGrupoProducto);
			}

			query += ` ORDER BY p.nombre`;

			const result = await pool.query(query, params);
			logger.info({ count: result.rows.length, idGrupoProducto }, "Productos obtenidos exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener productos");
			throw error;
		}
	}

	/**
	 * Obtiene productos activos paginados, filtrados por grupo y opcionalmente por búsqueda
	 * @param {number} idGrupoProducto - ID del grupo de producto
	 * @param {number} page - Página (1-based)
	 * @param {number} limit - Cantidad por página
	 * @param {string} busqueda - Búsqueda por nombre o código (opcional)
	 * @returns {Promise<{ productos: Array, paginacion: Object }>}
	 */
	async obtenerProductosPaginados(idGrupoProducto, page = 1, limit = 30, busqueda = null) {
		try {
			const offset = (page - 1) * limit;
			let where = `
				WHERE (p.id_estado IS NULL OR p.id_estado NOT IN (
					SELECT id_estado FROM public.estado WHERE nombre = 'Eliminado'
				))
				AND p.id_grupos_producto = $1
			`;
			const countParams = [idGrupoProducto];
			const dataParams = [idGrupoProducto];

			if (busqueda && String(busqueda).trim()) {
				const term = `%${String(busqueda).trim().toLowerCase()}%`;
				where += ` AND (LOWER(p.nombre) LIKE $${countParams.length + 1} OR LOWER(COALESCE(p.codigo, '')) LIKE $${countParams.length + 1})`;
				countParams.push(term);
				dataParams.push(term);
			}

			const countQuery = `
				SELECT COUNT(*)::int as total
				FROM public.producto p
				${where}
			`;
			const countResult = await pool.query(countQuery, countParams);
			const totalRegistros = countResult.rows[0]?.total ?? 0;
			const totalPaginas = Math.max(1, Math.ceil(totalRegistros / limit));
			const hayMas = page < totalPaginas;

			let dataQuery = `
				SELECT 
					p.id_producto,
					p.codigo,
					p.nombre,
					p.id_grupos_producto,
					gp.nombre as grupo_nombre,
					m.nombre as medida_nombre
				FROM public.producto p
				LEFT JOIN public.medida m ON p.id_medida = m.id_medida
				LEFT JOIN public.grupos_productos gp ON p.id_grupos_producto = gp.id_grupos_productos
				${where}
				ORDER BY p.nombre
				LIMIT $${dataParams.length + 1} OFFSET $${dataParams.length + 2}
			`;
			dataParams.push(limit, offset);
			const result = await pool.query(dataQuery, dataParams);

			return {
				productos: result.rows,
				paginacion: {
					paginaActual: page,
					totalPaginas,
					totalRegistros,
					limite: limit,
					hayMas
				}
			};
		} catch (error) {
			logger.error({ err: error }, "Error al obtener productos paginados");
			throw error;
		}
	}

	/**
	 * Obtiene usuarios activos filtrados por roles específicos
	 * @returns {Promise<Array>} Lista de usuarios con roles 9, 11, 8, 10, 22
	 */
	async obtenerUsuarios() {
		try {
			const result = await pool.query(`
				SELECT DISTINCT
					u.id_usuarios,
					u.nombre,
					u.apellido,
					u.documento
				FROM public.usuarios u
				INNER JOIN public.usuarios_x_rol uxr ON u.id_usuarios = uxr.id_usuarios
				WHERE (u.id_estado IS NULL OR u.id_estado IN (
					SELECT id_estado FROM public.estado WHERE nombre = 'Activo'
				))
				AND uxr.id_rol IN (9, 11, 8, 10, 22)
				ORDER BY u.nombre, u.apellido
			`);
			logger.info({ count: result.rows.length }, "Usuarios obtenidos exitosamente (filtrados por roles 9, 11, 8, 10, 22)");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener usuarios");
			throw error;
		}
	}

	/**
	 * Crea un nuevo registro de producción
	 * @param {Object} datosProduccion - Datos de la producción
	 * @returns {Promise<Object>} Producción creada
	 */
	async crearProduccion(datosProduccion) {
		const client = await pool.connect();
		try {
			logger.info({ datosProduccion }, "Iniciando creación de producción");
			await client.query("BEGIN");

			// Validar que el producto existe
			if (!datosProduccion.id_producto) {
				throw new Error("El producto es requerido");
			}
			const productoResult = await client.query(
				"SELECT id_producto FROM public.producto WHERE id_producto = $1",
				[datosProduccion.id_producto]
			);

			if (productoResult.rows.length === 0) {
				throw new Error("El producto seleccionado no existe");
			}

			// Validar que la máquina existe
			if (!datosProduccion.id_maquina) {
				throw new Error("La máquina es requerida");
			}
			const maquinaResult = await client.query(
				"SELECT id_maquina FROM public.maquinas WHERE id_maquina = $1",
				[datosProduccion.id_maquina]
			);

			if (maquinaResult.rows.length === 0) {
				throw new Error("La máquina seleccionada no existe");
			}

			// Validar que el usuario existe
			if (!datosProduccion.id_usuario) {
				throw new Error("El usuario es requerido");
			}
			const usuarioResult = await client.query(
				"SELECT id_usuarios FROM public.usuarios WHERE id_usuarios = $1",
				[datosProduccion.id_usuario]
			);

			if (usuarioResult.rows.length === 0) {
				throw new Error("El usuario seleccionado no existe");
			}

			// Preparar fecha_hora: convertir string ISO a Date si es necesario
			let fechaHora = datosProduccion.fecha_hora;
			if (fechaHora) {
				if (typeof fechaHora === "string") {
					fechaHora = new Date(fechaHora);
				}
			} else {
				fechaHora = new Date();
			}

			// Determinar el turno autoritativamente según hora Colombia (con 15 min de gabela)
			// para evitar registros con turno vencido si la tablet permaneció abierta entre cambios de turno
			const turnosDisponiblesResult = await client.query(
				"SELECT id_turno, nombre, horario FROM public.turno ORDER BY id_turno"
			);
			const turnoCalculado = seleccionarTurnoPorHoraColombia(
				turnosDisponiblesResult.rows,
				fechaHora
			);

			let idTurnoFinal = turnoCalculado?.id_turno || null;
			if (!idTurnoFinal) {
				if (!datosProduccion.id_turno) {
					throw new Error("El turno es requerido");
				}
				const turnoResult = await client.query(
					"SELECT id_turno FROM public.turno WHERE id_turno = $1",
					[datosProduccion.id_turno]
				);
				if (turnoResult.rows.length === 0) {
					throw new Error("El turno seleccionado no existe");
				}
				idTurnoFinal = datosProduccion.id_turno;
			}

			// Sincronizar secuencia de id_produccion antes de insertar (por si está desincronizada)
			await client.query(`
				SELECT setval(
					pg_get_serial_sequence('public.produccion', 'id_produccion'),
					COALESCE((SELECT MAX(id_produccion) FROM public.produccion), 0) + 1,
					false
				)
			`);

			const fechaTurno = calcularFechaTurnoColombia(fechaHora);

			logger.info({ 
				id_producto: datosProduccion.id_producto,
				id_maquina: datosProduccion.id_maquina,
				id_usuario: datosProduccion.id_usuario,
				id_turno: idTurnoFinal,
				id_turno_enviado: datosProduccion.id_turno ?? null,
				fecha_hora: fechaHora,
				fecha_turno: fechaTurno,
				medidas_count: datosProduccion.medidas?.length || 0
			}, "Insertando producción");

			// Insertar producción
			const produccionResult = await client.query(`
				INSERT INTO public.produccion (
					id_producto,
					id_maquina,
					id_usuario,
					id_turno,
					fecha_hora,
					fecha_turno
				) VALUES ($1, $2, $3, $4, $5, $6)
				RETURNING *
			`, [
				datosProduccion.id_producto,
				datosProduccion.id_maquina,
				datosProduccion.id_usuario,
				idTurnoFinal,
				fechaHora,
				fechaTurno
			]);

			const produccion = produccionResult.rows[0];

			// Insertar medidas de producción
			if (datosProduccion.medidas && Array.isArray(datosProduccion.medidas) && datosProduccion.medidas.length > 0) {
				for (const medida of datosProduccion.medidas) {
					// Validar que la medida existe
					const medidaResult = await client.query(
						"SELECT id_medida FROM public.medida WHERE id_medida = $1",
						[medida.id_medida]
					);

					if (medidaResult.rows.length === 0) {
						throw new Error(`La medida con ID ${medida.id_medida} no existe`);
					}

					// Sincronizar secuencia de id_produccion_medida antes de insertar
					await client.query(`
						SELECT setval(
							pg_get_serial_sequence('public.produccion_medida', 'id_produccion_medida'),
							COALESCE((SELECT MAX(id_produccion_medida) FROM public.produccion_medida), 0) + 1,
							false
						)
					`);

					await client.query(`
						INSERT INTO public.produccion_medida (
							id_produccion,
							id_medida,
							cantidad
						) VALUES ($1, $2, $3)
					`, [
						produccion.id_produccion,
						medida.id_medida,
						medida.cantidad
					]);
				}
			}

			await client.query("COMMIT");

			// Obtener la producción completa con relaciones
			const produccionCompleta = await this.obtenerProduccionPorId(produccion.id_produccion);

			logger.info({ idProduccion: produccion.id_produccion }, "Producción creada exitosamente");
			return produccionCompleta;
		} catch (error) {
			await client.query("ROLLBACK");
			logger.error({ err: error }, "Error al crear producción");
			throw error;
		} finally {
			client.release();
		}
	}

	/**
	 * Obtiene una producción por ID con todos sus detalles
	 * @param {number} idProduccion - ID de la producción
	 * @returns {Promise<Object>} Producción con detalles
	 */
	async obtenerProduccionPorId(idProduccion) {
		try {
			// Obtener producción principal
			const produccionResult = await pool.query(`
				SELECT 
					p.id_produccion,
					p.id_producto,
					p.id_maquina,
					p.id_usuario,
					p.id_turno,
					p.fecha_hora,
					TO_CHAR(p.fecha_turno, 'YYYY-MM-DD') as fecha_turno,
					pr.nombre as producto_nombre,
					pr.codigo as producto_codigo,
					m.nombre as maquina_nombre,
					tm.nombre as tipo_maquina_nombre,
					u.nombre || ' ' || u.apellido as usuario_nombre,
					u.documento as usuario_documento,
					t.nombre as turno_nombre,
					t.horario as turno_horario,
					dt.diametro_manguera,
					dt.pn_manguera,
					dt.calibre_manguera,
					dt.presion_manguera
				FROM public.produccion p
				LEFT JOIN public.producto pr ON p.id_producto = pr.id_producto
				LEFT JOIN public.maquinas m ON p.id_maquina = m.id_maquina
				LEFT JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.usuarios u ON p.id_usuario = u.id_usuarios
				LEFT JOIN public.turno t ON p.id_turno = t.id_turno
				LEFT JOIN public.detalle_tuberia dt ON pr.id_producto = dt.id_producto_tuberia
				WHERE p.id_produccion = $1
			`, [idProduccion]);

			if (produccionResult.rows.length === 0) {
				throw new Error("Producción no encontrada");
			}

			const produccion = produccionResult.rows[0];

			// Obtener medidas de producción
			const medidasResult = await pool.query(`
				SELECT 
					pm.id_produccion_medida,
					pm.id_produccion,
					pm.id_medida,
					pm.cantidad,
					m.nombre as medida_nombre
				FROM public.produccion_medida pm
				LEFT JOIN public.medida m ON pm.id_medida = m.id_medida
				WHERE pm.id_produccion = $1
			`, [idProduccion]);

			produccion.medidas = medidasResult.rows;

			return produccion;
		} catch (error) {
			logger.error({ err: error, idProduccion }, "Error al obtener producción por ID");
			throw error;
		}
	}

	/**
	 * Actualiza las medidas de una producción (kilos, metros, etc.)
	 * @param {number} idProduccion - ID de la producción
	 * @param {Object} datos - { medidas: [ { id_produccion_medida, cantidad } ] }
	 * @returns {Promise<Object>} Producción actualizada
	 */
	async actualizarProduccion(idProduccion, datos) {
		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			const existente = await client.query(
				"SELECT id_produccion FROM public.produccion WHERE id_produccion = $1",
				[idProduccion]
			);
			if (existente.rows.length === 0) {
				throw new Error("Producción no encontrada");
			}

			if (datos.id_producto !== undefined && datos.id_producto !== null) {
				const idProducto = Number.parseInt(datos.id_producto, 10);
				if (!Number.isNaN(idProducto) && idProducto > 0) {
					const prodExistente = await client.query(
						"SELECT id_producto FROM public.producto WHERE id_producto = $1",
						[idProducto]
					);
					if (prodExistente.rows.length === 0) {
						throw new Error("El producto seleccionado no existe");
					}
					await client.query(
						"UPDATE public.produccion SET id_producto = $1 WHERE id_produccion = $2",
						[idProducto, idProduccion]
					);
				}
			}

			if (datos.medidas && Array.isArray(datos.medidas) && datos.medidas.length > 0) {
				for (const m of datos.medidas) {
					const idPm = Number.parseInt(m.id_produccion_medida, 10);
					const cantidad = Number.parseFloat(m.cantidad);
					if (Number.isNaN(idPm) || idPm <= 0) continue;
					await client.query(`
						UPDATE public.produccion_medida
						SET cantidad = $1
						WHERE id_produccion_medida = $2 AND id_produccion = $3
					`, [cantidad, idPm, idProduccion]);
				}
			}

			await client.query("COMMIT");
			const produccionActualizada = await this.obtenerProduccionPorId(idProduccion);
			logger.info({ idProduccion }, "Producción actualizada exitosamente");
			return produccionActualizada;
		} catch (error) {
			await client.query("ROLLBACK");
			logger.error({ err: error, idProduccion }, "Error al actualizar producción");
			throw error;
		} finally {
			client.release();
		}
	}

	/**
	 * Obtiene todas las producciones con información relacionada
	 * @returns {Promise<Array>} Lista de producciones
	 */
	async obtenerProducciones() {
		try {
			const result = await pool.query(`
				SELECT 
					p.id_produccion,
					p.id_producto,
					p.id_maquina,
					p.id_usuario,
					p.id_turno,
					p.fecha_hora,
					TO_CHAR(p.fecha_turno, 'YYYY-MM-DD') as fecha_turno,
					pr.nombre as producto_nombre,
					pr.codigo as producto_codigo,
					m.nombre as maquina_nombre,
					tm.nombre as tipo_maquina_nombre,
					tm.id_tipo_maquina,
					u.nombre || ' ' || u.apellido as usuario_nombre,
					u.documento as usuario_documento,
					t.nombre as turno_nombre,
					t.horario as turno_horario
				FROM public.produccion p
				LEFT JOIN public.producto pr ON p.id_producto = pr.id_producto
				LEFT JOIN public.maquinas m ON p.id_maquina = m.id_maquina
				LEFT JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.usuarios u ON p.id_usuario = u.id_usuarios
				LEFT JOIN public.turno t ON p.id_turno = t.id_turno
				ORDER BY p.fecha_hora DESC, p.id_produccion DESC
			`);
			logger.info({ count: result.rows.length }, "Producciones obtenidas exitosamente");
			return result.rows;
		} catch (error) {
			logger.error({ err: error }, "Error al obtener producciones");
			throw error;
		}
	}

	/**
	 * Obtiene producciones con filtros aplicados
	 * @param {Object} filtros - Filtros de búsqueda
	 * @param {number} filtros.id_tipo_maquina - ID del tipo de máquina (requerido)
	 * @param {string} filtros.fecha_desde - Fecha desde (formato: YYYY-MM-DD)
	 * @param {string} filtros.fecha_hasta - Fecha hasta (formato: YYYY-MM-DD)
	 * @param {number} filtros.id_turno - ID del turno
	 * @param {number} filtros.id_usuario - ID del usuario
	 * @returns {Promise<Array>} Lista de producciones filtradas
	 */
	async obtenerProduccionesFiltradas(filtros = {}, pagina = 1, limite = 50) {
		let query = '';
		let params = [];
		
		try {
			// Asegurar que id_tipo_maquina sea un ID numérico entero válido
			const idTipoMaquina = Number.parseInt(filtros.id_tipo_maquina, 10);
			
			if (!idTipoMaquina || Number.isNaN(idTipoMaquina)) {
				throw new Error("El tipo de máquina es requerido para filtrar producciones");
			}

			query = `
				SELECT 
					p.id_produccion,
					p.id_producto,
					p.id_maquina,
					p.id_usuario,
					p.id_turno,
					p.fecha_hora,
					TO_CHAR(p.fecha_turno, 'YYYY-MM-DD') as fecha_turno,
					pr.nombre as producto_nombre,
					pr.codigo as producto_codigo,
					m.nombre as maquina_nombre,
					tm.nombre as tipo_maquina_nombre,
					tm.id_tipo_maquina,
					COALESCE(CONCAT(u.nombre, ' ', u.apellido), 'N/A') as usuario_nombre,
					COALESCE(u.documento, '') as usuario_documento,
					COALESCE(t.nombre, 'N/A') as turno_nombre,
					COALESCE(t.horario, '') as turno_horario,
					COALESCE(
						json_agg(
							json_build_object(
								'id_medida', med.id_medida,
								'medida_nombre', med.nombre,
								'cantidad', pm.cantidad
							)
						) FILTER (WHERE pm.id_produccion_medida IS NOT NULL),
						'[]'::json
					) as medidas
				FROM public.produccion p
				INNER JOIN public.maquinas m ON p.id_maquina = m.id_maquina
				INNER JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.producto pr ON p.id_producto = pr.id_producto
				LEFT JOIN public.usuarios u ON p.id_usuario = u.id_usuarios
				LEFT JOIN public.turno t ON p.id_turno = t.id_turno
				LEFT JOIN public.produccion_medida pm ON p.id_produccion = pm.id_produccion
				LEFT JOIN public.medida med ON pm.id_medida = med.id_medida
				WHERE tm.id_tipo_maquina = $1
			`;

			// Inicializar parámetros con el tipo de máquina (siempre requerido) - debe ser un entero
			params = [Number.parseInt(idTipoMaquina, 10)];
			let paramCounter = 2;

			// Filtro por fecha desde (usa fecha operativa del turno: 06:15 del día D a 06:14 de D+1)
			if (filtros.fecha_desde) {
				query += ` AND p.fecha_turno >= $${paramCounter}::date`;
				params.push(filtros.fecha_desde);
				paramCounter++;
			}

			// Filtro por fecha hasta (usa fecha operativa del turno)
			if (filtros.fecha_hasta) {
				query += ` AND p.fecha_turno <= $${paramCounter}::date`;
				params.push(filtros.fecha_hasta);
				paramCounter++;
			}

			// Filtro por turno - debe ser un ID numérico entero
			if (filtros.id_turno !== null && filtros.id_turno !== undefined) {
				const idTurno = Number.parseInt(filtros.id_turno, 10);
				if (!Number.isNaN(idTurno) && idTurno > 0) {
					query += ` AND p.id_turno = $${paramCounter}`;
					params.push(idTurno);
					paramCounter++;
				}
			}

			// Filtro por usuario - debe ser un ID numérico entero
			if (filtros.id_usuario !== null && filtros.id_usuario !== undefined) {
				const idUsuario = Number.parseInt(filtros.id_usuario, 10);
				if (!Number.isNaN(idUsuario) && idUsuario > 0) {
					query += ` AND p.id_usuario = $${paramCounter}`;
					params.push(idUsuario);
					paramCounter++;
				}
			}

			// Filtro por producto - debe ser un ID numérico entero
			if (filtros.id_producto !== null && filtros.id_producto !== undefined) {
				const idProducto = Number.parseInt(filtros.id_producto, 10);
				if (!Number.isNaN(idProducto) && idProducto > 0) {
					query += ` AND p.id_producto = $${paramCounter}`;
					params.push(idProducto);
					paramCounter++;
				}
			}

			// Filtro por máquina - debe ser un ID numérico entero
			if (filtros.id_maquina !== null && filtros.id_maquina !== undefined) {
				const idMaquina = Number.parseInt(filtros.id_maquina, 10);
				if (!Number.isNaN(idMaquina) && idMaquina > 0) {
					query += ` AND p.id_maquina = $${paramCounter}`;
					params.push(idMaquina);
					paramCounter++;
				}
			}

			// Filtro por kilos - debe ser un número decimal/float
			if (filtros.kilos !== null && filtros.kilos !== undefined && filtros.kilos !== '') {
				const kilosVal = Number.parseFloat(filtros.kilos);
				if (!Number.isNaN(kilosVal)) {
					query += ` AND EXISTS (
						SELECT 1 FROM public.produccion_medida pm_k 
						WHERE pm_k.id_produccion = p.id_produccion 
						AND pm_k.id_medida = 5 
						AND pm_k.cantidad = $${paramCounter}
					)`;
					params.push(kilosVal);
					paramCounter++;
				}
			}

			// Filtro por metros - debe ser un número decimal/float
			if (filtros.metros !== null && filtros.metros !== undefined && filtros.metros !== '') {
				const metrosVal = Number.parseFloat(filtros.metros);
				if (!Number.isNaN(metrosVal)) {
					query += ` AND EXISTS (
						SELECT 1 FROM public.produccion_medida pm_m 
						WHERE pm_m.id_produccion = p.id_produccion 
						AND pm_m.id_medida = 2 
						AND pm_m.cantidad = $${paramCounter}
					)`;
					params.push(metrosVal);
					paramCounter++;
				}
			}

			// Agregar GROUP BY después de todas las condiciones WHERE
			query += `
				GROUP BY 
					p.id_produccion,
					p.id_producto,
					p.id_maquina,
					p.id_usuario,
					p.id_turno,
					p.fecha_hora,
					p.fecha_turno,
					pr.nombre,
					pr.codigo,
					m.nombre,
					tm.nombre,
					tm.id_tipo_maquina,
					u.nombre,
					u.apellido,
					u.documento,
					t.nombre,
					t.horario
			`;

			// Calcular offset para paginación
			const offset = (pagina - 1) * limite;
			
			query += ` ORDER BY p.fecha_hora DESC, p.id_produccion DESC LIMIT $${paramCounter} OFFSET $${paramCounter + 1}`;
			params.push(limite, offset);

			// Crear consulta COUNT y TOTALES para obtener el total de registros y acumulados globales (sin LIMIT u OFFSET)
			let countQuery = `
				SELECT 
					COUNT(DISTINCT p.id_produccion) as total,
					COALESCE(SUM(CASE WHEN pm.id_medida = 5 THEN pm.cantidad ELSE 0 END), 0) as total_kilos,
					COALESCE(SUM(CASE WHEN pm.id_medida = 2 THEN pm.cantidad ELSE 0 END), 0) as total_metros
				FROM public.produccion p
				INNER JOIN public.maquinas m ON p.id_maquina = m.id_maquina
				INNER JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.produccion_medida pm ON p.id_produccion = pm.id_produccion
				WHERE tm.id_tipo_maquina = $1
			`;
			
			const countParams = [idTipoMaquina];
			let countParamCounter = 2;

			// Aplicar los mismos filtros a la consulta COUNT (usando fecha operativa del turno)
			if (filtros.fecha_desde) {
				countQuery += ` AND p.fecha_turno >= $${countParamCounter}::date`;
				countParams.push(filtros.fecha_desde);
				countParamCounter++;
			}

			if (filtros.fecha_hasta) {
				countQuery += ` AND p.fecha_turno <= $${countParamCounter}::date`;
				countParams.push(filtros.fecha_hasta);
				countParamCounter++;
			}

			if (filtros.id_turno !== null && filtros.id_turno !== undefined) {
				const idTurno = Number.parseInt(filtros.id_turno, 10);
				if (!Number.isNaN(idTurno) && idTurno > 0) {
					countQuery += ` AND p.id_turno = $${countParamCounter}`;
					countParams.push(idTurno);
					countParamCounter++;
				}
			}

			if (filtros.id_usuario !== null && filtros.id_usuario !== undefined) {
				const idUsuario = Number.parseInt(filtros.id_usuario, 10);
				if (!Number.isNaN(idUsuario) && idUsuario > 0) {
					countQuery += ` AND p.id_usuario = $${countParamCounter}`;
					countParams.push(idUsuario);
					countParamCounter++;
				}
			}

			if (filtros.id_producto !== null && filtros.id_producto !== undefined) {
				const idProducto = Number.parseInt(filtros.id_producto, 10);
				if (!Number.isNaN(idProducto) && idProducto > 0) {
					countQuery += ` AND p.id_producto = $${countParamCounter}`;
					countParams.push(idProducto);
					countParamCounter++;
				}
			}

			if (filtros.id_maquina !== null && filtros.id_maquina !== undefined) {
				const idMaquina = Number.parseInt(filtros.id_maquina, 10);
				if (!Number.isNaN(idMaquina) && idMaquina > 0) {
					countQuery += ` AND p.id_maquina = $${countParamCounter}`;
					countParams.push(idMaquina);
					countParamCounter++;
				}
			}

			if (filtros.kilos !== null && filtros.kilos !== undefined && filtros.kilos !== '') {
				const kilosVal = Number.parseFloat(filtros.kilos);
				if (!Number.isNaN(kilosVal)) {
					countQuery += ` AND EXISTS (
						SELECT 1 FROM public.produccion_medida pm_k 
						WHERE pm_k.id_produccion = p.id_produccion 
						AND pm_k.id_medida = 5 
						AND pm_k.cantidad = $${countParamCounter}
					)`;
					countParams.push(kilosVal);
					countParamCounter++;
				}
			}

			if (filtros.metros !== null && filtros.metros !== undefined && filtros.metros !== '') {
				const metrosVal = Number.parseFloat(filtros.metros);
				if (!Number.isNaN(metrosVal)) {
					countQuery += ` AND EXISTS (
						SELECT 1 FROM public.produccion_medida pm_m 
						WHERE pm_m.id_produccion = p.id_produccion 
						AND pm_m.id_medida = 2 
						AND pm_m.cantidad = $${countParamCounter}
					)`;
					countParams.push(metrosVal);
					countParamCounter++;
				}
			}

			logger.info({ 
				query: query.substring(0, 500),
				paramsCount: params.length,
				pagina,
				limite,
				offset,
				filtros
			}, "Ejecutando consulta de producciones filtradas");
			
			// Ejecutar ambas consultas en paralelo
			const [result, countResult] = await Promise.all([
				pool.query(query, params),
				pool.query(countQuery, countParams)
			]);
			
			// Convertir medidas de JSON a array si es necesario
			const producciones = result.rows.map(produccion => {
				if (typeof produccion.medidas === 'string') {
					try {
						produccion.medidas = JSON.parse(produccion.medidas);
					} catch {
						produccion.medidas = [];
					}
				}
				// Asegurar que siempre sea un array
				if (!Array.isArray(produccion.medidas)) {
					produccion.medidas = [];
				}
				return produccion;
			});
			
			const total = Number.parseInt(countResult.rows[0].total, 10) || 0;
			const totalKilos = Number.parseFloat(countResult.rows[0].total_kilos || 0);
			const totalMetros = Number.parseFloat(countResult.rows[0].total_metros || 0);
			const totalPaginas = Math.ceil(total / limite);
			
			logger.info({ 
				count: producciones.length,
				total,
				totalKilos,
				totalMetros,
				totalPaginas,
				pagina,
				limite,
				filtros 
			}, "Producciones filtradas obtenidas exitosamente");
			
			return {
				producciones,
				paginacion: {
					paginaActual: pagina,
					totalPaginas,
					totalRegistros: total,
					limite,
					hasNextPage: pagina < totalPaginas,
					hasPrevPage: pagina > 1
				},
				totales: {
					totalKilos,
					totalMetros
				}
			};
		} catch (error) {
			logger.error({ 
				err: error, 
				message: error.message,
				stack: error.stack,
				filtros,
				query: query || 'N/A',
				params: params,
				paramsTypes: params ? params.map(p => typeof p) : []
			}, "Error al obtener producciones filtradas");
			throw error;
		}
	}

	/**
	 * Crea un nuevo registro de paro de máquina
	 * @param {Object} datosParo - Datos del paro (id_maquina, motivo, hora_paro)
	 * @returns {Promise<Object>} Paro creado
	 */
	async crearParo(datosParo) {
		try {
			const colTime = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Bogota" }));
			if (datosParo.hora_paro) {
				const [hours, minutes] = datosParo.hora_paro.split(":");
				colTime.setHours(Number.parseInt(hours, 10), Number.parseInt(minutes, 10), 0, 0);
			}

			let colTimeFin = null;
			if (datosParo.hora_fin_paro) {
				colTimeFin = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Bogota" }));
				const [hoursFin, minutesFin] = datosParo.hora_fin_paro.split(":");
				colTimeFin.setHours(Number.parseInt(hoursFin, 10), Number.parseInt(minutesFin, 10), 0, 0);
			}

			const nuevoParo = await prisma.tbl_paros.create({
				data: {
					id_maquina: Number.parseInt(datosParo.id_maquina, 10),
					motivo: datosParo.motivo || null,
					fecha_paro: colTime,
					hora_paro: colTime,
					hora_fin_paro: colTimeFin
				},
				include: {
					maquinas: true
				}
			});

			logger.info({ id_paro: nuevoParo.id_paro }, "Paro de máquina registrado con éxito usando Prisma");
			return nuevoParo;
		} catch (error) {
			logger.error({ err: error, datosParo }, "Error al crear paro de máquina en servicio");
			throw error;
		}
	}

	/**
	 * Obtiene paros de máquina paginados y filtrados
	 * @param {Object} filtros - Filtros (id_tipo_maquina, id_maquina, fecha_desde, fecha_hasta)
	 * @param {number} pagina - Número de página
	 * @param {number} limite - Límite por página
	 * @returns {Promise<Object>} Paros y paginación
	 */
	async obtenerParosFiltrados(filtros, pagina = 1, limite = 50) {
		try {
			const offset = (pagina - 1) * limite;
			const where = {};

			if (filtros.id_maquina) {
				where.id_maquina = Number.parseInt(filtros.id_maquina, 10);
			} else if (filtros.id_tipo_maquina) {
				where.maquinas = {
					id_tipo_maquina: Number.parseInt(filtros.id_tipo_maquina, 10)
				};
			}

			if (filtros.fecha_desde || filtros.fecha_hasta) {
				where.fecha_paro = {};
				if (filtros.fecha_desde) {
					where.fecha_paro.gte = new Date(filtros.fecha_desde + "T00:00:00.000Z");
				}
				if (filtros.fecha_hasta) {
					where.fecha_paro.lte = new Date(filtros.fecha_hasta + "T23:59:59.999Z");
				}
			}

			const [paros, total] = await Promise.all([
				prisma.tbl_paros.findMany({
					where,
					include: {
						maquinas: {
							include: {
								tipo_maquina: true
							}
						}
					},
					orderBy: {
						id_paro: "desc"
					},
					skip: offset,
					take: limite
				}),
				prisma.tbl_paros.count({ where })
			]);

			const totalPaginas = Math.ceil(total / limite);

			logger.info({ count: paros.length, total }, "Paros de máquina filtrados obtenidos exitosamente con Prisma");

			return {
				paros,
				paginacion: {
					paginaActual: pagina,
					totalPaginas,
					totalRegistros: total,
					limite,
					hasNextPage: pagina < totalPaginas,
					hasPrevPage: pagina > 1
				}
			};
		} catch (error) {
			logger.error({ err: error, filtros }, "Error al obtener paros de máquina filtrados");
			throw error;
		}
	}

	/**
	 * Obtiene el informe de producción agrupado por producto / referencia
	 * @param {Object} filtros - { id_tipo_maquina, fecha_desde, fecha_hasta }
	 */
	async obtenerInformeProduccionPorReferencia(filtros = {}) {
		const idTipoMaquina = Number.parseInt(filtros.id_tipo_maquina, 10);
		if (!idTipoMaquina || Number.isNaN(idTipoMaquina)) {
			throw new Error("El tipo de máquina es requerido para generar el informe");
		}

		let query = `
			SELECT 
				p.id_producto,
				COALESCE(pr.nombre, 'Sin Producto') as producto_nombre,
				COALESCE(pr.codigo, '') as producto_codigo,
				COUNT(DISTINCT p.id_produccion)::integer as total_registros,
				COALESCE(SUM(CASE WHEN pm.id_medida = 5 THEN pm.cantidad ELSE 0 END), 0)::numeric as total_kilos,
				COALESCE(SUM(CASE WHEN pm.id_medida = 2 THEN pm.cantidad ELSE 0 END), 0)::numeric as total_metros
			FROM public.produccion p
			INNER JOIN public.maquinas m ON p.id_maquina = m.id_maquina
			INNER JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
			LEFT JOIN public.producto pr ON p.id_producto = pr.id_producto
			LEFT JOIN public.produccion_medida pm ON p.id_produccion = pm.id_produccion
			WHERE tm.id_tipo_maquina = $1
		`;

		const params = [idTipoMaquina];
		let paramCounter = 2;

		if (filtros.fecha_desde && filtros.fecha_desde.trim() !== '') {
			query += ` AND p.fecha_turno >= $${paramCounter}::date`;
			params.push(filtros.fecha_desde);
			paramCounter++;
		}

		if (filtros.fecha_hasta && filtros.fecha_hasta.trim() !== '') {
			query += ` AND p.fecha_turno <= $${paramCounter}::date`;
			params.push(filtros.fecha_hasta);
			paramCounter++;
		}

		query += `
			GROUP BY p.id_producto, pr.nombre, pr.codigo
			ORDER BY pr.nombre ASC
		`;

		logger.info({ query, params, filtros }, "Ejecutando consulta de informe de producción por referencia");
		const result = await pool.query(query, params);

		let grandTotalKilos = 0;
		let grandTotalMetros = 0;
		let grandTotalRegistros = 0;

		const informe = result.rows.map(row => {
			const kilos = Number.parseFloat(row.total_kilos || 0);
			const metros = Number.parseFloat(row.total_metros || 0);
			const registros = Number.parseInt(row.total_registros, 10) || 0;

			grandTotalKilos += kilos;
			grandTotalMetros += metros;
			grandTotalRegistros += registros;

			return {
				id_producto: row.id_producto,
				producto_nombre: row.producto_nombre,
				producto_codigo: row.producto_codigo,
				total_registros: registros,
				total_kilos: kilos,
				total_metros: metros
			};
		});

		return {
			informe,
			totales: {
				totalKilos: grandTotalKilos,
				totalMetros: grandTotalMetros,
				totalRegistros: grandTotalRegistros
			}
		};
	}
}

module.exports = new ProduccionService();

