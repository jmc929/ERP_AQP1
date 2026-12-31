const fs = require("node:fs");
const { pool } = require("../../config/db");
const { logger } = require("../../common/logger");
const {
	isAllowedPdfFile,
	hasPdfSignature,
	guardarArchivoAusentismo,
	resolverRutaArchivoSegura,
	eliminarArchivoSiExiste,
} = require("../../common/storage/documentos.storage");

const MAX_MOTIVO_LEN = 120;
const MAX_OBSERVACIONES_LEN = 2000;

function createHttpError(statusCode, message) {
	const error = new Error(message);
	error.statusCode = statusCode;
	return error;
}

function validarFechaISO(valor, etiqueta) {
	const texto = String(valor || "").trim();
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
	if (!match) {
		throw createHttpError(400, `${etiqueta} debe tener formato válido (YYYY-MM-DD)`);
	}
	const anio = Number(match[1]);
	const mes = Number(match[2]);
	const dia = Number(match[3]);
	const fecha = new Date(Date.UTC(anio, mes - 1, dia));
	if (
		Number.isNaN(fecha.getTime()) ||
		fecha.getUTCFullYear() !== anio ||
		fecha.getUTCMonth() !== mes - 1 ||
		fecha.getUTCDate() !== dia
	) {
		throw createHttpError(400, `${etiqueta} no es una fecha válida`);
	}
	return { texto, fecha };
}

function validarHoraHHMM(valor, etiqueta) {
	const texto = String(valor || "").trim();
	const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(texto);
	if (!match) {
		throw createHttpError(400, `${etiqueta} debe tener formato válido (HH:MM)`);
	}
	const horas = Number(match[1]);
	const minutos = Number(match[2]);
	const hh = String(horas).padStart(2, "0");
	const mm = String(minutos).padStart(2, "0");
	return {
		texto: `${hh}:${mm}:00`,
		display: `${hh}:${mm}`,
		totalMinutos: horas * 60 + minutos,
	};
}

function parseBooleanFlag(valor) {
	if (typeof valor === "boolean") return valor;
	const str = String(valor ?? "").trim().toLowerCase();
	return str === "true" || str === "1" || str === "si" || str === "yes";
}

class AusentismoService {
	/**
	 * Lista motivos de ausentismo. Por defecto solo los activos (para el formulario).
	 * Con `incluirInactivos: true` devuelve todos + conteo de ausentismos asociados (para Configuración).
	 */
	async obtenerMotivos({ incluirInactivos = false } = {}) {
		const query = incluirInactivos
			? `
				SELECT
					m.id_motivo_ausentismo,
					m.nombre,
					m.activo,
					m.created_at,
					COALESCE(COUNT(a.id_ausentismo), 0)::int AS total_ausentismos
				FROM public.tbl_motivos_ausentismo m
				LEFT JOIN public.tbl_ausentismos a
					ON a.id_motivo_ausentismo = m.id_motivo_ausentismo
				GROUP BY m.id_motivo_ausentismo
				ORDER BY m.activo DESC, m.id_motivo_ausentismo ASC
			`
			: `
				SELECT
					id_motivo_ausentismo,
					nombre,
					activo,
					created_at
				FROM public.tbl_motivos_ausentismo
				WHERE activo = true
				ORDER BY id_motivo_ausentismo ASC
			`;

		const result = await pool.query(query);
		return result.rows;
	}

	/**
	 * Crea un nuevo motivo de ausentismo en el catálogo.
	 */
	async crearMotivo({ nombre, activo = true }) {
		const nombreLimpio = String(nombre || "").trim();
		if (!nombreLimpio) {
			throw createHttpError(400, "El nombre del motivo es obligatorio");
		}
		if (nombreLimpio.length > MAX_MOTIVO_LEN) {
			throw createHttpError(
				400,
				`El nombre del motivo no puede superar ${MAX_MOTIVO_LEN} caracteres`
			);
		}

		const duplicado = await pool.query(
			`SELECT id_motivo_ausentismo
			 FROM public.tbl_motivos_ausentismo
			 WHERE LOWER(TRIM(nombre)) = LOWER($1)`,
			[nombreLimpio]
		);
		if (duplicado.rows.length > 0) {
			throw createHttpError(409, "Ya existe un motivo de ausentismo con este nombre");
		}

		const result = await pool.query(
			`INSERT INTO public.tbl_motivos_ausentismo (nombre, activo)
			 VALUES ($1, $2)
			 RETURNING id_motivo_ausentismo, nombre, activo, created_at`,
			[nombreLimpio, Boolean(activo)]
		);

		return { ...result.rows[0], total_ausentismos: 0 };
	}

