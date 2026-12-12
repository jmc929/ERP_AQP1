const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const ventasService = require("../../../src/modules/ventas/ventas.service");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");
const { buildSalidaInput } = require("../../helpers/fixtures");

describe("VentasService - crearSalida", () => {
	it("registra salida, detalle con precio_unitario_con_impuesto, kardex FV-{id} y descuenta cantidad_total", async (t) => {
		// Arrange
		const datosSalida = buildSalidaInput();
		// cantidad=5, subtotal=50000, iva_valor=9500 -> precioUnitarioConImpuesto = 59500 / 5 = 11900
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.salidas")) {
				return { rows: [{ id_salida: 300 }] };
			}
			if (sql.includes("INSERT INTO public.detalle_salida")) {
				return { rows: [{ id_detalle_salida: 1 }] };
			}
			if (sql.includes("SUM(mk.cantidad)")) {
				return { rows: [{ total_salidas: "4" }] };
			}
			if (sql.includes("FROM public.inventario inv")) {
				return {
					rows: [
						{ id_inventario: 1, cantidad_lote: "10", fecha_ingreso: "2026-12-01" },
						{ id_inventario: 2, cantidad_lote: "5", fecha_ingreso: "2026-12-05" },
					],
				};
			}
			return { rows: [] };
		});
		mockPoolQuery(t, async () => ({ rows: [{ id_salida: 300, total_factura: 59500 }] }));

		// Act
		const resultado = await ventasService.crearSalida(datosSalida);

		// Assert
		assert.equal(resultado.salida.id_salida, 300);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);

		const insertDetalle = client.calls.find((c) => c.sql.includes("INSERT INTO public.detalle_salida"));
		assert.equal(insertDetalle.params[11], 11900); // precio_unitario_con_impuesto

		const insertKardex = client.calls.find((c) => c.sql.includes("INSERT INTO public.movimientos_kardex"));
		assert.equal(insertKardex.params[2], "Venta FV-300");
		assert.equal(insertKardex.params[3], "Salida");
		assert.equal(insertKardex.params[4], 5);
		assert.equal(insertKardex.params[5], 11900);
		assert.equal(insertKardex.params[6], 59500);

		const updateProducto = client.calls.find((c) => c.sql.includes("UPDATE public.producto"));
		assert.deepEqual(updateProducto.params, [5, 50]);
	});

	it("rechaza la venta y hace ROLLBACK si el stock disponible es menor a la cantidad solicitada", async (t) => {
		// Arrange
		const datosSalida = buildSalidaInput();
		// totalEntradas = 10, totalSalidas = 7 -> stockTotal = 3 < 5 solicitados
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.salidas")) return { rows: [{ id_salida: 301 }] };
			if (sql.includes("INSERT INTO public.detalle_salida")) return { rows: [{ id_detalle_salida: 2 }] };
			if (sql.includes("SUM(mk.cantidad)")) return { rows: [{ total_salidas: "7" }] };
			if (sql.includes("FROM public.inventario inv")) {
				return { rows: [{ id_inventario: 1, cantidad_lote: "10", fecha_ingreso: "2026-12-01" }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => ventasService.crearSalida(datosSalida),
			/Stock insuficiente\. Disponible: 3, Solicitado: 5/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.hasTransactionCommand("COMMIT"), false);
		assert.equal(client.released, 1);
	});

	it("rechaza la venta si no existen lotes del producto en la bodega", async (t) => {
		// Arrange
		const datosSalida = buildSalidaInput();
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.salidas")) return { rows: [{ id_salida: 302 }] };
			if (sql.includes("INSERT INTO public.detalle_salida")) return { rows: [{ id_detalle_salida: 3 }] };
			if (sql.includes("SUM(mk.cantidad)")) return { rows: [{ total_salidas: "0" }] };
			if (sql.includes("FROM public.inventario inv")) return { rows: [] };
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => ventasService.crearSalida(datosSalida),
			/No hay stock disponible para el producto ID 50 en la bodega 1/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});
});
