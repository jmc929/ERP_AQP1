const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { installPrismaMock } = require("../../helpers/prisma.mock");
installPrismaMock();

const dashboardService = require("../../../src/modules/dashboard/dashboard.service");
const produccionService = require("../../../src/modules/produccion/produccion.service");
const usuariosService = require("../../../src/modules/usuarios/usuarios.service");
const { mockPoolQuery } = require("../../helpers/db.mock");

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
			if (sql.includes("GROUP BY p.id_maquina, m.id_tipo_maquina, p.fecha_turno")) {
				return {
					rows: [
						{
							fecha: "2026-12-29",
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
				return { rows: [{ paros_hoy: "1", paros_mes: "7" }] };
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
		assert.equal(kpis.produccion.ultimos_7_dias_detalle.length, 1);
		assert.equal(kpis.produccion.ultimos_7_dias_detalle[0].id_maquina, 3);
		assert.equal(kpis.produccion.ultimos_7_dias_detalle[0].metros, 1500);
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
});