	/**
	 * Edita el nombre y/o estado activo de un motivo de ausentismo existente.
	 */
	async actualizarMotivo(idMotivo, { nombre, activo }) {
		const id = Number.parseInt(idMotivo, 10);
		if (!Number.isInteger(id) || id <= 0) {
			throw createHttpError(400, "ID de motivo inválido");
		}

		const existenteRes = await pool.query(
			`SELECT id_motivo_ausentismo, nombre, activo
			 FROM public.tbl_motivos_ausentismo
			 WHERE id_motivo_ausentismo = $1`,
			[id]
		);
		if (existenteRes.rows.length === 0) {
			throw createHttpError(404, "Motivo de ausentismo no encontrado");
		}

		const actual = existenteRes.rows[0];
		const nuevoNombre =
			nombre !== undefined ? String(nombre || "").trim() : actual.nombre;
		const nuevoActivo =
			activo !== undefined ? Boolean(activo) : Boolean(actual.activo);

		if (!nuevoNombre) {
			throw createHttpError(400, "El nombre del motivo es obligatorio");
		}
		if (nuevoNombre.length > MAX_MOTIVO_LEN) {
			throw createHttpError(
				400,
				`El nombre del motivo no puede superar ${MAX_MOTIVO_LEN} caracteres`
			);
		}

		const duplicado = await pool.query(
			`SELECT id_motivo_ausentismo
			 FROM public.tbl_motivos_ausentismo
			 WHERE LOWER(TRIM(nombre)) = LOWER($1)
			   AND id_motivo_ausentismo <> $2`,
			[nuevoNombre, id]
		);
		if (duplicado.rows.length > 0) {
			throw createHttpError(409, "Ya existe otro motivo de ausentismo con este nombre");
		}

		const updated = await pool.query(
			`UPDATE public.tbl_motivos_ausentismo
			 SET nombre = $1, activo = $2
			 WHERE id_motivo_ausentismo = $3
			 RETURNING id_motivo_ausentismo, nombre, activo, created_at`,
			[nuevoNombre, nuevoActivo, id]
		);

		return updated.rows[0];
	}

	/**
	 * Elimina un motivo de ausentismo (solo permitido si no tiene ausentismos asociados).
	 */
	async eliminarMotivo(idMotivo) {
		const id = Number.parseInt(idMotivo, 10);
		if (!Number.isInteger(id) || id <= 0) {
			throw createHttpError(400, "ID de motivo inválido");
		}

		try {
			const deleted = await pool.query(
				`DELETE FROM public.tbl_motivos_ausentismo
				 WHERE id_motivo_ausentismo = $1
				 RETURNING id_motivo_ausentismo, nombre`,
				[id]
			);
			if (deleted.rows.length === 0) {
				throw createHttpError(404, "Motivo de ausentismo no encontrado");
			}
			return deleted.rows[0];
		} catch (error) {
			if (error.code === "23503") {
				throw createHttpError(
					409,
					"No se puede eliminar este motivo porque tiene ausentismos registrados. Puedes desactivarlo desde Configuración."
				);
			}
			throw error;
		}
	}

	/**
	 * Registra un nuevo ausentismo autogestionado para el usuario autenticado,
	 * junto con 0, 1 o múltiples soportes PDF en `tbl_ausentismo_documentos`.
	 */
	async crearAusentismo({
		idUsuario,
		idMotivoAusentismo,
		fechaDesde,
		fechaHasta,
		incluyeHoras = false,
		horaDesde = null,
		horaHasta = null,
		observaciones,
		archivos = [],
	}) {
		const usuarioId = Number.parseInt(idUsuario, 10);
		if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
			throw createHttpError(401, "Usuario autenticado inválido");
		}

		const motivoId = Number.parseInt(idMotivoAusentismo, 10);
		if (!Number.isInteger(motivoId) || motivoId <= 0) {
			throw createHttpError(400, "Debe seleccionar un motivo de ausentismo");
		}

