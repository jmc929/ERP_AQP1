const ausentismoService = require("./ausentismo.service");
const { resolveRequestPermissions } = require("../../common/middlewares/auth");
const { logger } = require("../../common/logger");

function responderError(res, error, contexto) {
	logger.error({ err: error }, `Error en ${contexto}`);
	const status = error.statusCode || 500;
	const etiqueta =
		status === 400
			? "Error de validación"
			: status === 401
				? "No autorizado"
				: status === 403
					? "Acceso denegado"
					: status === 404
						? "No encontrado"
						: status === 409
							? "Conflicto"
							: "Error interno del servidor";

	return res.status(status).json({
		success: false,
		error: etiqueta,
		message: error.message || "Error interno del servidor",
	});
}

async function obtenerMotivos(req, res) {
	try {
		const quiereInactivos =
			req.query?.incluir_inactivos === "1" || req.query?.incluir_inactivos === "true";

		let incluirInactivos = false;
		if (quiereInactivos) {
			const info = await resolveRequestPermissions(req);
			incluirInactivos =
				info.es_super_admin ||
				info.permisosSet.has("gestion_humana.ausentismo.configuracion") ||
				info.permisosSet.has("gestion_humana.ausentismo.ver");
		}

		const motivos = await ausentismoService.obtenerMotivos({ incluirInactivos });
		return res.json({
			success: true,
			motivos,
		});
	} catch (error) {
		return responderError(res, error, "obtenerMotivos controller");
	}
}

async function crearMotivo(req, res) {
	try {
		const { nombre, activo } = req.body || {};
		const motivo = await ausentismoService.crearMotivo({ nombre, activo });
		return res.status(201).json({
			success: true,
			message: "Motivo de ausentismo creado exitosamente",
			motivo,
		});
	} catch (error) {
		return responderError(res, error, "crearMotivo controller");
	}
}

async function actualizarMotivo(req, res) {
	try {
		const { id } = req.params;
		const { nombre, activo } = req.body || {};
		const motivo = await ausentismoService.actualizarMotivo(id, { nombre, activo });
		return res.json({
			success: true,
			message: "Motivo de ausentismo actualizado exitosamente",
			motivo,
		});
	} catch (error) {
		return responderError(res, error, "actualizarMotivo controller");
	}
}

async function eliminarMotivo(req, res) {
	try {
		const { id } = req.params;
		await ausentismoService.eliminarMotivo(id);
		return res.json({
			success: true,
			message: "Motivo de ausentismo eliminado permanentemente",
		});
	} catch (error) {
		return responderError(res, error, "eliminarMotivo controller");
	}
}

async function crearAusentismo(req, res) {
	try {
		const idUsuario = req.user?.id_usuarios ?? req.user?.id;
		const {
			id_motivo_ausentismo,
			fecha_desde,
			fecha_hasta,
			incluye_horas,
			hora_desde,
			hora_hasta,
			observaciones,
		} = req.body || {};

		const archivos = Array.isArray(req.files) ? req.files : [];

		const ausentismo = await ausentismoService.crearAusentismo({
			idUsuario,
			idMotivoAusentismo: id_motivo_ausentismo,
			fechaDesde: fecha_desde,
			fechaHasta: fecha_hasta,
			incluyeHoras: incluye_horas,
			horaDesde: hora_desde,
			horaHasta: hora_hasta,
			observaciones,
			archivos,
		});

		return res.status(201).json({
			success: true,
			message: "Ausentismo registrado exitosamente",
			ausentismo,
		});
	} catch (error) {
		return responderError(res, error, "crearAusentismo controller");
	}
}

async function obtenerAusentismos(req, res) {
	try {
		const { busqueda, id_motivo, fecha_desde, fecha_hasta } = req.query || {};
		const ausentismos = await ausentismoService.obtenerAusentismos({
			busqueda,
			idMotivo: id_motivo,
			fechaDesde: fecha_desde,
			fechaHasta: fecha_hasta,
		});

		return res.json({
			success: true,
			ausentismos,
		});
	} catch (error) {
		return responderError(res, error, "obtenerAusentismos controller");
	}
}

async function descargarDocumentoAusentismo(req, res) {
	try {
		const { id, docId } = req.params;
		const archivo = await ausentismoService.obtenerArchivoDocumento(id, docId);
		const disposition = req.query.download === "1" ? "attachment" : "inline";
		const safeName = String(archivo.nombre_original).replace(/["\r\n]/g, "_");

		res.setHeader("Content-Type", archivo.mime_type);
		res.setHeader("Content-Disposition", `${disposition}; filename="${safeName}"`);
		return res.sendFile(archivo.absolutePath);
	} catch (error) {
		return responderError(res, error, "descargarDocumentoAusentismo controller");
	}
}

async function eliminarAusentismo(req, res) {
	try {
		const { id } = req.params;
		const resultado = await ausentismoService.eliminarAusentismo(id);
		return res.json({
			success: true,
			message: "Registro de ausentismo eliminado permanentemente",
			...resultado,
		});
	} catch (error) {
		return responderError(res, error, "eliminarAusentismo controller");
	}
}

module.exports = {
	obtenerMotivos,
	crearMotivo,
	actualizarMotivo,
	eliminarMotivo,
	crearAusentismo,
	obtenerAusentismos,
	descargarDocumentoAusentismo,
	eliminarAusentismo,
};
