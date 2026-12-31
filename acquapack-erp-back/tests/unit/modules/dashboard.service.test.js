const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { installPrismaMock } = require("../../helpers/prisma.mock");
installPrismaMock();

const dashboardService = require("../../../src/modules/dashboard/dashboard.service");
const { obtenerKpis: obtenerKpisController } = require("../../../src/modules/dashboard/dashboard.controller");
const produccionService = require("../../../src/modules/produccion/produccion.service");
const usuariosService = require("../../../src/modules/usuarios/usuarios.service");
const { mockPoolQuery } = require("../../helpers/db.mock");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("DashboardService - obtenerKpis", () => {
	it("consolida KPIs de producción, alertas de usuarios, tareas, nómina, comercial, cajas y stock", async (t) => {
		// Arrange
		t.mock.method(produccionService, "determinarTurnoPorHora", async () => ({
			id_turno: 1,
			nombre: "Diurno",
			horario: "06:00 - 18:00",
			fecha_turno: "2026-12-29",
		}));
		t.mock.method(usuariosService, "obtenerAlertasUsuarios", async () => [
			{
				id_usuarios: 10,
				nombre_completo: "Ana Pérez",
				total_pendientes: 2,
				pendientes: [
					{ tipo: "doc1", mensaje: "Falta examen", prioridad: "alta" },
					{ tipo: "doc2", mensaje: "Próximo a vencer", prioridad: "media" },
				],
			},
			{
				id_usuarios: 11,
				nombre_completo: "Carlos Ruiz",
				total_pendientes: 1,
				pendientes: [{ tipo: "doc3", mensaje: "Planilla", prioridad: "media" }],
			},
		]);

		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.turno")) {
				return {
					rows: [
						{ id_turno: 1, nombre: "Diurno", horario: "06:15 - 18:14" },
						{ id_turno: 2, nombre: "Nocturno", horario: "18:15 - 06:14" },
					],
				};
			}
			if (sql.includes("FROM public.tipo_maquina tm")) {
				return {
					rows: [
						{
							id_tipo_maquina: 1,
							tipo_maquina: "Extrusora",
							registros_hoy: "4",
							kilos_hoy: "320.5",
							metros_hoy: "1500",
							registros_mes: "40",
							kilos_mes: "3800.25",
							metros_mes: "18200",
						},
					],
				};
			}
			if (sql.includes("FROM public.maquinas m")) {
				return {
					rows: [
						{
							id_maquina: 3,
							maquina: "Extrusora 1",
							id_tipo_maquina: 1,
							tipo_maquina: "Extrusora",
							registros_hoy: "4",
							kilos_hoy: "320.5",
							metros_hoy: "1500",
							registros_mes: "40",
							kilos_mes: "3800.25",
							metros_mes: "18200",
						},
					],
				};
			}
			if (sql.includes("GROUP BY p.id_turno, m.id_tipo_maquina, p.id_maquina")) {
				return {
					rows: [
						{
							id_turno: 1,
							id_maquina: 3,
							id_tipo_maquina: 1,
							registros_hoy: "4",
							kilos_hoy: "320.5",
							metros_hoy: "1500",
							registros_ayer: "3",
							kilos_ayer: "250",
							metros_ayer: "500",
							registros_mes: "22",
							kilos_mes: "2100.25",
							metros_mes: "10200",
						},
						{
							id_turno: 2,
							id_maquina: 3,
							id_tipo_maquina: 1,
							registros_hoy: "0",
							kilos_hoy: "0",
							metros_hoy: "0",
							registros_ayer: "2",
							kilos_ayer: "150",
							metros_ayer: "400",
							registros_mes: "18",
							kilos_mes: "1700",
							metros_mes: "8000",
						},
					],
				};
			}
			if (sql.includes("GROUP BY p.id_turno, p.id_maquina, m.id_tipo_maquina, p.fecha_turno")) {
				return {
					rows: [
						{
							fecha: "2026-12-28",
							id_turno: 2,
							id_maquina: 3,
							id_tipo_maquina: 1,
							registros: "2",
							kilos: "150",
							metros: "400",
						},
						{
							fecha: "2026-12-29",
							id_turno: 1,
							id_maquina: 3,
							id_tipo_maquina: 1,
							registros: "4",
							kilos: "320.5",
							metros: "1500",
						},
					],
				};
			}
			if (sql.includes("GROUP BY p.fecha_turno")) {
				return {
					rows: [
						{ fecha: "2026-12-28", registros: "5", kilos: "400", metros: "900" },
						{ fecha: "2026-12-29", registros: "4", kilos: "320.5", metros: "1500" },
					],
				};
			}
			if (sql.includes("FROM public.produccion p")) {
				return {
					rows: [
						{
							registros_hoy: "4",
							kilos_hoy: "320.5",
							metros_hoy: "1500",
							registros_mes: "40",
							kilos_mes: "3800.25",
							metros_mes: "18200",
						},
					],
				};
			}
			if (sql.includes("FROM public.tbl_paros")) {
				return {
					rows: [
						{
							paros_hoy: "1",
							paros_mes: "7",
							paros_diurno_hoy: "1",
							paros_diurno_mes: "4",
							paros_nocturno_hoy: "0",
							paros_nocturno_ayer: "2",
							paros_nocturno_mes: "3",
						},
					],
				};
			}
			if (sql.includes("FROM public.usuarios u")) {
				return { rows: [{ total_activos: "24" }] };
			}
			if (sql.includes("FROM public.tareas")) {
				return {
					rows: [{ pendientes: "5", en_proceso: "3", terminadas: "12", mis_activas: "2" }],
				};
			}
			if (sql.includes("FROM public.nomina")) {
				return { rows: [{ cantidad_mes: "18", total_pagado_mes: "21500000" }] };
			}
			if (sql.includes("FROM public.salidas")) {
				return { rows: [{ cantidad_mes: "14", total_mes: "45800000" }] };
			}
			if (sql.includes("FROM public.facturas")) {
				return { rows: [{ cantidad_mes: "9", total_mes: "19200000" }] };
			}
			if (sql.includes("FROM public.cajas c")) {
				return { rows: [{ cantidad_activas: "3", saldo_total: "8400000" }] };
			}
			if (sql.includes("FROM public.producto p")) {
				return { rows: [{ total_activos: "120", stock_bajo: "6" }] };
			}
			return { rows: [] };
		});

		// Act
		const kpis = await dashboardService.obtenerKpis(7);

		// Assert
		assert.equal(kpis.fecha_turno_hoy, "2026-12-29");
		assert.equal(kpis.inicio_mes, "2026-12-01");
		assert.equal(kpis.turno_actual.nombre, "Diurno");

		assert.equal(kpis.produccion.kilos_hoy, 320.5);
		assert.equal(kpis.produccion.metros_hoy, 1500);
		assert.equal(kpis.produccion.kilos_mes, 3800.25);
		assert.equal(kpis.produccion.paros_hoy, 1);
		assert.equal(kpis.produccion.paros_mes, 7);
		assert.equal(kpis.produccion.por_tipo_maquina.length, 1);
		assert.equal(kpis.produccion.por_maquina.length, 1);
		assert.equal(kpis.produccion.por_maquina[0].maquina, "Extrusora 1");
		assert.equal(kpis.produccion.por_maquina[0].kilos_hoy, 320.5);
		assert.equal(kpis.produccion.por_maquina[0].metros_hoy, 1500);
		assert.equal(kpis.produccion.ultimos_7_dias.length, 7);
		assert.equal(kpis.produccion.ultimos_7_dias_detalle.length, 2);
		assert.equal(kpis.produccion.ultimos_7_dias_detalle[1].id_maquina, 3);
		assert.equal(kpis.produccion.ultimos_7_dias_detalle[1].metros, 1500);

		// Desglose por turno (Diurno actual en 2026-12-29; Nocturno consulta última jornada cerrada 2026-12-28)
		assert.equal(kpis.turnos_disponibles.length, 2);
		assert.equal(kpis.turnos_disponibles[0].es_actual, true);
		assert.equal(kpis.turnos_disponibles[0].fecha_jornada, "2026-12-29");
		assert.equal(kpis.turnos_disponibles[1].es_actual, false);
		assert.equal(kpis.turnos_disponibles[1].fecha_jornada, "2026-12-28");

		assert.equal(kpis.produccion.por_turno["1"].kilos_hoy, 320.5);
		assert.equal(kpis.produccion.por_turno["1"].kilos_mes, 2100.25);
		assert.equal(kpis.produccion.por_turno["1"].paros_hoy, 1);
		assert.equal(kpis.produccion.por_turno["2"].fecha_jornada, "2026-12-28");
		assert.equal(kpis.produccion.por_turno["2"].kilos_hoy, 150);
		assert.equal(kpis.produccion.por_turno["2"].metros_hoy, 400);
		assert.equal(kpis.produccion.por_turno["2"].paros_hoy, 2);
		assert.equal(kpis.produccion.por_turno["2"].ultimos_7_dias[6].fecha, "2026-12-28");
		assert.equal(kpis.produccion.por_turno["2"].ultimos_7_dias[6].kilos, 150);
		assert.equal(kpis.produccion.ultimos_7_dias[6].fecha, "2026-12-29");
		assert.equal(kpis.produccion.ultimos_7_dias[6].kilos, 320.5);
		assert.equal(kpis.produccion.ultimos_7_dias[0].kilos, 0); // día sin datos rellenado con 0

		assert.equal(kpis.usuarios.total_activos, 24);
		assert.equal(kpis.usuarios.con_alertas, 2);
		assert.equal(kpis.usuarios.alertas_alta, 1);
		assert.equal(kpis.usuarios.alertas_media, 1);

		assert.equal(kpis.tareas.activas_total, 8);
		assert.equal(kpis.tareas.mis_activas, 2);

		assert.equal(kpis.nomina.cantidad_mes, 18);
		assert.equal(kpis.nomina.total_pagado_mes, 21500000);
		assert.equal(kpis.comercial.ventas_total_mes, 45800000);
		assert.equal(kpis.comercial.compras_total_mes, 19200000);
		assert.equal(kpis.cajas.saldo_total, 8400000);
		assert.equal(kpis.inventario.stock_bajo, 6);
	});

	it("tolera fallos en tbl_paros o alertas de usuarios sin tumbar el panel de KPIs", async (t) => {
		// Arrange
		t.mock.method(produccionService, "determinarTurnoPorHora", async () => null);
		t.mock.method(usuariosService, "obtenerAlertasUsuarios", async () => {
			throw new Error("fallo simulado alertas");
		});
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.tbl_paros")) {
				throw new Error("relation tbl_paros does not exist");
			}
			return { rows: [{}] };
		});

		// Act
		const kpis = await dashboardService.obtenerKpis(null);

		// Assert
		assert.equal(kpis.turno_actual, null);
		assert.equal(kpis.produccion.paros_hoy, 0);
		assert.equal(kpis.produccion.paros_mes, 0);
		assert.equal(kpis.produccion.ultimos_7_dias.length, 7);
		assert.equal(kpis.usuarios.con_alertas, 0);
		assert.deepEqual(kpis.usuarios.alertas, []);
	});

	it("permite consultar una fecha histórica del calendario manteniendo ambos turnos en esa fecha", async (t) => {
		// Arrange
		t.mock.method(produccionService, "determinarTurnoPorHora", async () => ({
			id_turno: 1,
			nombre: "Diurno",
			horario: "06:15 - 18:14",
			fecha_turno: "2026-12-29",
		}));
		t.mock.method(usuariosService, "obtenerAlertasUsuarios", async () => []);

		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.turno")) {
				return {
					rows: [
						{ id_turno: 1, nombre: "Diurno", horario: "06:15 - 18:14" },
						{ id_turno: 2, nombre: "Nocturno", horario: "18:15 - 06:14" },
					],
				};
			}
			if (sql.includes("GROUP BY p.id_turno, m.id_tipo_maquina, p.id_maquina")) {
				return {
					rows: [
						{
							id_turno: 1,
							id_maquina: 3,
							id_tipo_maquina: 1,
							registros_hoy: "5",
							kilos_hoy: "410",
							metros_hoy: "1200",
							registros_ayer: "0",
							kilos_ayer: "0",
							metros_ayer: "0",
							registros_mes: "30",
							kilos_mes: "2800",
							metros_mes: "9000",
						},
						{
							id_turno: 2,
							id_maquina: 3,
							id_tipo_maquina: 1,
							registros_hoy: "6",
							kilos_hoy: "520",
							metros_hoy: "1600",
							registros_ayer: "1",
							kilos_ayer: "90",
							metros_ayer: "100",
							registros_mes: "28",
							kilos_mes: "2600",
							metros_mes: "8500",
						},
					],
				};
			}
			return { rows: [{}] };
		});

		// Act
		const kpis = await dashboardService.obtenerKpis(7, "2026-12-20");

		// Assert
		assert.equal(kpis.fecha_turno_hoy, "2026-12-29");
		assert.equal(kpis.fecha_consultada, "2026-12-20");
		assert.equal(kpis.es_fecha_personalizada, true);
		assert.equal(kpis.turnos_disponibles[0].es_actual, false);
		assert.equal(kpis.turnos_disponibles[0].fecha_jornada, "2026-12-20");
		assert.equal(kpis.turnos_disponibles[1].es_actual, false);
		assert.equal(kpis.turnos_disponibles[1].fecha_jornada, "2026-12-20");
		assert.equal(kpis.produccion.por_turno["1"].kilos_hoy, 410);
		assert.equal(kpis.produccion.por_turno["2"].kilos_hoy, 520);
		assert.equal(kpis.produccion.ultimos_7_dias[6].fecha, "2026-12-20");
	});

	it("omite consultas SQL y devuelve null en bloques no autorizados cuando recibe permisosSet restringido", async (t) => {
		// Arrange
		let consultoNomina = false;
		let consultoVentas = false;
		let consultoAlertas = false;

		t.mock.method(produccionService, "determinarTurnoPorHora", async () => {
			throw new Error("No debería consultar turno si no tiene producción ni paros");
		});
		t.mock.method(usuariosService, "obtenerAlertasUsuarios", async () => {
			consultoAlertas = true;
			return [];
		});

		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.nomina")) consultoNomina = true;
			if (sql.includes("FROM public.salidas")) consultoVentas = true;
			if (sql.includes("FROM public.cajas c")) {
				return { rows: [{ cantidad_activas: "2", saldo_total: "3500000" }] };
			}
			return { rows: [] };
		});

		const permisosTesoreria = new Set(["inicio", "cajas", "cajas.ver"]);

		// Act
		const kpis = await dashboardService.obtenerKpis(12, null, permisosTesoreria);

		// Assert
		assert.equal(consultoNomina, false);
		assert.equal(consultoVentas, false);
		assert.equal(consultoAlertas, false);
		assert.equal(kpis.produccion, null);
		assert.equal(kpis.usuarios, null);
		assert.equal(kpis.nomina, null);
		assert.equal(kpis.comercial, null);
		assert.equal(kpis.tareas, null);
		assert.equal(kpis.inventario, null);
		assert.deepEqual(kpis.cajas, {
			cantidad_activas: 2,
			saldo_total: 3500000,
		});
		assert.equal(kpis.bloques_autorizados.cajas, true);
		assert.equal(kpis.bloques_autorizados.nomina, false);
	});

	it("soporta rango de fechas (fechaDesde..fechaHasta) en producción, paros, ventas, compras, nómina y gráfica", async (t) => {
		// Arrange
		t.mock.method(produccionService, "determinarTurnoPorHora", async () => ({
			id_turno: 1,
			nombre: "Diurno",
			horario: "06:15 - 18:14",
			fecha_turno: "2026-12-31",
		}));
		t.mock.method(usuariosService, "obtenerAlertasUsuarios", async () => []);

		const paramsPorTabla = {};
		mockPoolQuery(t, async (sql, params) => {
			if (sql.includes("FROM public.turno")) {
				return {
					rows: [
						{ id_turno: 1, nombre: "Diurno", horario: "06:15 - 18:14" },
						{ id_turno: 2, nombre: "Nocturno", horario: "18:15 - 06:14" },
					],
				};
			}
			if (sql.includes("FROM public.nomina")) {
				paramsPorTabla.nomina = params;
				return { rows: [{ cantidad_mes: "4", total_pagado_mes: "5000000" }] };
			}
			if (sql.includes("FROM public.salidas")) {
				paramsPorTabla.ventas = params;
				return { rows: [{ cantidad_mes: "6", total_mes: "12000000" }] };
			}
			if (sql.includes("FROM public.facturas")) {
				paramsPorTabla.compras = params;
				return { rows: [{ cantidad_mes: "3", total_mes: "7000000" }] };
			}
			if (sql.includes("GROUP BY p.fecha_turno")) {
				paramsPorTabla.grafica = params;
				return {
					rows: [
						{ fecha: "2026-12-10", registros: "3", kilos: "200", metros: "0" },
						{ fecha: "2026-12-12", registros: "5", kilos: "350", metros: "800" },
					],
				};
			}
			if (sql.includes("GROUP BY p.id_turno, p.id_maquina, m.id_tipo_maquina, p.fecha_turno")) {
				return {
					rows: [
						{
							fecha: "2026-12-10",
							id_turno: 1,
							id_maquina: 3,
							id_tipo_maquina: 1,
							registros: "3",
							kilos: "200",
							metros: "0",
						},
					],
				};
			}
			if (sql.includes("FROM public.produccion p")) {
				paramsPorTabla.produccion = params;
				return {
					rows: [
						{
							registros_hoy: "8",
							kilos_hoy: "550",
							metros_hoy: "800",
							registros_mes: "8",
							kilos_mes: "550",
							metros_mes: "800",
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const kpis = await dashboardService.obtenerKpis(1, {
			fechaDesde: "2026-12-10",
			fechaHasta: "2026-12-12",
		});

		// Assert
		assert.equal(kpis.es_rango, true);
		assert.equal(kpis.es_fecha_personalizada, true);
		assert.equal(kpis.fecha_desde, "2026-12-10");
		assert.equal(kpis.fecha_hasta, "2026-12-12");
		assert.equal(kpis.dias_rango, 3);
		assert.deepEqual(paramsPorTabla.ventas, ["2026-12-10", "2026-12-13"]);
		assert.deepEqual(paramsPorTabla.compras, ["2026-12-10", "2026-12-13"]);
		assert.deepEqual(paramsPorTabla.nomina, ["2026-12-10", "2026-12-13"]);
		assert.deepEqual(paramsPorTabla.grafica, ["2026-12-10", "2026-12-12"]);
		assert.deepEqual(
			kpis.produccion.ultimos_7_dias.map((d) => d.fecha),
			["2026-12-10", "2026-12-11", "2026-12-12"]
		);
		assert.equal(kpis.produccion.ultimos_7_dias[1].kilos, 0);
		assert.equal(kpis.produccion.por_turno["1"].ultimos_7_dias.length, 3);
		assert.equal(kpis.comercial.ventas_total_mes, 12000000);
		assert.equal(kpis.nomina.total_pagado_mes, 5000000);
	});

	it("obtenerKpis controller rechaza con 400 rangos invertidos o mayores a 366 días", async () => {
		// Arrange
		const reqInvertido = createMockReq({
			query: { fecha_desde: "2026-12-20", fecha_hasta: "2026-12-10" },
		});
		const resInvertido = createMockRes();

		const reqExcesivo = createMockReq({
			query: { fecha_desde: "2025-01-01", fecha_hasta: "2026-12-31" },
		});
		const resExcesivo = createMockRes();

		// Act
		await obtenerKpisController(reqInvertido, resInvertido);
		await obtenerKpisController(reqExcesivo, resExcesivo);

		// Assert
		assert.equal(resInvertido.statusCode, 400);
		assert.equal(resExcesivo.statusCode, 400);
	});
});
