const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const proveedoresService = require("../../../src/modules/proveedores/proveedores.service");
const { mockPoolQuery } = require("../../helpers/db.mock");

describe("ProveedoresService", () => {
	it("calcularDV mantiene paridad exacta con el algoritmo DIAN Módulo 11", () => {
		// Arrange
		const casos = [
			{ nit: "800197268", esperado: 4 },
			{ nit: "900.123.456", esperado: 8 },
			{ nit: "15", esperado: 0 },
			{ nit: "19", esperado: 1 },
			{ nit: "sin-digitos", esperado: null },
		];

		// Act
		const resultados = casos.map((c) => proveedoresService.calcularDV(c.nit));

		// Assert
		assert.deepEqual(
			resultados,
			casos.map((c) => c.esperado)
		);
	});

	it("obtenerProveedoresPaginados construye filtros ILIKE y paginación correctamente", async (t) => {
		// Arrange
		const proveedoresMock = [{ id_proveedor: 3, razon_social: "Resinas Colombia SA" }];
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.startsWith("SELECT COUNT(*)")) {
				return { rows: [{ total: "61" }] };
			}
			return { rows: proveedoresMock };
		});

		// Act
		const resultado = await proveedoresService.obtenerProveedoresPaginados(2, 30, "Resinas");

		// Assert
		assert.deepEqual(resultado.proveedores, proveedoresMock);
		assert.deepEqual(resultado.paginacion, {
			paginaActual: 2,
			totalPaginas: 3,
			totalRegistros: 61,
			limite: 30,
		});
		assert.deepEqual(calls[0].params, ["%Resinas%", 30, 30]);
	});
});
