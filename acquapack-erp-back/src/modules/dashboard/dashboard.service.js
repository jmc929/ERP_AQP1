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

function sumarDiasISO(fechaISO, dias) {
	return restarDiasISO(fechaISO, -dias);
}

function listarDiasRangoISO(desdeISO, hastaISO) {
	const dias = [];
	let actual = desdeISO;
	let guard = 0;
	while (actual <= hastaISO && guard < 400) {
		dias.push(actual);
		actual = sumarDiasISO(actual, 1);
		guard += 1;
	}
	return dias;
}

function obtenerInicioSiguienteMesISO(fechaISO) {
	const [y, m] = fechaISO.split("-").map(Number);
	const date = new Date(Date.UTC(y, m, 1));
	return date.toISOString().slice(0, 10);
}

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

/**
 * Servicio consolidado de KPIs para la pantalla de Inicio del ERP
 */
class DashboardService {
	/**
	 * Obtiene todos los KPIs operativos, comerciales y de gestión humana en una sola consulta paralela.
	 * Si se proporciona `permisosSet` (usuario no Super Admin), omite la consulta SQL y devuelve `null`
	 * en los bloques para los cuales el usuario no tiene permiso.
	 * @param {number|null} idUsuarioActual - ID del usuario autenticado
	 * @param {string|null} fechaFiltro - Fecha operativa opcional (YYYY-MM-DD) seleccionada en el calendario
	 * @param {Set<string>|null} permisosSet - Conjunto de permisos activos del usuario (null = acceso total)
	 * @returns {Promise<Object>}
	 */
	async obtenerKpis(idUsuarioActual = null, fechaFiltro = null, permisosSet = null) {
		const tienePermiso = (...codigos) =>
			!permisosSet || codigos.some((c) => permisosSet.has(c));

		const bloquesAutorizados = {
			produccion: tienePermiso("produccion.ver", "produccion.informes", "produccion.corregir"),
			paros: tienePermiso("produccion.ver_paros"),
			usuarios: tienePermiso("gestion_humana.usuarios.ver", "gestion_humana.usuarios.expediente"),
			tareas: tienePermiso("gestion_tareas.ver", "gestion_tareas.gestionar"),
			nomina: tienePermiso("gestion_humana.nomina.ver"),
			ventas: tienePermiso("ventas.ver_ventas"),
			compras: tienePermiso("compras.ver_factura"),
			cajas: tienePermiso("cajas.ver"),
			inventario: tienePermiso(
				"inventario.productos.catalogo",
				"inventario.bodegas.ver_inventario",
				"inventario.costos"
			),
		};

		const consultarTurnoYCalendario =
			bloquesAutorizados.produccion || bloquesAutorizados.paros;

		const fechaCalendarioHoy = obtenerFechaColombiaISO();
		const turnoActual = consultarTurnoYCalendario
			? await produccionService.determinarTurnoPorHora().catch(() => null)
			: null;
		const fechaTurnoRealHoy = turnoActual?.fecha_turno || fechaCalendarioHoy;

		// Normalizar filtro de fecha: null (hoy), string YYYY-MM-DD (día único) o { fechaDesde, fechaHasta } (rango o día único)
		let rangoInicio = fechaTurnoRealHoy;
		let rangoFin = fechaTurnoRealHoy;
		let tieneFechaFiltro = false;

		if (typeof fechaFiltro === "string" && esFechaISOValida(fechaFiltro)) {
			rangoInicio = fechaFiltro;
			rangoFin = fechaFiltro;
			tieneFechaFiltro = true;
		} else if (fechaFiltro && typeof fechaFiltro === "object") {
			const fDesde = esFechaISOValida(fechaFiltro.fechaDesde)
				? fechaFiltro.fechaDesde
				: null;
			const fHasta = esFechaISOValida(fechaFiltro.fechaHasta)
				? fechaFiltro.fechaHasta
				: null;
			if (fDesde || fHasta) {
				const d1 = fDesde || fHasta;
				const d2 = fHasta || fDesde;
				rangoInicio = d1 <= d2 ? d1 : d2;
				rangoFin = d1 <= d2 ? d2 : d1;
				tieneFechaFiltro = true;
			}
		}

		const esRango = rangoInicio < rangoFin;
		const fechaTurnoHoy = rangoFin;
		const esFechaPersonalizada = Boolean(
			esRango || (tieneFechaFiltro && rangoFin !== fechaTurnoRealHoy)
		);
		const diasRango = listarDiasRangoISO(rangoInicio, rangoFin);
		const fechaParoDiaInicio = esFechaPersonalizada ? rangoInicio : fechaCalendarioHoy;
		const fechaParoDiaFin = esFechaPersonalizada ? rangoFin : fechaCalendarioHoy;
		const ayerTurno = restarDiasISO(fechaTurnoHoy, 1);
		const inicioMes = `${fechaTurnoHoy.slice(0, 7)}-01`;
		const inicioSiguienteMes = obtenerInicioSiguienteMesISO(fechaTurnoHoy);
		const periodoInicio = esRango ? rangoInicio : inicioMes;
		const periodoFinExclusivo = esRango ? sumarDiasISO(rangoFin, 1) : inicioSiguienteMes;
		const graficaInicio = esRango ? rangoInicio : restarDiasISO(fechaTurnoHoy, 6);
		const graficaFin = fechaTurnoHoy;
		const detalleInicio = esRango ? rangoInicio : restarDiasISO(fechaTurnoHoy, 7);
		const fechaDesdeProd =
			!esRango && ayerTurno < periodoInicio ? ayerTurno : periodoInicio;
		const parosQueryMin = restarDiasISO(
			fechaDesdeProd < fechaParoDiaInicio ? fechaDesdeProd : fechaParoDiaInicio,
			1
		);
		const emptyRes = Promise.resolve({ rows: [] });

		const [
			turnosRes,
			prodResumenRes,
			prodPorTipoRes,
			prodPorMaquinaRes,
			prodPorTurnoMaquinaRes,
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
			// 0. Catálogo de turnos configurados
			consultarTurnoYCalendario
				? pool
						.query(
							`
				SELECT id_turno, nombre, horario
				FROM public.turno
				ORDER BY id_turno ASC
				`
						)
						.catch(() => ({ rows: [] }))
				: emptyRes,
			// 1. Producción del día/rango consultado (fecha_turno) y periodo correspondiente (mes o rango)
			bloquesAutorizados.produccion
				? pool.query(
						`
				SELECT
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date) AS registros_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 5), 0) AS kilos_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 2), 0) AS metros_hoy,
					COUNT(DISTINCT p.id_produccion) AS registros_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros_mes
				FROM public.produccion p
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				WHERE p.fecha_turno >= $3::date AND p.fecha_turno < $4::date
				`,
						[rangoInicio, rangoFin, periodoInicio, periodoFinExclusivo]
					)
				: emptyRes,

			// 2. Producción por tipo de máquina (periodo correspondiente y día/rango consultado)
			bloquesAutorizados.produccion
				? pool.query(
						`
				SELECT
					tm.id_tipo_maquina,
					tm.nombre AS tipo_maquina,
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date) AS registros_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 5), 0) AS kilos_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 2), 0) AS metros_hoy,
					COUNT(DISTINCT p.id_produccion) AS registros_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros_mes
				FROM public.tipo_maquina tm
				LEFT JOIN public.maquinas m ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.produccion p
					ON p.id_maquina = m.id_maquina
					AND p.fecha_turno >= $3::date
					AND p.fecha_turno < $4::date
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				GROUP BY tm.id_tipo_maquina, tm.nombre
				ORDER BY kilos_mes DESC, metros_mes DESC, tm.nombre ASC
				`,
						[rangoInicio, rangoFin, periodoInicio, periodoFinExclusivo]
					)
				: emptyRes,

			// 2b. Producción por máquina individual (periodo correspondiente y día/rango consultado)
			bloquesAutorizados.produccion
				? pool.query(
						`
				SELECT
					m.id_maquina,
					m.nombre AS maquina,
					m.id_tipo_maquina,
					COALESCE(tm.nombre, 'Sin tipo') AS tipo_maquina,
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date) AS registros_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 5), 0) AS kilos_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 2), 0) AS metros_hoy,
					COUNT(DISTINCT p.id_produccion) AS registros_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros_mes
				FROM public.maquinas m
				LEFT JOIN public.tipo_maquina tm ON m.id_tipo_maquina = tm.id_tipo_maquina
				LEFT JOIN public.produccion p
					ON p.id_maquina = m.id_maquina
					AND p.fecha_turno >= $3::date
					AND p.fecha_turno < $4::date
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				GROUP BY m.id_maquina, m.nombre, m.id_tipo_maquina, tm.nombre
				ORDER BY tm.nombre ASC NULLS LAST, m.nombre ASC
				`,
						[rangoInicio, rangoFin, periodoInicio, periodoFinExclusivo]
					)
				: emptyRes,

			// 2c. Producción desglosada por turno y máquina (día/rango consultado, día previo y periodo)
			bloquesAutorizados.produccion
				? pool.query(
						`
				SELECT
					p.id_turno,
					p.id_maquina,
					m.id_tipo_maquina,
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date) AS registros_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 5), 0) AS kilos_hoy,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date AND pm.id_medida = 2), 0) AS metros_hoy,
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno = $3::date) AS registros_ayer,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $3::date AND pm.id_medida = 5), 0) AS kilos_ayer,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno = $3::date AND pm.id_medida = 2), 0) AS metros_ayer,
					COUNT(DISTINCT p.id_produccion) FILTER (WHERE p.fecha_turno >= $4::date AND p.fecha_turno < $6::date) AS registros_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $4::date AND p.fecha_turno < $6::date AND pm.id_medida = 5), 0) AS kilos_mes,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE p.fecha_turno >= $4::date AND p.fecha_turno < $6::date AND pm.id_medida = 2), 0) AS metros_mes
				FROM public.produccion p
				LEFT JOIN public.maquinas m ON p.id_maquina = m.id_maquina
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				WHERE p.fecha_turno >= $5::date AND p.fecha_turno < $6::date
				GROUP BY p.id_turno, m.id_tipo_maquina, p.id_maquina
				`,
						[rangoInicio, rangoFin, ayerTurno, periodoInicio, fechaDesdeProd, periodoFinExclusivo]
					)
				: emptyRes,

			// 3. Tendencia de producción (últimos 7 días operativos o todos los días del rango)
			bloquesAutorizados.produccion
				? pool.query(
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
						[graficaInicio, graficaFin]
					)
				: emptyRes,

			// 3b. Detalle diario por turno, máquina y tipo de máquina
			bloquesAutorizados.produccion
				? pool.query(
						`
				SELECT
					TO_CHAR(p.fecha_turno, 'YYYY-MM-DD') AS fecha,
					p.id_turno,
					p.id_maquina,
					m.id_tipo_maquina,
					COUNT(DISTINCT p.id_produccion) AS registros,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 5), 0) AS kilos,
					COALESCE(SUM(pm.cantidad) FILTER (WHERE pm.id_medida = 2), 0) AS metros
				FROM public.produccion p
				LEFT JOIN public.maquinas m ON p.id_maquina = m.id_maquina
				LEFT JOIN public.produccion_medida pm ON pm.id_produccion = p.id_produccion
				WHERE p.fecha_turno >= $1::date AND p.fecha_turno <= $2::date
				GROUP BY p.id_turno, p.id_maquina, m.id_tipo_maquina, p.fecha_turno
				ORDER BY p.fecha_turno ASC, p.id_maquina ASC
				`,
						[detalleInicio, graficaFin]
					)
				: emptyRes,

			// 4. Paros de máquina del día/rango consultado, por turno (regla Colombia 06:15–18:14 / 18:15–06:14) y periodo
			bloquesAutorizados.paros
				? pool
						.query(
							`
				SELECT
					COUNT(*) FILTER (WHERE fecha_paro >= $1::date AND fecha_paro <= $2::date) AS paros_hoy,
					COUNT(*) FILTER (WHERE fecha_paro >= $3::date AND fecha_paro < $8::date) AS paros_mes,
					COUNT(*) FILTER (
						WHERE ((fecha_paro + hora_paro) - INTERVAL '6 hours 15 minutes')::date >= $5::date
						  AND ((fecha_paro + hora_paro) - INTERVAL '6 hours 15 minutes')::date <= $6::date
						  AND hora_paro >= '06:15:00'::time AND hora_paro < '18:15:00'::time
					) AS paros_diurno_hoy,
					COUNT(*) FILTER (
						WHERE fecha_paro >= $3::date AND fecha_paro < $8::date
						  AND hora_paro >= '06:15:00'::time AND hora_paro < '18:15:00'::time
					) AS paros_diurno_mes,
					COUNT(*) FILTER (
						WHERE ((fecha_paro + hora_paro) - INTERVAL '6 hours 15 minutes')::date >= $5::date
						  AND ((fecha_paro + hora_paro) - INTERVAL '6 hours 15 minutes')::date <= $6::date
						  AND (hora_paro >= '18:15:00'::time OR hora_paro < '06:15:00'::time)
					) AS paros_nocturno_hoy,
					COUNT(*) FILTER (
						WHERE ((fecha_paro + hora_paro) - INTERVAL '6 hours 15 minutes')::date = $7::date
						  AND (hora_paro >= '18:15:00'::time OR hora_paro < '06:15:00'::time)
					) AS paros_nocturno_ayer,
					COUNT(*) FILTER (
						WHERE fecha_paro >= $3::date AND fecha_paro < $8::date
						  AND (hora_paro >= '18:15:00'::time OR hora_paro < '06:15:00'::time)
					) AS paros_nocturno_mes
				FROM public.tbl_paros
				WHERE fecha_paro >= $4::date AND fecha_paro <= ($8::date + INTERVAL '1 day')::date
				`,
							[
								fechaParoDiaInicio,
								fechaParoDiaFin,
								periodoInicio,
								parosQueryMin,
								rangoInicio,
								rangoFin,
								ayerTurno,
								periodoFinExclusivo,
							]
						)
						.catch(() => ({ rows: [{ paros_hoy: 0, paros_mes: 0 }] }))
				: emptyRes,

			// 5. Usuarios activos
			bloquesAutorizados.usuarios
				? pool.query(
						`
				SELECT COUNT(*) AS total_activos
				FROM public.usuarios u
				LEFT JOIN public.estado e ON u.id_estado = e.id_estado
				WHERE e.nombre ILIKE '%activo%' OR u.id_estado = 1
				`
					)
				: emptyRes,

			// 6. Alertas documentales de usuarios (reutiliza servicio oficial)
			bloquesAutorizados.usuarios
				? usuariosService.obtenerAlertasUsuarios().catch(() => [])
				: Promise.resolve([]),

			// 7. Tareas (pendientes, en proceso, terminadas y del usuario actual)
			bloquesAutorizados.tareas
				? pool.query(
						`
				SELECT
					COUNT(*) FILTER (WHERE id_estado = 21) AS pendientes,
					COUNT(*) FILTER (WHERE id_estado = 22) AS en_proceso,
					COUNT(*) FILTER (WHERE id_estado = 23) AS terminadas,
					COUNT(*) FILTER (WHERE id_estado IN (21, 22) AND id_usuarios = $1) AS mis_activas
				FROM public.tareas
				`,
						[idUsuarioActual || -1]
					)
				: emptyRes,

			// 8. Nóminas del periodo (mes o rango seleccionado)
			bloquesAutorizados.nomina
				? pool.query(
						`
				SELECT
					COUNT(*) AS cantidad_mes,
					COALESCE(SUM(total_pagar), 0) AS total_pagado_mes
				FROM public.nomina
				WHERE fecha_nomina >= $1::date AND fecha_nomina < $2::date
				`,
						[periodoInicio, periodoFinExclusivo]
					)
				: emptyRes,

			// 9. Ventas / salidas del periodo (mes o rango seleccionado)
			bloquesAutorizados.ventas
				? pool.query(
						`
				SELECT
					COUNT(*) AS cantidad_mes,
					COALESCE(SUM(total_factura), 0) AS total_mes
				FROM public.salidas
				WHERE fecha_creacion >= $1::date AND fecha_creacion < $2::date
				`,
						[periodoInicio, periodoFinExclusivo]
					)
				: emptyRes,

			// 10. Compras / facturas del periodo (mes o rango seleccionado)
			bloquesAutorizados.compras
				? pool.query(
						`
				SELECT
					COUNT(*) AS cantidad_mes,
					COALESCE(SUM(total_factura), 0) AS total_mes
				FROM public.facturas
				WHERE fecha_creacion >= $1::date AND fecha_creacion < $2::date
				`,
						[periodoInicio, periodoFinExclusivo]
					)
				: emptyRes,

			// 11. Saldo total en cajas activas
			bloquesAutorizados.cajas
				? pool.query(
						`
				SELECT
					COUNT(*) AS cantidad_activas,
					COALESCE(SUM(c.saldo_actual), 0) AS saldo_total
				FROM public.cajas c
				LEFT JOIN public.estado e ON c.id_estado = e.id_estado
				WHERE e.nombre ILIKE '%activo%' OR c.id_estado = 1
				`
					)
				: emptyRes,

			// 12. Productos activos y alertas de stock bajo
			bloquesAutorizados.inventario
				? pool.query(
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
					)
				: emptyRes,
		]);

