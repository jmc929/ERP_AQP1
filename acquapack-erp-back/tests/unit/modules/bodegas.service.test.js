const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const bodegasService = require("../../../src/modules/bodegas/bodegas.service");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");

describe("BodegasService - realizarTraslado", () => {
	it("rechaza traslado cuando la bodega de origen y destino son iguales y hace ROLLBACK", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_bodega FROM public.bodegas")) {
				return { rows: [{ id_bodega: 1 }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => bodegasService.realizarTraslado(1, 1, 5, "Prueba", []),
			/La bodega de origen y destino no pueden ser la misma/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});

	it("rechaza traslado cuando el lote de origen no tiene cantidad suficiente", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_bodega FROM public.bodegas")) return { rows: [{ id_bodega: 1 }] };
			if (sql.includes("SELECT id_usuarios FROM public.usuarios")) return { rows: [{ id_usuarios: 5 }] };
			if (sql.includes("INSERT INTO public.traslados")) return { rows: [{ id_traslado: 90 }] };
			if (sql.includes("FROM public.inventario") && sql.includes("WHERE id_inventario = $1")) {
				return {
					rows: [
						{
							id_inventario: 10,
							id_producto: 50,
							id_bodega: 1,
							cantidad_lote: 4,
							costo_producto: 4000,
							id_factura: 7,
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() =>
				bodegasService.realizarTraslado(1, 2, 5, "Traslado parcial", [
					{ id_inventario: 10, id_producto: 50, id_factura: 7, cantidad: 10 },
				]),
			/Cantidad insuficiente\. Disponible: 4, Solicitado: 10/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});

	it("actualiza proporcionalmente el lote origen y suma al mismo lote en destino cuando es traslado parcial", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_bodega FROM public.bodegas")) return { rows: [{ id_bodega: 1 }] };
			if (sql.includes("SELECT id_usuarios FROM public.usuarios")) return { rows: [{ id_usuarios: 5 }] };
			if (sql.includes("INSERT INTO public.traslados")) return { rows: [{ id_traslado: 91 }] };
			if (sql.includes("WHERE id_inventario = $1 AND id_bodega = $2")) {
				return {
					rows: [
						{
							id_inventario: 10,
							id_producto: 50,
							id_bodega: 1,
							cantidad_lote: 10,
							costo_producto: 100000,
							fecha_ingreso: "2026-12-01",
							id_factura: 7,
						},
					],
				};
			}
			if (sql.includes("LEFT JOIN public.detalle_factura df")) {
				return {
					rows: [
						{
							codigo: "P-50",
							nombre: "Resina PEAD",
							precio_unitario: 10000,
							costo_unitario_con_impuesto: 11900,
						},
					],
				};
			}
			if (sql.includes("WHERE id_bodega = $1 AND id_producto = $2 AND id_factura = $3")) {
				return {
					rows: [
						{
							id_inventario: 20,
							cantidad_lote: 5,
							costo_producto: 59500,
							id_factura: 7,
						},
					],
				};
			}
			if (sql.includes("RETURNING id_inventario, cantidad_lote, costo_producto, id_factura")) {
				return {
					rowCount: 1,
					rows: [
						{
							id_inventario: 20,
							cantidad_lote: 9,
							costo_producto: 107100,
							id_factura: 7,
						},
					],
				};
			}
			return { rows: [] };
		});

		mockPoolQuery(t, async () => ({
			rows: [{ id_inventario: 20, cantidad_lote: 9, costo_producto: 107100, id_factura: 7 }],
		}));

		// Act
		const resultado = await bodegasService.realizarTraslado(1, 2, 5, "Envío a planta", [
			{ id_inventario: 10, id_producto: 50, id_factura: 7, cantidad: 4 },
		]);

		// Assert
		assert.equal(resultado.success, true);
		assert.equal(resultado.traslados.length, 1);
		assert.equal(resultado.traslados[0].exitoso, true);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);

		const updatesInv = client.calls.filter((c) => c.sql.startsWith("UPDATE public.inventario"));
		assert.equal(updatesInv.length, 2);
		// Origen: queda 10 - 4 = 6 unidades con costo proporcional (100000 / 10) * 6 = 60000
		assert.deepEqual(updatesInv[0].params, [6, 60000, 10]);
		// Destino: 5 + 4 = 9 unidades, costo = 59500 + (11900 * 4) = 107100
		assert.deepEqual(updatesInv[1].params, [9, 107100, 20]);

		const kardexMoves = client.calls.filter((c) => c.sql.includes("INSERT INTO public.movimientos_kardex"));
		assert.equal(kardexMoves.length, 2);
	});
});
