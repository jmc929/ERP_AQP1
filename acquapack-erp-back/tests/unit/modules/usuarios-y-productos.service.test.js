const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const usuariosService = require("../../../src/modules/usuarios/usuarios.service");
const productosService = require("../../../src/modules/productos/productos.service");
const { mockPoolQuery } = require("../../helpers/db.mock");
const { buildUsuarioAlertasRow } = require("../../helpers/fixtures");

describe("UsuariosService - obtenerAlertasUsuarios (SST y RRHH)", () => {
	it("clasifica pendientes con prioridad alta/media y excluye usuarios al día", async (t) => {
		// Arrange
		const usuarioAlDia = buildUsuarioAlertasRow({ id_usuarios: 1, nombre: "Ana", apellido: "Pérez" });
		const usuarioConPendientes = buildUsuarioAlertasRow({
			id_usuarios: 2,
			nombre: "Luis",
			apellido: "Ríos",
			firma_contrato: false,
			induccion_sst: false,
			afiliacion_a_beneficiarios: false,
		});
		mockPoolQuery(t, async () => ({ rows: [usuarioAlDia, usuarioConPendientes] }));

		// Act
		const alertas = await usuariosService.obtenerAlertasUsuarios();

		// Assert
		assert.equal(alertas.length, 1);
		assert.equal(alertas[0].id_usuarios, 2);
		assert.equal(alertas[0].nombre_completo, "Luis Ríos");
		assert.equal(alertas[0].total_pendientes, 3);
		assert.deepEqual(
			alertas[0].pendientes.map((p) => ({ tipo: p.tipo, prioridad: p.prioridad })),
			[
				{ tipo: "firma_contrato", prioridad: "alta" },
				{ tipo: "induccion_sst", prioridad: "alta" },
				{ tipo: "afiliacion_beneficiarios", prioridad: "media" },
			]
		);
	});
});

describe("ProductosService", () => {
	it("obtenerSiguienteCodigoBarras antepone '100' al siguiente ID disponible", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [{ siguiente_id: 1045 }] }));

		// Act
		const codigoBarras = await productosService.obtenerSiguienteCodigoBarras();

		// Assert
		assert.equal(codigoBarras, "1001045");
	});

	it("obtenerProductos excluye archivados por defecto y calcula flags de paginación", async (t) => {
		// Arrange
		t.mock.method(productosService, "obtenerIdEstadoEliminado", async () => 3);
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.startsWith("SELECT COUNT(*)")) {
				return { rows: [{ total: "45" }] };
			}
			return { rows: [{ id_producto: 1, nombre: "Bolsa Polietileno" }] };
		});

		// Act
		const resultado = await productosService.obtenerProductos({ busqueda: "Bolsa" }, 2, 20);

		// Assert
		assert.equal(resultado.productos.length, 1);
		assert.deepEqual(resultado.paginacion, {
			paginaActual: 2,
			totalPaginas: 3,
			totalRegistros: 45,
			limite: 20,
			hasNextPage: true,
			hasPrevPage: true,
		});
		assert.deepEqual(calls[0].params, ["%Bolsa%", 3, 20, 20]);
		assert.deepEqual(calls[1].params, ["%Bolsa%", 3]);
	});
});