		// Construir serie completa de los días de la gráfica (7 días o rango seleccionado, sin huecos)
		const mapa7Dias = new Map();
		for (const row of prodUltimos7DiasRes.rows || []) {
			mapa7Dias.set(row.fecha, {
				fecha: row.fecha,
				registros: Number(row.registros) || 0,
				kilos: Math.round((Number.parseFloat(row.kilos) || 0) * 100) / 100,
				metros: Math.round((Number.parseFloat(row.metros) || 0) * 100) / 100,
			});
		}

		const fechasSerieGlobal = esRango
			? diasRango
			: listarDiasRangoISO(graficaInicio, graficaFin);
		const ultimos7Dias = fechasSerieGlobal.map(
			(f) =>
				mapa7Dias.get(f) || {
					fecha: f,
					registros: 0,
					kilos: 0,
					metros: 0,
				}
		);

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

		const redondear2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

		const tiposCatalogo = (prodPorTipoRes.rows || [])
			.filter((r) => r && r.id_tipo_maquina != null)
			.map((r) => ({
				id_tipo_maquina: r.id_tipo_maquina,
				tipo_maquina: r.tipo_maquina,
				registros_hoy: Number(r.registros_hoy) || 0,
				kilos_hoy: redondear2(Number.parseFloat(r.kilos_hoy)),
				metros_hoy: redondear2(Number.parseFloat(r.metros_hoy)),
				registros_mes: Number(r.registros_mes) || 0,
				kilos_mes: redondear2(Number.parseFloat(r.kilos_mes)),
				metros_mes: redondear2(Number.parseFloat(r.metros_mes)),
			}));

