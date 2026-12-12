const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const cajasService = require("../../../src/modules/cajas/cajas.service");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");

describe("CajasService - obtenerHistorialCaja", () => {
	it("reconstruye saldo inicial y saldo acumulado por movimiento en orden más reciente primero", async (t) => {
		// Arrange
		// Saldo inicial real = 100.00
		// Mov 1: +50.00 (Ingreso) -> saldo_despues = 150.00
		// Mov 2: -30.25 (Egreso)  -> saldo_despues = 119.75
		// Saldo actual almacenado en caja = 119.75
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("SELECT saldo_actual FROM public.cajas")) {
				return { rows: [{ saldo_actual: "119.75" }] };
			}
			return {
				rows: [
					{
						id_movimiento_caja: 1,
						tipo_movimiento_nombre: "Ingreso por venta",
						monto: "50.00",
					},
					{
						id_movimiento_caja: 2,
						tipo_movimiento_nombre: "Egreso gastos",
						monto: "30.25",
					},
				],
			};
		});

		// Act
		const historial = await cajasService.obtenerHistorialCaja(1);

		// Assert
		assert.equal(historial.length, 2);
		assert.equal(historial[0].id_movimiento_caja, 2);
		assert.equal(historial[0].saldo_despues, 119.75);
		assert.equal(historial[0].es_ingreso, false);
		assert.equal(historial[1].id_movimiento_caja, 1);
		assert.equal(historial[1].saldo_despues, 150);
		assert.equal(historial[1].es_ingreso, true);
	});

	it("lanza error si la caja no existe", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [] }));

		// Act & Assert
		await assert.rejects(
			() => cajasService.obtenerHistorialCaja(404),
			/Caja no encontrada/
		);
	});
});

describe("CajasService - crearMovimientoCaja", () => {
	it("registra un ingreso, suma al saldo actual y confirma transacción", async (t) => {
		// Arrange
		t.mock.method(cajasService, "obtenerIdEstadoActivo", async () => 1);
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_caja, saldo_actual")) {
				return { rows: [{ id_caja: 1, saldo_actual: "100000" }] };
			}
			if (sql.includes("SELECT id_tipo_movimiento, nombre")) {
				return { rows: [{ id_tipo_movimiento: 2, nombre: "Ingreso efectivo" }] };
			}
			if (sql.includes("INSERT INTO public.movimiento_caja")) {
				return {
					rows: [
						{
							id_movimiento_caja: 42,
							id_caja: 1,
							id_tipo_movimiento: 2,
							monto: 25000,
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const resultado = await cajasService.crearMovimientoCaja({
			id_caja: 1,
			id_tipo_movimiento: 2,
			monto: 25000,
			descripcion: "Pago cliente",
			id_usuario: 3,
		});

		// Assert
		assert.equal(resultado.id_movimiento_caja, 42);
		assert.equal(resultado.saldo_anterior, 100000);
		assert.equal(resultado.saldo_nuevo, 125000);
		assert.equal(client.hasTransactionCommand("BEGIN"), true);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), false);
		assert.equal(client.released, 1);

		const updateCall = client.calls.find((c) => c.sql.startsWith("UPDATE public.cajas"));
		assert.deepEqual(updateCall.params, [125000, 1]);
	});

	it("rechaza un egreso que dejaría saldo negativo y ejecuta ROLLBACK", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_caja, saldo_actual")) {
				return { rows: [{ id_caja: 1, saldo_actual: "5000" }] };
			}
			if (sql.includes("SELECT id_tipo_movimiento, nombre")) {
				return { rows: [{ id_tipo_movimiento: 3, nombre: "Egreso papelería" }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() =>
				cajasService.crearMovimientoCaja({
					id_caja: 1,
					id_tipo_movimiento: 3,
					monto: 10000,
					id_usuario: 3,
				}),
			/El saldo de la caja no puede quedar negativo/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.hasTransactionCommand("COMMIT"), false);
		assert.equal(client.released, 1);
	});

	it("rechaza monto menor o igual a cero y ejecuta ROLLBACK", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_caja, saldo_actual")) {
				return { rows: [{ id_caja: 1, saldo_actual: "5000" }] };
			}
			if (sql.includes("SELECT id_tipo_movimiento, nombre")) {
				return { rows: [{ id_tipo_movimiento: 2, nombre: "Ingreso" }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() =>
				cajasService.crearMovimientoCaja({
					id_caja: 1,
					id_tipo_movimiento: 2,
					monto: 0,
					id_usuario: 3,
				}),
			/El monto debe ser mayor a cero/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});
});
