const dashboardService = require("./dashboard.service");
const { logger } = require("../../common/logger");

/**
 * Obtiene el resumen consolidado de KPIs para el Inicio del ERP
 */
async function obtenerKpis(req, res) {
	try {
		const idUsuarioActual = req.user?.id ? Number(req.user.id) : null;
		const fechaQuery =
			typeof req.query?.fecha === "string" && req.query.fecha.trim()
				? req.query.fecha.trim()
				: null;

		if (fechaQuery && !/^\d{4}-\d{2}-\d{2}$/.test(fechaQuery)) {
			return res.status(400).json({
				success: false,
				error: "Parámetro de fecha inválido",
				message: "La fecha debe tener el formato YYYY-MM-DD",
			});
		}

		const kpis = await dashboardService.obtenerKpis(idUsuarioActual, fechaQuery);
		res.json({
			success: true,
			kpis,
		});
	} catch (error) {
		logger.error({ err: error }, "Error en obtenerKpis controller");
		res.status(500).json({
			success: false,
			error: "Error interno del servidor",
			message: error.message,
		});
	}
}

module.exports = {
	obtenerKpis,
};