		const maquinasCatalogo = (prodPorMaquinaRes.rows || [])
			.filter((r) => r && r.id_maquina != null)
			.map((r) => ({
				id_maquina: r.id_maquina,
				maquina: r.maquina || `Máquina #${r.id_maquina}`,
				id_tipo_maquina: r.id_tipo_maquina ?? null,
				tipo_maquina: r.tipo_maquina || "Sin tipo",
				registros_hoy: Number(r.registros_hoy) || 0,
				kilos_hoy: redondear2(Number.parseFloat(r.kilos_hoy)),
				metros_hoy: redondear2(Number.parseFloat(r.metros_hoy)),
				registros_mes: Number(r.registros_mes) || 0,
				kilos_mes: redondear2(Number.parseFloat(r.kilos_mes)),
				metros_mes: redondear2(Number.parseFloat(r.metros_mes)),
			}));

		const todosDetallesDias = (prodUltimos7DiasDetalleRes.rows || [])
			.filter((r) => r && r.fecha)
			.map((r) => ({
				fecha: r.fecha,
				id_turno: r.id_turno ?? null,
				id_maquina: r.id_maquina ?? null,
				id_tipo_maquina: r.id_tipo_maquina ?? null,
				registros: Number(r.registros) || 0,
				kilos: redondear2(Number.parseFloat(r.kilos)),
				metros: redondear2(Number.parseFloat(r.metros)),
			}));

