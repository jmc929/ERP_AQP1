const fs = require("node:fs");
const { pool } = require("../../config/db");
const { logger } = require("../../common/logger");
const {
	guardarArchivoUsuario,
	resolverRutaArchivoSegura,
	eliminarArchivoSiExiste,
} = require("../../common/storage/documentos.storage");

const DIAS_ALERTA_PROXIMO_VENCIMIENTO = 30;

function parseDateOnly(value) {
	if (!value) return null;
	if (value instanceof Date) {
		if (Number.isNaN(value.getTime())) return null;
		return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
	}
	const str = String(value).trim();
	const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
	if (!match) return null;
	const year = Number(match[1]);
	const month = Number(match[2]) - 1;
	const day = Number(match[3]);
	return new Date(Date.UTC(year, month, day));
}

function formatDateOnly(date) {
	if (!date) return null;
	const y = date.getUTCFullYear();
	const m = String(date.getUTCMonth() + 1).padStart(2, "0");
	const d = String(date.getUTCDate()).padStart(2, "0");
	return `${y}-${m}-${d}`;
}

function addMonthsUTC(date, months) {
	const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
	return d;
}

function addDaysUTC(date, days) {
	return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

function esUsuarioActivo(estadoNombre) {
	if (!estadoNombre) return true;
	const normalizado = String(estadoNombre).trim().toLowerCase();
	if (normalizado.includes("inactivo") || normalizado.includes("retir") || normalizado.includes("egres")) {
		return false;
	}
	return normalizado.includes("activo");
}

function esUsuarioEnEgreso(usuario) {
	if (!usuario) return false;
	return !esUsuarioActivo(usuario.estado_nombre) || Boolean(usuario.fecha_egreso);
}

function calcularFechaVencimiento(fechaDocumento, vigenciaMeses) {
	const base = parseDateOnly(fechaDocumento);
	const meses = Number(vigenciaMeses);
	if (!base || !Number.isInteger(meses) || meses <= 0) {
		return null;
	}
	return formatDateOnly(addMonthsUTC(base, meses));
}

function obtenerVencimientoEfectivo(doc, tipo) {
	if (doc?.fecha_vencimiento) {
		return parseDateOnly(doc.fecha_vencimiento);
	}
	if (doc?.fecha_documento && tipo?.vigencia_meses && Number(tipo.vigencia_meses) > 0) {
		return addMonthsUTC(parseDateOnly(doc.fecha_documento), Number(tipo.vigencia_meses));
	}
	return null;
}

function calcularEstadoItemTipo({ tipo, docsVigentes, diaIngreso, hoyDate }) {
	const ultimo = docsVigentes[0] || null;
	const tieneArchivo = Boolean(ultimo && ultimo.ruta_archivo);

	if (!ultimo) {
		if (tipo.etapa === "VIGENCIA" && tipo.obligatorio && tipo.vigencia_meses && diaIngreso) {
			const ingreso = parseDateOnly(diaIngreso);
			if (ingreso) {
				const fechaEsperada = addMonthsUTC(ingreso, Number(tipo.vigencia_meses));
				const avisoDesde = addDaysUTC(fechaEsperada, -DIAS_ALERTA_PROXIMO_VENCIMIENTO);
				if (hoyDate < avisoDesde) {
					return { estado: "al_dia", fecha_vencimiento_efectiva: formatDateOnly(fechaEsperada) };
				}
				if (hoyDate <= fechaEsperada) {
					return { estado: "por_vencer", fecha_vencimiento_efectiva: formatDateOnly(fechaEsperada) };
				}
				return { estado: "vencido", fecha_vencimiento_efectiva: formatDateOnly(fechaEsperada) };
			}
		}
		return {
			estado: tipo.obligatorio ? "faltante" : "opcional",
			fecha_vencimiento_efectiva: null,
		};
	}

	const vencimiento = obtenerVencimientoEfectivo(ultimo, tipo);
	const vencimientoStr = formatDateOnly(vencimiento);

	if (!tieneArchivo) {
		return {
			estado: "sin_archivo",
			fecha_vencimiento_efectiva: vencimientoStr,
		};
	}

	if (vencimiento) {
		const limiteProximo = addDaysUTC(hoyDate, DIAS_ALERTA_PROXIMO_VENCIMIENTO);
		if (vencimiento < hoyDate) {
			return { estado: "vencido", fecha_vencimiento_efectiva: vencimientoStr };
		}
		if (vencimiento <= limiteProximo) {
			return { estado: "por_vencer", fecha_vencimiento_efectiva: vencimientoStr };
		}
	}

	return { estado: "completo", fecha_vencimiento_efectiva: vencimientoStr };
}

/**
 * Función pura de evaluación de alertas documentales (fácil de probar con patrón AAA).
 * @param {{ usuarios: Array, tipos: Array, documentos: Array, hoy?: Date | string }} params
 * @returns {Array}
 */
function evaluarAlertasExpediente({ usuarios, tipos, documentos, hoy = new Date() }) {
	const hoyDate = parseDateOnly(hoy) || parseDateOnly(new Date());
	const tiposActivos = (tipos || []).filter((t) => t.activo !== false);

	const docsPorUsuarioYTipo = new Map();
	for (const doc of documentos || []) {
		if (doc.es_vigente === false) continue;
		const key = `${doc.id_usuarios}:${doc.id_tipo_documento}`;
		if (!docsPorUsuarioYTipo.has(key)) {
			docsPorUsuarioYTipo.set(key, []);
		}
		docsPorUsuarioYTipo.get(key).push(doc);
	}

	for (const lista of docsPorUsuarioYTipo.values()) {
		lista.sort((a, b) => {
			const fa = parseDateOnly(a.fecha_documento)?.getTime() || 0;
			const fb = parseDateOnly(b.fecha_documento)?.getTime() || 0;
			if (fb !== fa) return fb - fa;
			const sa = a.fecha_subida ? new Date(a.fecha_subida).getTime() : 0;
			const sb = b.fecha_subida ? new Date(b.fecha_subida).getTime() : 0;
			if (sb !== sa) return sb - sa;
			return (b.id_documento || 0) - (a.id_documento || 0);
		});
	}

	const alertas = [];

	for (const usuario of usuarios || []) {
		const enEgreso = esUsuarioEnEgreso(usuario);
		const etapasAplicables = enEgreso ? ["EGRESO"] : ["INGRESO", "VIGENCIA"];
		const pendientes = [];

		for (const tipo of tiposActivos) {
			if (!etapasAplicables.includes(tipo.etapa)) continue;

			const key = `${usuario.id_usuarios}:${tipo.id_tipo_documento}`;
			const docsVigentes = docsPorUsuarioYTipo.get(key) || [];
			const evaluacion = calcularEstadoItemTipo({
				tipo,
				docsVigentes,
				diaIngreso: usuario.dia_ingreso,
				hoyDate,
			});

			if (evaluacion.estado === "faltante") {
				const prefijo = tipo.etapa === "EGRESO" ? "Egreso pendiente" : "Falta subir";
				pendientes.push({
					tipo: tipo.codigo,
					id_tipo_documento: tipo.id_tipo_documento,
					etapa: tipo.etapa,
					categoria: tipo.etapa === "EGRESO" ? "egreso" : "faltante",
					mensaje: `${prefijo}: ${tipo.nombre}`,
					prioridad: tipo.prioridad_alerta || "alta",
				});
			} else if (evaluacion.estado === "sin_archivo" && tipo.obligatorio) {
				const prefijo = tipo.etapa === "EGRESO" ? "Egreso sin soporte PDF" : "Falta adjuntar archivo";
				pendientes.push({
					tipo: tipo.codigo,
					id_tipo_documento: tipo.id_tipo_documento,
					etapa: tipo.etapa,
					categoria: "sin_archivo",
					mensaje: `${prefijo}: ${tipo.nombre}`,
					prioridad: tipo.prioridad_alerta || "alta",
				});
			} else if (evaluacion.estado === "vencido") {
				pendientes.push({
					tipo: tipo.codigo,
					id_tipo_documento: tipo.id_tipo_documento,
					etapa: tipo.etapa,
					categoria: "vencido",
					mensaje: `${tipo.nombre} vencido (${evaluacion.fecha_vencimiento_efectiva})`,
					prioridad: "alta",
				});
			} else if (evaluacion.estado === "por_vencer") {
				pendientes.push({
					tipo: tipo.codigo,
					id_tipo_documento: tipo.id_tipo_documento,
					etapa: tipo.etapa,
					categoria: "por_vencer",
					mensaje: `${tipo.nombre} próximo a vencer (${evaluacion.fecha_vencimiento_efectiva})`,
					prioridad: "media",
				});
			}
		}

		if (pendientes.length > 0) {
			alertas.push({
				id_usuarios: usuario.id_usuarios,
				documento: usuario.documento,
				nombre: usuario.nombre,
				apellido: usuario.apellido,
				nombre_completo: `${usuario.nombre || ""} ${usuario.apellido || ""}`.trim(),
				estado_nombre: usuario.estado_nombre || null,
				en_egreso: enEgreso,
				fecha_egreso: usuario.fecha_egreso ? formatDateOnly(parseDateOnly(usuario.fecha_egreso)) : null,
				pendientes,
				total_pendientes: pendientes.length,
			});
		}
	}

	return alertas;
}

class UsuariosDocumentosService {
	async obtenerExpedienteUsuario(idUsuario) {
		const [usuarioRes, tiposRes, docsRes] = await Promise.all([
			pool.query(
				`SELECT
					u.id_usuarios,
					u.documento,
					u.nombre,
					u.apellido,
					u.dia_ingreso,
					u.fecha_egreso,
					u.id_estado,
					e.nombre AS estado_nombre,
					eps.nombre AS eps_nombre,
					arl.nombre AS arl_nombre,
					cc.nombre AS caja_compensacion_nombre,
					fp.nombre AS fondo_pensiones_nombre
				FROM public.usuarios u
				LEFT JOIN public.estado e ON u.id_estado = e.id_estado
				LEFT JOIN public.eps eps ON u.id_eps = eps.id_eps
				LEFT JOIN public.arl arl ON u.id_arl = arl.id_arl
				LEFT JOIN public.caja_compensacion cc ON u.id_caja_compensacion = cc.id_caja_compensacion
				LEFT JOIN public.fondo_pensiones fp ON u.id_fondo_pensiones = fp.id_fondo_pensiones
				WHERE u.id_usuarios = $1`,
				[idUsuario]
			),
			pool.query(
				`SELECT
					id_tipo_documento, codigo, nombre, etapa, obligatorio,
					permite_multiples, requiere_fecha, vigencia_meses,
					prioridad_alerta, activo, orden
				FROM public.tbl_tipo_documento_usuario
				WHERE activo = true
				ORDER BY orden ASC, nombre ASC`
			),
			pool.query(
				`SELECT
					d.id_documento,
					d.id_usuarios,
					d.id_tipo_documento,
					d.nombre_original,
					d.ruta_archivo,
					d.mime_type,
					d.tamano_bytes,
					d.fecha_documento,
					d.fecha_vencimiento,
					d.periodo,
					d.observaciones,
					d.es_vigente,
					d.id_usuario_subio,
					d.fecha_subida,
					TRIM(COALESCE(us.nombre, '') || ' ' || COALESCE(us.apellido, '')) AS subido_por_nombre
				FROM public.tbl_usuario_documentos d
				LEFT JOIN public.usuarios us ON d.id_usuario_subio = us.id_usuarios
				WHERE d.id_usuarios = $1
				ORDER BY d.es_vigente DESC, d.fecha_documento DESC NULLS LAST, d.fecha_subida DESC, d.id_documento DESC`,
				[idUsuario]
			),
		]);

		if (usuarioRes.rows.length === 0) {
			throw new Error("Usuario no encontrado");
		}

		const usuario = usuarioRes.rows[0];
		const enEgreso = esUsuarioEnEgreso(usuario);
		const hoyDate = parseDateOnly(new Date());

		const docsPorTipo = new Map();
		for (const doc of docsRes.rows) {
			if (!docsPorTipo.has(doc.id_tipo_documento)) {
				docsPorTipo.set(doc.id_tipo_documento, []);
			}
			docsPorTipo.get(doc.id_tipo_documento).push(doc);
		}

		const entidadesPorCodigo = {
			afiliacion_eps: usuario.eps_nombre || null,
			afiliacion_arl: usuario.arl_nombre || null,
			afiliacion_caja_compensacion: usuario.caja_compensacion_nombre || null,
			afiliacion_afp: usuario.fondo_pensiones_nombre || null,
		};

		const etapas = { INGRESO: [], VIGENCIA: [], EGRESO: [] };
		let totalObligatorios = 0;
		let totalCompletos = 0;
		let totalPendientes = 0;
		let totalVencidos = 0;

		for (const tipo of tiposRes.rows) {
			if (tipo.etapa === "EGRESO" && !enEgreso) {
				continue;
			}

			const documentosTipo = docsPorTipo.get(tipo.id_tipo_documento) || [];
			const vigentes = documentosTipo.filter((d) => d.es_vigente !== false);
			const evaluacion = calcularEstadoItemTipo({
				tipo,
				docsVigentes: vigentes,
				diaIngreso: usuario.dia_ingreso,
				hoyDate,
			});

			const etapaRelevanteParaResumen = enEgreso ? tipo.etapa === "EGRESO" : tipo.etapa !== "EGRESO";
			if (etapaRelevanteParaResumen && tipo.obligatorio) {
				totalObligatorios += 1;
				if (evaluacion.estado === "completo" || evaluacion.estado === "al_dia") {
					totalCompletos += 1;
				} else {
					totalPendientes += 1;
				}
			}
			if (etapaRelevanteParaResumen && (evaluacion.estado === "vencido" || evaluacion.estado === "por_vencer")) {
				totalVencidos += 1;
			}

			const item = {
				...tipo,
				entidad_asociada: entidadesPorCodigo[tipo.codigo] || null,
				estado: evaluacion.estado,
				fecha_vencimiento_efectiva: evaluacion.fecha_vencimiento_efectiva,
				total_registros: documentosTipo.length,
				ultimo_documento: vigentes[0] || documentosTipo[0] || null,
				documentos: documentosTipo,
			};

			if (etapas[tipo.etapa]) {
				etapas[tipo.etapa].push(item);
			}
		}

		return {
			usuario,
			en_egreso: enEgreso,
			resumen: {
				total_obligatorios: totalObligatorios,
				total_completos: totalCompletos,
				total_pendientes: totalPendientes,
				total_vencidos_o_proximos: totalVencidos,
			},
			etapas,
		};
	}

	async registrarDocumentoUsuario(idUsuario, datos, archivo, idUsuarioSubio) {
		const idTipo = Number(datos.id_tipo_documento);
		if (!Number.isInteger(idTipo) || idTipo <= 0) {
			throw new Error("El tipo de documento es obligatorio");
		}

		const client = await pool.connect();
		let archivoGuardado = null;

		try {
			await client.query("BEGIN");

			const [usuarioRes, tipoRes] = await Promise.all([
				client.query("SELECT id_usuarios FROM public.usuarios WHERE id_usuarios = $1", [idUsuario]),
				client.query(
					`SELECT id_tipo_documento, nombre, permite_multiples, vigencia_meses, activo
					FROM public.tbl_tipo_documento_usuario
					WHERE id_tipo_documento = $1`,
					[idTipo]
				),
			]);

			if (usuarioRes.rows.length === 0) {
				throw new Error("Usuario no encontrado");
			}
			if (tipoRes.rows.length === 0) {
				throw new Error("Tipo de documento no encontrado");
			}

			const tipo = tipoRes.rows[0];
			if (!archivo && !datos.fecha_documento && !datos.observaciones && !datos.periodo) {
				throw new Error("Debe adjuntar un archivo o ingresar fecha, periodo u observaciones");
			}

			if (archivo) {
				archivoGuardado = await guardarArchivoUsuario({
					idUsuario,
					buffer: archivo.buffer,
					originalname: archivo.originalname,
					mimetype: archivo.mimetype,
				});
			}

			if (!tipo.permite_multiples) {
				await client.query(
					`UPDATE public.tbl_usuario_documentos
					SET es_vigente = false
					WHERE id_usuarios = $1 AND id_tipo_documento = $2 AND es_vigente = true`,
					[idUsuario, idTipo]
				);
			}

			const fechaDocumento = datos.fecha_documento ? String(datos.fecha_documento).trim() : null;
			const fechaVencimiento = datos.fecha_vencimiento
				? String(datos.fecha_vencimiento).trim()
				: calcularFechaVencimiento(fechaDocumento, tipo.vigencia_meses);

			const insertRes = await client.query(
				`INSERT INTO public.tbl_usuario_documentos (
					id_usuarios,
					id_tipo_documento,
					nombre_original,
					ruta_archivo,
					mime_type,
					tamano_bytes,
					fecha_documento,
					fecha_vencimiento,
					periodo,
					observaciones,
					es_vigente,
					id_usuario_subio
				) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, $11)
				RETURNING *`,
				[
					idUsuario,
					idTipo,
					archivoGuardado?.nombre_original || null,
					archivoGuardado?.ruta_archivo || null,
					archivoGuardado?.mime_type || null,
					archivoGuardado?.tamano_bytes || null,
					fechaDocumento || null,
					fechaVencimiento || null,
					datos.periodo ? String(datos.periodo).trim().slice(0, 40) : null,
					datos.observaciones ? String(datos.observaciones).trim() : null,
					idUsuarioSubio || null,
				]
			);

			await client.query("COMMIT");
			logger.info(
				{ idUsuario, idTipo, idDocumento: insertRes.rows[0].id_documento, conArchivo: Boolean(archivoGuardado) },
				"Documento de usuario registrado exitosamente"
			);
			return insertRes.rows[0];
		} catch (error) {
			await client.query("ROLLBACK");
			if (archivoGuardado?.ruta_archivo) {
				await eliminarArchivoSiExiste(archivoGuardado.ruta_archivo).catch(() => {});
			}
			logger.error({ err: error, idUsuario }, "Error al registrar documento de usuario");
			throw error;
		} finally {
			client.release();
		}
	}

	async actualizarDocumentoUsuario(idUsuario, idDocumento, datos, archivo, idUsuarioSubio) {
		const client = await pool.connect();
		let archivoNuevo = null;
		let rutaAnteriorParaBorrar = null;

		try {
			await client.query("BEGIN");

			const existenteRes = await client.query(
				`SELECT d.*, t.vigencia_meses
				FROM public.tbl_usuario_documentos d
				INNER JOIN public.tbl_tipo_documento_usuario t ON t.id_tipo_documento = d.id_tipo_documento
				WHERE d.id_documento = $1 AND d.id_usuarios = $2`,
				[idDocumento, idUsuario]
			);

			if (existenteRes.rows.length === 0) {
				throw new Error("Documento no encontrado");
			}

			const actual = existenteRes.rows[0];

			if (archivo) {
				archivoNuevo = await guardarArchivoUsuario({
					idUsuario,
					buffer: archivo.buffer,
					originalname: archivo.originalname,
					mimetype: archivo.mimetype,
				});
				if (actual.ruta_archivo) {
					rutaAnteriorParaBorrar = actual.ruta_archivo;
				}
			}

			const fechaDocumento =
				datos.fecha_documento !== undefined
					? datos.fecha_documento || null
					: actual.fecha_documento;

			let fechaVencimiento;
			if (datos.fecha_vencimiento !== undefined) {
				fechaVencimiento = datos.fecha_vencimiento || null;
			} else if (datos.fecha_documento !== undefined && actual.vigencia_meses) {
				fechaVencimiento = calcularFechaVencimiento(fechaDocumento, actual.vigencia_meses);
			} else {
				fechaVencimiento = actual.fecha_vencimiento;
			}

			const periodo =
				datos.periodo !== undefined
					? datos.periodo
						? String(datos.periodo).trim().slice(0, 40)
						: null
					: actual.periodo;

			const observaciones =
				datos.observaciones !== undefined
					? datos.observaciones
						? String(datos.observaciones).trim()
						: null
					: actual.observaciones;

			const updateRes = await client.query(
				`UPDATE public.tbl_usuario_documentos
				SET
					nombre_original = $1,
					ruta_archivo = $2,
					mime_type = $3,
					tamano_bytes = $4,
					fecha_documento = $5,
					fecha_vencimiento = $6,
					periodo = $7,
					observaciones = $8,
					id_usuario_subio = COALESCE($9, id_usuario_subio),
					fecha_subida = CASE WHEN $10 THEN CURRENT_TIMESTAMP ELSE fecha_subida END
				WHERE id_documento = $11 AND id_usuarios = $12
				RETURNING *`,
				[
					archivoNuevo ? archivoNuevo.nombre_original : actual.nombre_original,
					archivoNuevo ? archivoNuevo.ruta_archivo : actual.ruta_archivo,
					archivoNuevo ? archivoNuevo.mime_type : actual.mime_type,
					archivoNuevo ? archivoNuevo.tamano_bytes : actual.tamano_bytes,
					fechaDocumento,
					fechaVencimiento,
					periodo,
					observaciones,
					idUsuarioSubio || null,
					Boolean(archivoNuevo),
					idDocumento,
					idUsuario,
				]
			);

			await client.query("COMMIT");

			if (rutaAnteriorParaBorrar) {
				await eliminarArchivoSiExiste(rutaAnteriorParaBorrar).catch((e) => {
					logger.warn({ err: e, rutaAnteriorParaBorrar }, "No se pudo eliminar archivo anterior");
				});
			}

			return updateRes.rows[0];
		} catch (error) {
			await client.query("ROLLBACK");
			if (archivoNuevo?.ruta_archivo) {
				await eliminarArchivoSiExiste(archivoNuevo.ruta_archivo).catch(() => {});
			}
			logger.error({ err: error, idUsuario, idDocumento }, "Error al actualizar documento de usuario");
			throw error;
		} finally {
			client.release();
		}
	}

	async obtenerArchivoDocumento(idUsuario, idDocumento) {
		const res = await pool.query(
			`SELECT id_documento, nombre_original, ruta_archivo, mime_type
			FROM public.tbl_usuario_documentos
			WHERE id_documento = $1 AND id_usuarios = $2`,
			[idDocumento, idUsuario]
		);

		if (res.rows.length === 0) {
			throw new Error("Documento no encontrado");
		}

		const doc = res.rows[0];
		if (!doc.ruta_archivo) {
			throw new Error("Este registro aún no tiene un archivo adjunto");
		}

		const absolutePath = resolverRutaArchivoSegura(doc.ruta_archivo);
		if (!fs.existsSync(absolutePath)) {
			throw new Error("El archivo físico no existe en el servidor");
		}

		return {
			absolutePath,
			nombre_original: doc.nombre_original || "documento",
			mime_type: doc.mime_type || "application/octet-stream",
		};
	}

	async eliminarDocumentoUsuario(idUsuario, idDocumento) {
		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			const deleteRes = await client.query(
				`DELETE FROM public.tbl_usuario_documentos
				WHERE id_documento = $1 AND id_usuarios = $2
				RETURNING id_documento, id_tipo_documento, ruta_archivo, es_vigente`,
				[idDocumento, idUsuario]
			);

			if (deleteRes.rows.length === 0) {
				throw new Error("Documento no encontrado");
			}

			const eliminado = deleteRes.rows[0];

			// Si se eliminó el documento vigente de un tipo único y había un histórico previo, promover el más reciente
			if (eliminado.es_vigente) {
				await client.query(
					`UPDATE public.tbl_usuario_documentos
					SET es_vigente = true
					WHERE id_documento = (
						SELECT d.id_documento
						FROM public.tbl_usuario_documentos d
						INNER JOIN public.tbl_tipo_documento_usuario t ON t.id_tipo_documento = d.id_tipo_documento
						WHERE d.id_usuarios = $1
						  AND d.id_tipo_documento = $2
						  AND t.permite_multiples = false
						  AND NOT EXISTS (
							SELECT 1 FROM public.tbl_usuario_documentos dv
							WHERE dv.id_usuarios = $1 AND dv.id_tipo_documento = $2 AND dv.es_vigente = true
						  )
						ORDER BY d.fecha_subida DESC, d.id_documento DESC
						LIMIT 1
					)`,
					[idUsuario, eliminado.id_tipo_documento]
				);
			}

			await client.query("COMMIT");

			if (eliminado.ruta_archivo) {
				await eliminarArchivoSiExiste(eliminado.ruta_archivo).catch((e) => {
					logger.warn({ err: e, ruta: eliminado.ruta_archivo }, "No se pudo eliminar archivo físico");
				});
			}

			return true;
		} catch (error) {
			await client.query("ROLLBACK");
			logger.error({ err: error, idUsuario, idDocumento }, "Error al eliminar documento de usuario");
			throw error;
		} finally {
			client.release();
		}
	}
}

const usuariosDocumentosService = new UsuariosDocumentosService();
usuariosDocumentosService.evaluarAlertasExpediente = evaluarAlertasExpediente;
usuariosDocumentosService.calcularFechaVencimiento = calcularFechaVencimiento;
usuariosDocumentosService.esUsuarioActivo = esUsuarioActivo;
usuariosDocumentosService.esUsuarioEnEgreso = esUsuarioEnEgreso;

module.exports = usuariosDocumentosService;
