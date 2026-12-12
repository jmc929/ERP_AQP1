const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const comprasService = require("../../../src/modules/compras/compras.service");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");
const { buildFacturaInput } = require("../../helpers/fixtures");

describe("ComprasService - crearFactura", () => {
	it("calcula porcentaje_descuento y costo_unitario_con_impuesto, inserta inventario, kardex y confirma transacción", async (t) => {
		// Arrange
		const datosFactura = buildFacturaInput();
		// cantidad=10, precio_unitario=10000 -> subtotalSinDescuento=100000
		// descuento=10000 -> porcentajeDescuento = 10%
		// subtotal=90000, iva_valor=17100 -> costoUnitarioConImpuesto = (90000 + 17100)/10 = 10710
		t.mock.method(comprasService, "obtenerIdEstadoActivo", async () => 1);
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.facturas")) {
				return { rows: [{ id_facturas: 101 }] };
			}
			if (sql.includes("FROM information_schema.columns")) {
				return {
					rows: [
						{ column_name: "porcentaje_descuento" },
						{ column_name: "costo_unitario_con_impuesto" },
					],
				};
			}
			if (sql.includes("INSERT INTO public.detalle_factura")) {
				return { rows: [{ id_detalle_factura: 201 }] };
			}
			if (sql.includes("INSERT INTO public.inventario")) {
				return { rows: [{ id_inventario: 301 }] };
			}
			if (sql.includes("INSERT INTO public.movimientos_kardex")) {
				return { rows: [{ id_movimientos: 401 }] };
			}
			if (sql.includes("UPDATE public.producto")) {
				return { rows: [{ id_producto: 50, cantidad_total: 10 }] };
			}
			if (sql.includes("FROM information_schema.table_constraints")) {
				return { rows: [{ constraint_name: "uq_prod_prov" }] };
			}
			if (sql.includes("INSERT INTO public.producto_x_proveedor")) {
				return { rows: [{ id_producto_x_proveedor: 501 }] };
			}
			return { rows: [] };
		});
		mockPoolQuery(t, async () => ({
			rows: [{ id_facturas: 101, numero_factura_proveedor: "FE10045" }],
		}));

		// Act
		const resultado = await comprasService.crearFactura(datosFactura);

		// Assert
		assert.equal(resultado.factura.id_facturas, 101);
		assert.equal(resultado.detalles.length, 1);
		assert.equal(client.hasTransactionCommand("BEGIN"), true);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);

		const insertFactura = client.calls.find((c) => c.sql.includes("INSERT INTO public.facturas"));
		assert.equal(insertFactura.params[3], "FE10045");

		const insertDetalle = client.calls.find((c) => c.sql.includes("INSERT INTO public.detalle_factura"));
		assert.equal(insertDetalle.params[11], 10); // porcentaje_descuento = 10%
		assert.equal(insertDetalle.params[12], 10710); // costo_unitario_con_impuesto

		const insertKardex = client.calls.find((c) => c.sql.includes("INSERT INTO public.movimientos_kardex"));
		assert.equal(insertKardex.params[2], "Entrada por Factura");
		assert.equal(insertKardex.params[3], "Entrada");
		assert.equal(insertKardex.params[5], 10710);
		assert.equal(insertKardex.params[6], 107100);
	});

	it("realiza fallback manual de upsert en producto_x_proveedor cuando no existe constraint UNIQUE", async (t) => {
		// Arrange
		const datosFactura = buildFacturaInput();
		t.mock.method(comprasService, "obtenerIdEstadoActivo", async () => 1);
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.facturas")) return { rows: [{ id_facturas: 102 }] };
			if (sql.includes("FROM information_schema.columns")) return { rows: [] };
			if (sql.includes("INSERT INTO public.detalle_factura")) return { rows: [{ id_detalle_factura: 202 }] };
			if (sql.includes("FROM information_schema.table_constraints")) return { rows: [] };
			if (sql.includes("SELECT id_producto_x_proveedor")) return { rows: [{ id_producto_x_proveedor: 9 }] };
			return { rows: [] };
		});
		mockPoolQuery(t, async () => ({ rows: [{ id_facturas: 102 }] }));

		// Act
		await comprasService.crearFactura(datosFactura);

		// Assert
		const updateRelacion = client.calls.find((c) =>
			c.sql.startsWith("UPDATE public.producto_x_proveedor")
		);
		assert.ok(updateRelacion);
		assert.deepEqual(updateRelacion.params, [10000, 50, 10]);
	});

	it("hace ROLLBACK y libera el cliente si falla alguna inserción", async (t) => {
		// Arrange
		const datosFactura = buildFacturaInput();
		t.mock.method(comprasService, "obtenerIdEstadoActivo", async () => 1);
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.facturas")) {
				throw new Error("Violación FK proveedor");
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => comprasService.crearFactura(datosFactura),
			/Violación FK proveedor/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.hasTransactionCommand("COMMIT"), false);
		assert.equal(client.released, 1);
	});
});