		// Catálogo de turnos disponibles (con fallback al turnoActual si la tabla viene vacía en mocks)
		let listaTurnosRaw = (turnosRes.rows || []).filter((t) => t && t.id_turno != null);
		if (listaTurnosRaw.length === 0 && turnoActual?.id_turno != null) {
			listaTurnosRaw = [
				{
					id_turno: turnoActual.id_turno,
					nombre: turnoActual.nombre,
					horario: turnoActual.horario || null,
				},
			];
		}

		const esTurnoActualDiurno = String(turnoActual?.nombre || "")
			.toLowerCase()
			.includes("diurno");

		const filasTurnoMaquina = (prodPorTurnoMaquinaRes.rows || []).filter(
			(r) => r && r.id_turno != null
		);

		const turnosDisponibles = [];
		const vistasPorTurno = {};

		for (const t of listaTurnosRaw) {
			const idTurnoNum = Number(t.id_turno);
			const esActual =
				!esFechaPersonalizada &&
				turnoActual?.id_turno != null &&
				Number(turnoActual.id_turno) === idTurnoNum;
			const nombreLower = String(t.nombre || "").toLowerCase();
			const esNocturno = nombreLower.includes("nocturno");
			const esDiurno = nombreLower.includes("diurno");

			// Solo cuando estamos viendo HOY en vivo durante el turno Diurno (06:15–18:14) y consultan Nocturno,
			// usamos la última jornada nocturna cerrada (ayerTurno). Si el usuario eligió una fecha en el calendario,
			// se usa exactamente la fecha elegida para todos los turnos de ese día.
			const usarJornadaAyer =
				!esFechaPersonalizada && !esActual && esTurnoActualDiurno && esNocturno;
			const fechaJornadaTurno = usarJornadaAyer ? ayerTurno : fechaTurnoHoy;

			turnosDisponibles.push({
				id_turno: idTurnoNum,
				nombre: t.nombre || `Turno #${idTurnoNum}`,
				horario: t.horario || null,
				es_actual: esActual,
				fecha_jornada: fechaJornadaTurno,
			});

			const filasDeEsteTurno = filasTurnoMaquina.filter(
				(r) => Number(r.id_turno) === idTurnoNum
			);

			let regHoyTurno = 0;
			let kgHoyTurno = 0;
			let mHoyTurno = 0;
			let regMesTurno = 0;
			let kgMesTurno = 0;
			let mMesTurno = 0;

			const acumPorTipo = new Map();
			const acumPorMaquina = new Map();

			for (const fila of filasDeEsteTurno) {
				const rJor = Number(usarJornadaAyer ? fila.registros_ayer : fila.registros_hoy) || 0;
				const kJor = Number.parseFloat(usarJornadaAyer ? fila.kilos_ayer : fila.kilos_hoy) || 0;
				const mJor = Number.parseFloat(usarJornadaAyer ? fila.metros_ayer : fila.metros_hoy) || 0;
				const rMes = Number(fila.registros_mes) || 0;
				const kMes = Number.parseFloat(fila.kilos_mes) || 0;
				const mMes = Number.parseFloat(fila.metros_mes) || 0;

				regHoyTurno += rJor;
				kgHoyTurno += kJor;
				mHoyTurno += mJor;
				regMesTurno += rMes;
				kgMesTurno += kMes;
				mMesTurno += mMes;

				if (fila.id_tipo_maquina != null) {
					const keyTipo = Number(fila.id_tipo_maquina);
					const prevT = acumPorTipo.get(keyTipo) || {
						registros_hoy: 0,
						kilos_hoy: 0,
						metros_hoy: 0,
						registros_mes: 0,
						kilos_mes: 0,
						metros_mes: 0,
					};
					prevT.registros_hoy += rJor;
					prevT.kilos_hoy += kJor;
					prevT.metros_hoy += mJor;
					prevT.registros_mes += rMes;
					prevT.kilos_mes += kMes;
					prevT.metros_mes += mMes;
					acumPorTipo.set(keyTipo, prevT);
				}

				if (fila.id_maquina != null) {
					const keyMaq = Number(fila.id_maquina);
					const prevM = acumPorMaquina.get(keyMaq) || {
						registros_hoy: 0,
						kilos_hoy: 0,
						metros_hoy: 0,
						registros_mes: 0,
						kilos_mes: 0,
						metros_mes: 0,
					};
					prevM.registros_hoy += rJor;
					prevM.kilos_hoy += kJor;
					prevM.metros_hoy += mJor;
					prevM.registros_mes += rMes;
					prevM.kilos_mes += kMes;
					prevM.metros_mes += mMes;
					acumPorMaquina.set(keyMaq, prevM);
				}
			}

			const porTipoTurno = tiposCatalogo
				.map((tm) => {
					const ac = acumPorTipo.get(Number(tm.id_tipo_maquina));
					return {
						id_tipo_maquina: tm.id_tipo_maquina,
						tipo_maquina: tm.tipo_maquina,
						registros_hoy: ac ? ac.registros_hoy : 0,
						kilos_hoy: ac ? redondear2(ac.kilos_hoy) : 0,
						metros_hoy: ac ? redondear2(ac.metros_hoy) : 0,
						registros_mes: ac ? ac.registros_mes : 0,
						kilos_mes: ac ? redondear2(ac.kilos_mes) : 0,
						metros_mes: ac ? redondear2(ac.metros_mes) : 0,
					};
				})
				.sort(
					(a, b) =>
						b.kilos_mes - a.kilos_mes ||
						b.metros_mes - a.metros_mes ||
						String(a.tipo_maquina || "").localeCompare(String(b.tipo_maquina || ""))
				);

			const porMaquinaTurno = maquinasCatalogo.map((mq) => {
				const ac = acumPorMaquina.get(Number(mq.id_maquina));
				return {
					id_maquina: mq.id_maquina,
					maquina: mq.maquina,
					id_tipo_maquina: mq.id_tipo_maquina,
					tipo_maquina: mq.tipo_maquina,
					registros_hoy: ac ? ac.registros_hoy : 0,
					kilos_hoy: ac ? redondear2(ac.kilos_hoy) : 0,
					metros_hoy: ac ? redondear2(ac.metros_hoy) : 0,
					registros_mes: ac ? ac.registros_mes : 0,
					kilos_mes: ac ? redondear2(ac.kilos_mes) : 0,
					metros_mes: ac ? redondear2(ac.metros_mes) : 0,
				};
			});

			const inicio7Turno = esRango ? rangoInicio : restarDiasISO(fechaJornadaTurno, 6);
			const fin7Turno = esRango ? rangoFin : fechaJornadaTurno;
			const detalles7Turno = todosDetallesDias.filter(
				(d) =>
					Number(d.id_turno) === idTurnoNum &&
					d.fecha >= inicio7Turno &&
					d.fecha <= fin7Turno
			);

			const mapa7Turno = new Map();
			for (const det of detalles7Turno) {
				const prevD = mapa7Turno.get(det.fecha) || {
					fecha: det.fecha,
					registros: 0,
					kilos: 0,
					metros: 0,
				};
				prevD.registros += det.registros;
				prevD.kilos = redondear2(prevD.kilos + det.kilos);
				prevD.metros = redondear2(prevD.metros + det.metros);
				mapa7Turno.set(det.fecha, prevD);
			}

			const fechasSerieTurno = esRango
				? diasRango
				: listarDiasRangoISO(inicio7Turno, fin7Turno);
			const ultimos7Turno = fechasSerieTurno.map(
				(f) =>
					mapa7Turno.get(f) || {
						fecha: f,
						registros: 0,
						kilos: 0,
						metros: 0,
					}
			);

			let parosHoyTurno = Number(parosRow.paros_hoy) || 0;
			let parosMesTurno = Number(parosRow.paros_mes) || 0;
			if (esDiurno && parosRow.paros_diurno_hoy !== undefined) {
				parosHoyTurno = Number(parosRow.paros_diurno_hoy) || 0;
				parosMesTurno = Number(parosRow.paros_diurno_mes) || 0;
			} else if (esNocturno && parosRow.paros_nocturno_hoy !== undefined) {
				parosHoyTurno =
					Number(
						usarJornadaAyer
							? parosRow.paros_nocturno_ayer
							: parosRow.paros_nocturno_hoy
					) || 0;
				parosMesTurno = Number(parosRow.paros_nocturno_mes) || 0;
			}

			vistasPorTurno[String(idTurnoNum)] = {
				id_turno: idTurnoNum,
				nombre_turno: t.nombre || `Turno #${idTurnoNum}`,
				es_actual: esActual,
				fecha_jornada: fechaJornadaTurno,
				registros_hoy: regHoyTurno,
				kilos_hoy: redondear2(kgHoyTurno),
				metros_hoy: redondear2(mHoyTurno),
				registros_mes: regMesTurno,
				kilos_mes: redondear2(kgMesTurno),
				metros_mes: redondear2(mMesTurno),
				paros_hoy: parosHoyTurno,
				paros_mes: parosMesTurno,
				por_tipo_maquina: porTipoTurno,
				por_maquina: porMaquinaTurno,
				ultimos_7_dias: ultimos7Turno,
				ultimos_7_dias_detalle: detalles7Turno,
			};
		}

