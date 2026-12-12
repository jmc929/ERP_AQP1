const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const inventarioService = require("../../../src/modules/inventario/inventario.service");
const inventarioController = require("../../../src/modules/inventario/inventario.controller");
const { mockPoolTransaction } = require("../../helpers/db.mock");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("InventarioService - registrarAjuste", () => {
	it("rechaza tipos de ajuste distintos a 'aumento' o 'salida'", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t);

		// Act & Assert
		await assert.rejects(
			() =>
				inventarioService.registrarAjuste({
					tipo: "invalido",
					id_bodega: 1,
					id_producto: 2,
					cantidad: 5,
				}),
			/tipo debe ser 'aumento' o 'salida'/
		);
		assert.equal(client.released, 1);
	});

	it("rechaza ajuste por aumento cuando falta valor_unitario o es negativo", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t);

		// Act & Assert
		await assert.rejects(
			() =>
				inventarioService.registrarAjuste({
					tipo: "aumento",
					id_bodega: 1,
					id_producto: 2,
					cantidad: 5,
					valor_unitario: -10,
				}),
			/valor_unitario >= 0/
		);
		assert.equal(client.released, 1);
	});

	it("registra ajuste por aumento en inventario y kardex dentro de una transacción", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.inventario")) {
				return { rows: [{ id_inventario: 88 }] };
			}
			return { rows: [] };
		});

		// Act
		const resultado = await inventarioService.registrarAjuste({
			tipo: "aumento",
			id_bodega: 1,
			id_producto: 10,
			cantidad: 4,
			valor_unitario: 2500,
		});

		// Assert
		assert.equal(resultado.success, true);
		assert.equal(client.hasTransactionCommand("BEGIN"), true);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);

		const insertInv = client.calls.find((c) => c.sql.includes("INSERT INTO public.inventario"));
		assert.deepEqual(insertInv.params, [1, 10, 4, 10000]);

		const insertKardex = client.calls.find((c) => c.sql.includes("INSERT INTO public.movimientos_kardex"));
		assert.deepEqual(insertKardex.params, [1, 10, 4, 2500, 10000]);
	});

	it("registra ajuste por salida valorado al costo promedio cuando hay stock suficiente", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("total_entrada")) {
				return { rows: [{ total_entrada: "20", total_salida: "5" }] };
			}
			if (sql.includes("costo_promedio")) {
				return { rows: [{ costo_promedio: "1500" }] };
			}
			return { rows: [] };
		});

		// Act
		const resultado = await inventarioService.registrarAjuste({
			tipo: "salida",
			id_bodega: 1,
			id_producto: 10,
			cantidad: 10,
		});

		// Assert
		assert.equal(resultado.success, true);
		assert.equal(client.released, 1);
		const insertKardex = client.calls.find((c) => c.sql.includes("INSERT INTO public.movimientos_kardex"));
		assert.deepEqual(insertKardex.params, [1, 10, 10, 1500, 15000]);
	});

	it("rechaza ajuste por salida si la cantidad supera el stock disponible", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("total_entrada")) {
				return { rows: [{ total_entrada: "10", total_salida: "8" }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() =>
				inventarioService.registrarAjuste({
					tipo: "salida",
					id_bodega: 1,
					id_producto: 10,
					cantidad: 5,
				}),
			/Stock insuficiente\. Disponible: 2\.00/
		);
		assert.equal(client.released, 1);
	});
});

describe("InventarioController - registrarAjuste", () => {
	it("retorna 400 para errores de validación de negocio y 500 para fallos técnicos", async (t) => {
		// Arrange
		t.mock.method(inventarioService, "registrarAjuste", async () => {
			throw new Error("Stock insuficiente. Disponible: 1.00");
		});
		const req = createMockReq({
			body: { tipo: "salida", id_bodega: "1", id_producto: "2", cantidad: "5" },
		});
		const res = createMockRes();

		// Act
		await inventarioController.registrarAjuste(req, res);

		// Assert
		assert.equal(res.statusCode, 400);
		assert.equal(res.body.success, false);
		assert.match(res.body.message, /Stock insuficiente/);
	});
});