		const desde = validarFechaISO(fechaDesde, "La fecha desde");
		const hasta = validarFechaISO(fechaHasta, "La fecha hasta");
		if (hasta.fecha < desde.fecha) {
			throw createHttpError(
				400,
				"La fecha hasta no puede ser anterior a la fecha desde"
			);
		}

		const conHoras = parseBooleanFlag(incluyeHoras);
		let horaDesdeVal = null;
		let horaHastaVal = null;
		if (conHoras) {
			horaDesdeVal = validarHoraHHMM(horaDesde, "La hora desde");
			horaHastaVal = validarHoraHHMM(horaHasta, "La hora hasta");
			const inicioMs = desde.fecha.getTime() + horaDesdeVal.totalMinutos * 60_000;
			const finMs = hasta.fecha.getTime() + horaHastaVal.totalMinutos * 60_000;
			if (finMs <= inicioMs) {
				throw createHttpError(
					400,
					"La fecha y hora de fin deben ser posteriores a la fecha y hora de inicio"
				);
			}
		}

		const obsLimpia = observaciones ? String(observaciones).trim() : "";
		if (obsLimpia.length > MAX_OBSERVACIONES_LEN) {
			throw createHttpError(
				400,
				`Las observaciones no pueden superar ${MAX_OBSERVACIONES_LEN} caracteres`
			);
		}

		const listaArchivos = Array.isArray(archivos) ? archivos : [];
		for (const file of listaArchivos) {
			if (!isAllowedPdfFile(file) || !hasPdfSignature(file.buffer)) {
				throw createHttpError(
					400,
					`El archivo "${file?.originalname || "adjunto"}" no es un PDF válido`
				);
			}
		}

		// Validar que el motivo exista y esté activo
		const motivoRes = await pool.query(
			`SELECT id_motivo_ausentismo, nombre, activo
			 FROM public.tbl_motivos_ausentismo
			 WHERE id_motivo_ausentismo = $1`,
			[motivoId]
		);
		if (motivoRes.rows.length === 0) {
			throw createHttpError(400, "El motivo de ausentismo seleccionado no existe");
		}
		if (!motivoRes.rows[0].activo) {
			throw createHttpError(400, "El motivo de ausentismo seleccionado está inactivo");
		}

