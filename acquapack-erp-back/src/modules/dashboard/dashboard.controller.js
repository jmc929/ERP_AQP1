const dashboardService = require("./dashboard.service");
const { logger } = require("../../common/logger");

/**
 * Obtiene el resumen consolidado de KPIs para el Inicio del ERP
 */
async function obtenerKpis(req, res) {
	try {
		const idUsuarioActual = req.user?.id ? Number(req.user.id) : null;
		const kpis = await dashboardService.obtenerKpis(idUsuarioActual);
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
