const dashboardService = require("./dashboard.service");
const { resolveRequestPermissions } = require("../../common/middlewares/auth");
const { logger } = require("../../common/logger");

function esFechaISOValida(valor) {
	if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
		return false;
	}
	const [y, m, d] = valor.split("-").map(Number);
	const dt = new Date(Date.UTC(y, m - 1, d));
	return (
		dt.getUTCFullYear() === y &&
		dt.getUTCMonth() === m - 1 &&
		dt.getUTCDate() === d
	);
}

function diasEntreISO(desdeISO, hastaISO) {
	const [y1, m1, d1] = desdeISO.split("-").map(Number);
	const [y2, m2, d2] = hastaISO.split("-").map(Number);
	const t1 = Date.UTC(y1, m1 - 1, d1);
	const t2 = Date.UTC(y2, m2 - 1, d2);
	return Math.round((t2 - t1) / (24 * 60 * 60 * 1000)) + 1;
}

/**
 * Obtiene el resumen consolidado de KPIs para el Inicio del ERP,
 * filtrando automáticamente los bloques según los permisos efectivos del rol del usuario.
 */
async function obtenerKpis(req, res) {
	try {
		const idUsuarioActual = req.user?.id ? Number(req.user.id) : null;
		const fechaQuery =
			typeof req.query?.fecha === "string" && req.query.fecha.trim()
				? req.query.fecha.trim()
				: null;
		const fechaDesdeQuery =
			typeof req.query?.fecha_desde === "string" && req.query.fecha_desde.trim()
				? req.query.fecha_desde.trim()
				: null;
		const fechaHastaQuery =
			typeof req.query?.fecha_hasta === "string" && req.query.fecha_hasta.trim()
				? req.query.fecha_hasta.trim()
				: null;

		if (fechaQuery && !esFechaISOValida(fechaQuery)) {
			return res.status(400).json({
				success: false,
				error: "Parámetro de fecha inválido",
				message: "La fecha debe tener el formato YYYY-MM-DD",
			});
		}

		if (fechaDesdeQuery && !esFechaISOValida(fechaDesdeQuery)) {
			return res.status(400).json({
				success: false,
				error: "Parámetro de fecha inválido",
				message: "fecha_desde debe tener el formato YYYY-MM-DD",
			});
		}

		if (fechaHastaQuery && !esFechaISOValida(fechaHastaQuery)) {
			return res.status(400).json({
				success: false,
				error: "Parámetro de fecha inválido",
				message: "fecha_hasta debe tener el formato YYYY-MM-DD",
			});
		}

		let filtroFecha = fechaQuery;
		if (fechaDesdeQuery || fechaHastaQuery) {
			const desde = fechaDesdeQuery || fechaHastaQuery;
			const hasta = fechaHastaQuery || fechaDesdeQuery;
			if (hasta < desde) {
				return res.status(400).json({
					success: false,
					error: "Rango de fechas inválido",
					message: "fecha_hasta no puede ser anterior a fecha_desde",
				});
			}
			if (diasEntreISO(desde, hasta) > 366) {
				return res.status(400).json({
					success: false,
					error: "Rango de fechas inválido",
					message: "El rango máximo permitido es de 366 días",
				});
			}
			filtroFecha = { fechaDesde: desde, fechaHasta: hasta };
		}

		let permisosSet = null;
		if (req.user) {
			const info = await resolveRequestPermissions(req);
			if (!info.es_super_admin) {
				permisosSet = info.permisosSet;
			}
		}

		const kpis = await dashboardService.obtenerKpis(
			idUsuarioActual,
			filtroFecha,
			permisosSet
		);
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