		logger.info(
			{ fechaTurnoHoy, inicioMes, alertas: alertasLista.length, turnos: turnosDisponibles.length },
			"KPIs de dashboard generados exitosamente"
		);

		return {
			fecha_hoy: fechaCalendarioHoy,
			fecha_turno_hoy: fechaTurnoRealHoy,
			fecha_consultada: fechaTurnoHoy,
			fecha_desde: rangoInicio,
			fecha_hasta: rangoFin,
			es_rango: esRango,
			dias_rango: diasRango.length,
			es_fecha_personalizada: esFechaPersonalizada,
			inicio_mes: inicioMes,
			bloques_autorizados: bloquesAutorizados,
			turno_actual: turnoActual
				? {
						id_turno: turnoActual.id_turno,
						nombre: turnoActual.nombre,
						horario: turnoActual.horario,
						fecha_turno: turnoActual.fecha_turno || fechaTurnoHoy,
					}
				: null,
			turnos_disponibles: turnosDisponibles,
			produccion:
				bloquesAutorizados.produccion || bloquesAutorizados.paros
					? {
							registros_hoy: bloquesAutorizados.produccion
								? Number(prodRow.registros_hoy) || 0
								: 0,
							kilos_hoy: bloquesAutorizados.produccion
								? redondear2(Number.parseFloat(prodRow.kilos_hoy))
								: 0,
							metros_hoy: bloquesAutorizados.produccion
								? redondear2(Number.parseFloat(prodRow.metros_hoy))
								: 0,
							registros_mes: bloquesAutorizados.produccion
								? Number(prodRow.registros_mes) || 0
								: 0,
							kilos_mes: bloquesAutorizados.produccion
								? redondear2(Number.parseFloat(prodRow.kilos_mes))
								: 0,
							metros_mes: bloquesAutorizados.produccion
								? redondear2(Number.parseFloat(prodRow.metros_mes))
								: 0,
							paros_hoy: bloquesAutorizados.paros
								? Number(parosRow.paros_hoy) || 0
								: 0,
							paros_mes: bloquesAutorizados.paros
								? Number(parosRow.paros_mes) || 0
								: 0,
							por_tipo_maquina: bloquesAutorizados.produccion ? tiposCatalogo : [],
							por_maquina: bloquesAutorizados.produccion ? maquinasCatalogo : [],
							ultimos_7_dias: bloquesAutorizados.produccion ? ultimos7Dias : [],
							ultimos_7_dias_detalle: bloquesAutorizados.produccion
								? todosDetallesDias.filter(
										(d) => d.fecha >= graficaInicio && d.fecha <= graficaFin
									)
								: [],
							por_turno: vistasPorTurno,
						}
					: null,
			usuarios: bloquesAutorizados.usuarios
				? {
						total_activos: Number(usuariosRow.total_activos) || 0,
						con_alertas: alertasLista.length,
						alertas_alta: alertasAlta,
						alertas_media: alertasMedia,
						alertas: alertasLista,
					}
				: null,
			tareas: bloquesAutorizados.tareas
				? {
						pendientes: Number(tareasRow.pendientes) || 0,
						en_proceso: Number(tareasRow.en_proceso) || 0,
						terminadas: Number(tareasRow.terminadas) || 0,
						activas_total:
							(Number(tareasRow.pendientes) || 0) +
							(Number(tareasRow.en_proceso) || 0),
						mis_activas: Number(tareasRow.mis_activas) || 0,
					}
				: null,
			nomina: bloquesAutorizados.nomina
				? {
						cantidad_mes: Number(nominaRow.cantidad_mes) || 0,
						total_pagado_mes:
							Math.round((Number.parseFloat(nominaRow.total_pagado_mes) || 0) * 100) / 100,
					}
				: null,
			comercial:
				bloquesAutorizados.ventas || bloquesAutorizados.compras
					? {
							ventas_cantidad_mes: bloquesAutorizados.ventas
								? Number(ventasRow.cantidad_mes) || 0
								: null,
							ventas_total_mes: bloquesAutorizados.ventas
								? Math.round((Number.parseFloat(ventasRow.total_mes) || 0) * 100) / 100
								: null,
							compras_cantidad_mes: bloquesAutorizados.compras
								? Number(comprasRow.cantidad_mes) || 0
								: null,
							compras_total_mes: bloquesAutorizados.compras
								? Math.round((Number.parseFloat(comprasRow.total_mes) || 0) * 100) / 100
								: null,
						}
					: null,
			cajas: bloquesAutorizados.cajas
				? {
						cantidad_activas: Number(cajasRow.cantidad_activas) || 0,
						saldo_total:
							Math.round((Number.parseFloat(cajasRow.saldo_total) || 0) * 100) / 100,
					}
				: null,
			inventario: bloquesAutorizados.inventario
				? {
						productos_activos: Number(stockRow.total_activos) || 0,
						stock_bajo: Number(stockRow.stock_bajo) || 0,
					}
				: null,
		};
	}
}

module.exports = new DashboardService();
