const { pool } = require("../../config/db");
const { logger } = require("../../common/logger");
const produccionService = require("../produccion/produccion.service");
const usuariosService = require("../usuarios/usuarios.service");

const ZONA_HORARIA_COLOMBIA = "America/Bogota";

const colombiaDateFormatter = new Intl.DateTimeFormat("en-US", {
	timeZone: ZONA_HORARIA_COLOMBIA,
	year: "numeric",
	month: "2-digit",
	day: "2-digit",
});

function obtenerFechaColombiaISO(fecha = new Date()) {
	const parts = colombiaDateFormatter.formatToParts(fecha);
	const year = parts.find((p) => p.type === "year")?.value;
	const month = parts.find((p) => p.type === "month")?.value;
	const day = parts.find((p) => p.type === "day")?.value;
	return `${year}-${month}-${day}`;
}

function restarDiasISO(fechaISO, dias) {
	const [y, m, d] = fechaISO.split("-").map(Number);
	const date = new Date(Date.UTC(y, m - 1, d));
	date.setUTCDate(date.getUTCDate() - dias);
	return date.toISOString().slice(0, 10);
}

/**
 * Servicio consolidado de KPIs para la pantalla de Inicio del ERP
 */
class DashboardService {
	/**
	 * Obtiene todos los KPIs operativos, comerciales y de gestión humana en una sola consulta paralela
	 * @param {number|null} idUsuarioActual - ID del usuario autenticado
	 * @returns {Promise<Object>}
	 */
	async obtenerKpis(idUsuarioActual = null) {
		const fechaCalendarioHoy = obtenerFechaColombiaISO();
		const turnoActual = await produccionService.determinarTurnoPorHora().catch(() => null);
		const fechaTurnoHoy = turnoActual?.fecha_turno || fechaCalendarioHoy;
		const inicioMes = `${fechaTurnoHoy.slice(0, 7)}-01`;
		const hace6Dias = restarDiasISO(fechaTurnoHoy, 6);

		const [
			prodResumenRes,
			prodPorTipoRes,
			prodPorMaquinaRes,
			prodUltimos7DiasRes,
			prodUltimos7DiasDetalleRes,
			parosRes,
			usuariosActivosRes,
			alertasUsuarios,
			tareasRes,
			nominaMesRes,
			ventasMesRes,
			comprasMesRes,
			cajasRes,
			stockBajoRes,
		] = await Promise.all([
			// 1. Producción hoy (fecha_turno) y mes actual
			pool.query(
				`
				SELECT
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno = $1::date) AS registros_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $1::date AND pm.id_medida = 5), 0) AS kilos_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $1::date AND pm.id_medida = 2), 0) AS metros_hoy,
					COUNT(DISTINCT p.id_produccion) AS registros_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros_mes
				FROM public.produccion p
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				WHERE p.fecha_turno >= $2::date
				`,
				[fechaTurnoHoy, inicioMes]
			),

			// 2. Producción por tipo de máquina (mes actual y hoy)
			pool.query(
				`
				SELECT
					tm.id_tipo_maquina,
					tm.nombre AS tipo_maquina,
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno = $1::date) AS registros_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $1::date AND pm.id_medida = 5), 0) AS kilos_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $1::date AND pm.id_medida = 2), 0) AS metros_hoy,
					COUNT(DISTINCT p.id_produccion) AS registros_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros_mes
				FROM public.tipo_maquina tm
				LEFT JOIN public.maquinas m ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.produccion p ON p.id_maquina = m.id_maquina AND p.fecha_turno >= $2::date
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				GROUP BY tm.id_tipo_maquina, tm.nombre
				ORDER BY kilos_mes DESC, metros_mes DESC, tm.nombre ASC
				`,
				[fechaTurnoHoy, inicioMes]
			),

			// 2b. Producción por máquina individual (mes actual y hoy)
			pool.query(
				`
				SELECT
					m.id_maquina,
					m.nombre AS maquina,
					m.id_tipo_maquina,
					COALESCE(tm.nombre, 'Sin tipo') AS tipo_maquina,
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno = $1::date) AS registros_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $1::date AND pm.id_medida = 5), 0) AS kilos_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $1::date AND pm.id_medida = 2), 0) AS metros_hoy,
					COUNT(DISTINCT p.id_produccion) AS registros_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros_mes
				FROM public.maquinas m
				LEFT JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.produccion p ON p.id_maquina = m.id_maquina AND p.fecha_turno >= $2::date
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				GROUP BY m.id_maquina, m.nombre, m.id_tipo_maquina, tm.nombre
				ORDER BY tm.nombre ASC NULLS LAST, m.nombre ASC
				`,
				[fechaTurnoHoy, inicioMes]
			),

			// 3. Tendencia de producción últimos 7 días operativos
			pool.query(
				`
				SELECT
					TO_CHAR(p.fecha_turno, 'YYYY-MM-DD') AS fecha,
					COUNT(DISTINCT p.id_produccion) AS registros,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros
				FROM public.produccion p
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date
				GROUP BY p.fecha_turno
				ORDER BY p.fecha_turno ASC
				`,
				[hace6Dias, fechaTurnoHoy]
			),

			// 3b. Detalle diario últimos 7 días por máquina y tipo de máquina
			pool.query(
				`
				SELECT
					TO_CHAR(p.fecha_turno, 'YYYY-MM-DD') AS fecha,
					p.id_maquina,
					m.id_tipo_maquina,
					COUNT(DISTINCT p.id_produccion) AS registros,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros
				FROM public.produccion p
				LEFT JOIN public.maquinas m ON p.id_maquina = m.id_maquina
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date
				GROUP BY p.id_maquina, m.id_tipo_maquina, p.fecha_turno
				ORDER BY p.fecha_turno ASC, p.id_maquina ASC
				`,
				[hace6Dias, fechaTurnoHoy]
			),

			// 4. Paros de máquina hoy y mes actual
			pool.query(
				`
				SELECT
					COUNT(*) FILTER (WHERE fecha_paro = $1::date) AS paros_hoy,
					COUNT(*) AS paros_mes
				FROM public.tbl_paros
				WHERE fecha_paro >= $2::date
				`,
				[fechaCalendarioHoy, inicioMes]
			).catch(() => ({ rows: [{ paros_hoy: 0, paros_mes: 0 }] })),

			// 5. Usuarios activos
			pool.query(
				`
				SELECT COUNT(*) AS total_activos
				FROM public.usuarios u
				LEFT JOIN public.estado e ON u.id_estado = e.id_estado
				WHERE e.nombre ILIKE '%activo%' OR u.id_estado = 1
				`
			),

			// 6. Alertas documentales de usuarios (reutiliza servicio oficial)
			usuariosService.obtenerAlertasUsuarios().catch(() => []),

			// 7. Tareas (pendientes, en proceso, terminadas y del usuario actual)
			pool.query(
				`
				SELECT
					COUNT(*) FILTER (WHERE id_estado = 21) AS pendientes,
					COUNT(*) FILTER (WHERE id_estado = 22) AS en_proceso,
					COUNT(*) FILTER (WHERE id_estado = 23) AS terminadas,
					COUNT(*) FILTER (WHERE id_estado IN (21, 22) AND id_usuarios = $1) AS mis_activas
				FROM public.tareas
				`,
				[idUsuarioActual || -1]
			),

			// 8. Nóminas del mes actual
			pool.query(
				`
				SELECT
					COUNT(*) AS cantidad_mes,
					COALESCE(SUM(total_pagar), 0) AS total_pagado_mes
				FROM public.nomina
				WHERE fecha_nomina >= $1::date
				`,
				[inicioMes]
			),

			// 9. Ventas / salidas del mes actual
			pool.query(
				`
				SELECT
					COUNT(*) AS cantidad_mes,
					COALESCE(SUM(total_factura), 0) AS total_mes
				FROM public.salidas
				WHERE fecha_creacion >= $1::date
				`,
				[inicioMes]
			),

			// 10. Compras / facturas del mes actual
			pool.query(
				`
				SELECT
					COUNT(*) AS cantidad_mes,
					COALESCE(SUM(total_factura), 0) AS total_mes
				FROM public.facturas
				WHERE fecha_creacion >= $1::date
				`,
				[inicioMes]
			),

			// 11. Saldo total en cajas activas
			pool.query(
				`
				SELECT
					COUNT(*) AS cantidad_activas,
					COALESCE(SUM(c.saldo_actual), 0) AS saldo_total
				FROM public.cajas c
				LEFT JOIN public.estado e ON c.id_estado = e.id_estado
				WHERE e.nombre ILIKE '%activo%' OR c.id_estado = 1
				`
			),

			// 12. Productos activos y alertas de stock bajo
			pool.query(
				`
				SELECT
					COUNT(*) AS total_activos,
					COUNT(*) FILTER (
						WHERE COALESCE(p.cantidad_minima, 0) > 0
						  AND COALESCE(p.cantidad_total, 0) <= p.cantidad_minima
					) AS stock_bajo
				FROM public.producto p
				LEFT JOIN public.estado e ON p.id_estado = e.id_estado
				WHERE e.nombre ILIKE '%activo%' OR p.id_estado IN (1, 2)
				`
			),
		]);

		// Construir serie completa de los últimos 7 días (sin huecos en días sin producción)
		const mapa7Dias = new Map();
		for (const row of prodUltimos7DiasRes.rows || []) {
			mapa7Dias.set(row.fecha, {
				fecha: row.fecha,
				registros: Number(row.registros) || 0,
				kilos: Math.round((parseFloat(row.kilos) || 0) * 100) / 100,
				metros: Math.round((parseFloat(row.metros) || 0) * 100) / 100,
			});
		}

		const ultimos7Dias = [];
		for (let i = 6; i >= 0; i--) {
			const f = restarDiasISO(fechaTurnoHoy, i);
			ultimos7Dias.push(
				mapa7Dias.get(f) || {
					fecha: f,
					registros: 0,
					kilos: 0,
					metros: 0,
				}
			);
		}

		const prodRow = prodResumenRes.rows?.[0] || {};
		const parosRow = parosRes.rows?.[0] || {};
		const usuariosRow = usuariosActivosRes.rows?.[0] || {};
		const tareasRow = tareasRes.rows?.[0] || {};
		const nominaRow = nominaMesRes.rows?.[0] || {};
		const ventasRow = ventasMesRes.rows?.[0] || {};
		const comprasRow = comprasMesRes.rows?.[0] || {};
		const cajasRow = cajasRes.rows?.[0] || {};
		const stockRow = stockBajoRes.rows?.[0] || {};

		const alertasLista = Array.isArray(alertasUsuarios) ? alertasUsuarios : [];
		const alertasAlta = alertasLista.filter((a) =>
			(a.pendientes || []).some((p) => p.prioridad === "alta")
		).length;
		const alertasMedia = alertasLista.filter(
			(a) =>
				(a.pendientes || []).some((p) => p.prioridad === "media") &&
				!(a.pendientes || []).some((p) => p.prioridad === "alta")
		).length;

		logger.info(
			{ fechaTurnoHoy, inicioMes, alertas: alertasLista.length },
			"KPIs de dashboard generados exitosamente"
		);

		return {
			fecha_hoy: fechaCalendarioHoy,
			fecha_turno_hoy: fechaTurnoHoy,
			inicio_mes: inicioMes,
			turno_actual: turnoActual
				? {
						id_turno: turnoActual.id_turno,
						nombre: turnoActual.nombre,
						horario: turnoActual.horario,
						fecha_turno: turnoActual.fecha_turno || fechaTurnoHoy,
					}
				: null,
			produccion: {
				registros_hoy: Number(prodRow.registros_hoy) || 0,
				kilos_hoy: Math.round((parseFloat(prodRow.kilos_hoy) || 0) * 100) / 100,
				metros_hoy: Math.round((parseFloat(prodRow.metros_hoy) || 0) * 100) / 100,
				registros_mes: Number(prodRow.registros_mes) || 0,
				kilos_mes: Math.round((parseFloat(prodRow.kilos_mes) || 0) * 100) / 100,
				metros_mes: Math.round((parseFloat(prodRow.metros_mes) || 0) * 100) / 100,
				paros_hoy: Number(parosRow.paros_hoy) || 0,
				paros_mes: Number(parosRow.paros_mes) || 0,
				por_tipo_maquina: (prodPorTipoRes.rows || []).map((r) => ({
					id_tipo_maquina: r.id_tipo_maquina,
					tipo_maquina: r.tipo_maquina,
					registros_hoy: Number(r.registros_hoy) || 0,
					kilos_hoy: Math.round((parseFloat(r.kilos_hoy) || 0) * 100) / 100,
					metros_hoy: Math.round((parseFloat(r.metros_hoy) || 0) * 100) / 100,
					registros_mes: Number(r.registros_mes) || 0,
					kilos_mes: Math.round((parseFloat(r.kilos_mes) || 0) * 100) / 100,
					metros_mes: Math.round((parseFloat(r.metros_mes) || 0) * 100) / 100,
				})),
				por_maquina: (prodPorMaquinaRes.rows || [])
					.filter((r) => r && r.id_maquina != null)
					.map((r) => ({
						id_maquina: r.id_maquina,
						maquina: r.maquina || `Máquina #${r.id_maquina}`,
						id_tipo_maquina: r.id_tipo_maquina ?? null,
						tipo_maquina: r.tipo_maquina || "Sin tipo",
						registros_hoy: Number(r.registros_hoy) || 0,
						kilos_hoy: Math.round((parseFloat(r.kilos_hoy) || 0) * 100) / 100,
						metros_hoy: Math.round((parseFloat(r.metros_hoy) || 0) * 100) / 100,
						registros_mes: Number(r.registros_mes) || 0,
						kilos_mes: Math.round((parseFloat(r.kilos_mes) || 0) * 100) / 100,
						metros_mes: Math.round((parseFloat(r.metros_mes) || 0) * 100) / 100,
					})),
				ultimos_7_dias: ultimos7Dias,
				ultimos_7_dias_detalle: (prodUltimos7DiasDetalleRes.rows || [])
					.filter((r) => r && r.fecha)
					.map((r) => ({
						fecha: r.fecha,
						id_maquina: r.id_maquina ?? null,
						id_tipo_maquina: r.id_tipo_maquina ?? null,
						registros: Number(r.registros) || 0,
						kilos: Math.round((parseFloat(r.kilos) || 0) * 100) / 100,
						metros: Math.round((parseFloat(r.metros) || 0) * 100) / 100,
					})),
			},
			usuarios: {
				total_activos: Number(usuariosRow.total_activos) || 0,
				con_alertas: alertasLista.length,
				alertas_alta: alertasAlta,
				alertas_media: alertasMedia,
				alertas: alertasLista,
			},
			tareas: {
				pendientes: Number(tareasRow.pendientes) || 0,
				en_proceso: Number(tareasRow.en_proceso) || 0,
				terminadas: Number(tareasRow.terminadas) || 0,
				activas_total:
					(Number(tareasRow.pendientes) || 0) + (Number(tareasRow.en_proceso) || 0),
				mis_activas: Number(tareasRow.mis_activas) || 0,
			},
			nomina: {
				cantidad_mes: Number(nominaRow.cantidad_mes) || 0,
				total_pagado_mes: Math.round((parseFloat(nominaRow.total_pagado_mes) || 0) * 100) / 100,
			},
			comercial: {
				ventas_cantidad_mes: Number(ventasRow.cantidad_mes) || 0,
				ventas_total_mes: Math.round((parseFloat(ventasRow.total_mes) || 0) * 100) / 100,
				compras_cantidad_mes: Number(comprasRow.cantidad_mes) || 0,
				compras_total_mes: Math.round((parseFloat(comprasRow.total_mes) || 0) * 100) / 100,
			},
			cajas: {
				cantidad_activas: Number(cajasRow.cantidad_activas) || 0,
				saldo_total: Math.round((parseFloat(cajasRow.saldo_total) || 0) * 100) / 100,
			},
			inventario: {
				productos_activos: Number(stockRow.total_activos) || 0,
				stock_bajo: Number(stockRow.stock_bajo) || 0,
			},
		};
	}
}

module.exports = new DashboardService();