		const client = await pool.connect();
		const rutasGuardadasEnDisco = [];
		try {
			await client.query("BEGIN");

			const insertAus = await client.query(
				`INSERT INTO public.tbl_ausentismos (
					id_usuario,
					id_motivo_ausentismo,
					fecha_desde,
					fecha_hasta,
					incluye_horas,
					hora_desde,
					hora_hasta,
					observaciones
				)
				VALUES ($1, $2, $3::date, $4::date, $5, $6::time, $7::time, $8)
				RETURNING
					id_ausentismo,
					id_usuario,
					id_motivo_ausentismo,
					TO_CHAR(fecha_desde, 'YYYY-MM-DD') AS fecha_desde,
					TO_CHAR(fecha_hasta, 'YYYY-MM-DD') AS fecha_hasta,
					incluye_horas,
					TO_CHAR(hora_desde, 'HH24:MI') AS hora_desde,
					TO_CHAR(hora_hasta, 'HH24:MI') AS hora_hasta,
					CASE
						WHEN incluye_horas THEN NULL
						ELSE ((fecha_hasta - fecha_desde) + 1)::int
					END AS dias,
					CASE
						WHEN incluye_horas THEN
							ROUND(EXTRACT(EPOCH FROM ((fecha_hasta + hora_hasta) - (fecha_desde + hora_desde))) / 60)::int
						ELSE NULL
					END AS duracion_minutos,
					observaciones,
					fecha_registro`,
				[
					usuarioId,
					motivoId,
					desde.texto,
					hasta.texto,
					conHoras,
					horaDesdeVal ? horaDesdeVal.texto : null,
					horaHastaVal ? horaHastaVal.texto : null,
					obsLimpia || null,
				]
			);

			const ausentismo = insertAus.rows[0];
			const documentosGuardados = [];

			for (const file of listaArchivos) {
				const guardado = await guardarArchivoAusentismo({
					idUsuario: usuarioId,
					buffer: file.buffer,
					originalname: file.originalname,
				});
				rutasGuardadasEnDisco.push(guardado.ruta_archivo);

				const insertDoc = await client.query(
					`INSERT INTO public.tbl_ausentismo_documentos (
						id_ausentismo,
						nombre_original,
						ruta_archivo,
						mime_type,
						tamano_bytes
					)
					VALUES ($1, $2, $3, $4, $5)
					RETURNING
						id_documento_ausentismo,
						id_ausentismo,
						nombre_original,
						mime_type,
						tamano_bytes,
						fecha_subida`,
					[
						ausentismo.id_ausentismo,
						guardado.nombre_original,
						guardado.ruta_archivo,
						guardado.mime_type,
						guardado.tamano_bytes,
					]
				);
				documentosGuardados.push(insertDoc.rows[0]);
			}

			await client.query("COMMIT");

			return {
				...ausentismo,
				motivo_nombre: motivoRes.rows[0].nombre,
				documentos: documentosGuardados,
			};
		} catch (error) {
			await client.query("ROLLBACK").catch(() => {});
			for (const ruta of rutasGuardadasEnDisco) {
				await eliminarArchivoSiExiste(ruta).catch((cleanErr) => {
					logger.warn({ err: cleanErr, ruta }, "No se pudo limpiar PDF huérfano de ausentismo");
				});
			}
			throw error;
		} finally {
			client.release();
		}
	}

	/**
	 * Consulta el listado de ausentismos con filtros opcionales y sus PDFs adjuntos.
	 */
	async obtenerAusentismos({ busqueda, idMotivo, fechaDesde, fechaHasta } = {}) {
		const condiciones = [];
		const valores = [];

		if (busqueda && String(busqueda).trim()) {
			valores.push(`%${String(busqueda).trim()}%`);
			const idx = valores.length;
			condiciones.push(
				`(
					COALESCE(u.nombre, '') ILIKE $${idx}
					OR COALESCE(u.apellido, '') ILIKE $${idx}
					OR TRIM(CONCAT(COALESCE(u.nombre, ''), ' ', COALESCE(u.apellido, ''))) ILIKE $${idx}
					OR COALESCE(u.documento, '') ILIKE $${idx}
					OR COALESCE(a.observaciones, '') ILIKE $${idx}
				)`
			);
		}

		if (idMotivo && idMotivo !== "todos") {
			const motivoNum = Number.parseInt(idMotivo, 10);
			if (Number.isInteger(motivoNum) && motivoNum > 0) {
				valores.push(motivoNum);
				condiciones.push(`a.id_motivo_ausentismo = $${valores.length}`);
			}
		}

		if (fechaDesde && String(fechaDesde).trim()) {
			const desde = validarFechaISO(fechaDesde, "El filtro fecha desde");
			valores.push(desde.texto);
			condiciones.push(`a.fecha_hasta >= $${valores.length}::date`);
		}

		if (fechaHasta && String(fechaHasta).trim()) {
			const hasta = validarFechaISO(fechaHasta, "El filtro fecha hasta");
			valores.push(hasta.texto);
			condiciones.push(`a.fecha_desde <= $${valores.length}::date`);
		}

		const whereClause = condiciones.length > 0 ? `WHERE ${condiciones.join(" AND ")}` : "";

		const query = `
			SELECT
				a.id_ausentismo,
				a.id_usuario,
				u.documento AS trabajador_documento,
				TRIM(CONCAT(COALESCE(u.nombre, ''), ' ', COALESCE(u.apellido, ''))) AS trabajador_nombre,
				a.id_motivo_ausentismo,
				m.nombre AS motivo_nombre,
				TO_CHAR(a.fecha_desde, 'YYYY-MM-DD') AS fecha_desde,
				TO_CHAR(a.fecha_hasta, 'YYYY-MM-DD') AS fecha_hasta,
				a.incluye_horas,
				TO_CHAR(a.hora_desde, 'HH24:MI') AS hora_desde,
				TO_CHAR(a.hora_hasta, 'HH24:MI') AS hora_hasta,
				CASE
					WHEN a.incluye_horas THEN NULL
					ELSE ((a.fecha_hasta - a.fecha_desde) + 1)::int
				END AS dias,
				CASE
					WHEN a.incluye_horas THEN
						ROUND(EXTRACT(EPOCH FROM ((a.fecha_hasta + a.hora_hasta) - (a.fecha_desde + a.hora_desde))) / 60)::int
					ELSE NULL
				END AS duracion_minutos,
				a.observaciones,
				a.fecha_registro,
				COALESCE(
					(
						SELECT json_agg(
							json_build_object(
								'id_documento_ausentismo', d.id_documento_ausentismo,
								'nombre_original', d.nombre_original,
								'mime_type', d.mime_type,
								'tamano_bytes', d.tamano_bytes,
								'fecha_subida', d.fecha_subida
							)
							ORDER BY d.id_documento_ausentismo ASC
						)
						FROM public.tbl_ausentismo_documentos d
						WHERE d.id_ausentismo = a.id_ausentismo
					),
					'[]'::json
				) AS documentos
			FROM public.tbl_ausentismos a
			JOIN public.usuarios u ON u.id_usuarios = a.id_usuario
			JOIN public.tbl_motivos_ausentismo m ON m.id_motivo_ausentismo = a.id_motivo_ausentismo
			${whereClause}
			ORDER BY a.fecha_registro DESC, a.id_ausentismo DESC
		`;

		const result = await pool.query(query, valores);
		return result.rows;
	}

	/**
	 * Resuelve la ruta física segura de un PDF adjunto de un ausentismo para descarga/visualización.
	 */
	async obtenerArchivoDocumento(idAusentismo, idDocumento) {
		const ausId = Number.parseInt(idAusentismo, 10);
		const docId = Number.parseInt(idDocumento, 10);
		if (!Number.isInteger(ausId) || ausId <= 0 || !Number.isInteger(docId) || docId <= 0) {
			throw createHttpError(400, "Parámetros de documento inválidos");
		}

		const res = await pool.query(
			`SELECT id_documento_ausentismo, id_ausentismo, nombre_original, ruta_archivo, mime_type
			 FROM public.tbl_ausentismo_documentos
			 WHERE id_documento_ausentismo = $1 AND id_ausentismo = $2`,
			[docId, ausId]
		);
		if (res.rows.length === 0) {
			throw createHttpError(404, "Documento de ausentismo no encontrado");
		}

		const doc = res.rows[0];
		const absolutePath = resolverRutaArchivoSegura(doc.ruta_archivo);
		if (!fs.existsSync(absolutePath)) {
			throw createHttpError(404, "El archivo físico no existe en el servidor");
		}

		return {
			absolutePath,
			nombre_original: doc.nombre_original || "soporte-ausentismo.pdf",
			mime_type: doc.mime_type || "application/pdf",
		};
	}

	/**
	 * Elimina permanentemente un registro de ausentismo y todos sus archivos PDF en disco.
	 */
	async eliminarAusentismo(idAusentismo) {
		const id = Number.parseInt(idAusentismo, 10);
		if (!Number.isInteger(id) || id <= 0) {
			throw createHttpError(400, "ID de ausentismo inválido");
		}

		const client = await pool.connect();
		let rutasAEliminar = [];
		try {
			await client.query("BEGIN");

			const docsRes = await client.query(
				`SELECT ruta_archivo
				 FROM public.tbl_ausentismo_documentos
				 WHERE id_ausentismo = $1`,
				[id]
			);
			rutasAEliminar = docsRes.rows.map((r) => r.ruta_archivo).filter(Boolean);

			const deleteRes = await client.query(
				`DELETE FROM public.tbl_ausentismos
				 WHERE id_ausentismo = $1
				 RETURNING id_ausentismo`,
				[id]
			);
			if (deleteRes.rows.length === 0) {
				throw createHttpError(404, "Registro de ausentismo no encontrado");
			}

			await client.query("COMMIT");
		} catch (error) {
			await client.query("ROLLBACK").catch(() => {});
			throw error;
		} finally {
			client.release();
		}

		for (const ruta of rutasAEliminar) {
			await eliminarArchivoSiExiste(ruta).catch((err) => {
				logger.warn({ err, ruta }, "No se pudo eliminar archivo físico de ausentismo");
			});
		}

		return {
			id_ausentismo: id,
			documentos_eliminados: rutasAEliminar.length,
		};
	}
}

module.exports = new AusentismoService();
