const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const usuariosService = require("../../../src/modules/usuarios/usuarios.service");
const productosService = require("../../../src/modules/productos/productos.service");
const { isPasswordHashed } = require("../../../src/common/security/password");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");
const { buildUsuarioAlertasRow } = require("../../helpers/fixtures");

describe("UsuariosService - hashing de contraseñas", () => {
	it("crearUsuario guarda la contraseña hasheada con scrypt dentro de transacción", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_usuarios FROM usuarios WHERE documento")) {
				return { rows: [] };
			}
			if (sql.includes("INSERT INTO usuarios")) {
				return {
					rows: [
						{
							id_usuarios: 50,
							documento: "10908070",
							nombre: "Pedro",
							apellido: "Ruiz",
							correo_electronico: "pedro@example.com",
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const creado = await usuariosService.crearUsuario({
			id_tipo_identificacion: 1,
			documento: "10908070",
			nombre: "Pedro",
			apellido: "Ruiz",
			password: "ClaveTemporal#1",
			id_estado: 1,
			roles: [2],
		});

		// Assert
		assert.equal(creado.id_usuarios, 50);
		const insertCall = client.calls.find((c) => c.sql.includes("INSERT INTO usuarios ("));
		const storedPassword = insertCall.params[18];
		assert.equal(isPasswordHashed(storedPassword), true);
		assert.notEqual(storedPassword, "ClaveTemporal#1");
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);
	});

	it("actualizarUsuario hashea la nueva contraseña con scrypt cuando se envía", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_usuarios FROM usuarios WHERE id_usuarios")) {
				return { rows: [{ id_usuarios: 50 }] };
			}
			if (sql.includes("UPDATE public.usuarios")) {
				return {
					rows: [
						{
							id_usuarios: 50,
							documento: "10908070",
							nombre: "Pedro",
							apellido: "Ruiz",
							correo_electronico: "pedro@example.com",
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		await usuariosService.actualizarUsuario(50, {
			nombre: "Pedro",
			password: "NuevaClave#2",
		});

		// Assert
		const updateCall = client.calls.find((c) => c.sql.includes("UPDATE public.usuarios"));
		assert.equal(isPasswordHashed(updateCall.params[1]), true);
		assert.notEqual(updateCall.params[1], "NuevaClave#2");
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);
	});
});

describe("UsuariosService - obtenerAlertasUsuarios (Expediente dinámico)", () => {
	it("clasifica pendientes documentales con prioridad alta/media y excluye usuarios al día", async (t) => {
		// Arrange
		const usuarioAlDia = buildUsuarioAlertasRow({ id_usuarios: 1, nombre: "Ana", apellido: "Pérez" });
		const usuarioConPendientes = buildUsuarioAlertasRow({
			id_usuarios: 2,
			nombre: "Luis",
			apellido: "Ríos",
		});
		const tipos = [
			{
				id_tipo_documento: 1,
				codigo: "contrato_firmado",
				nombre: "Contrato firmado",
				etapa: "INGRESO",
				obligatorio: true,
				permite_multiples: false,
				vigencia_meses: null,
				prioridad_alerta: "alta",
				activo: true,
			},
			{
				id_tipo_documento: 2,
				codigo: "induccion_sst",
				nombre: "Inducción SST",
				etapa: "INGRESO",
				obligatorio: true,
				permite_multiples: false,
				vigencia_meses: null,
				prioridad_alerta: "alta",
				activo: true,
			},
			{
				id_tipo_documento: 3,
				codigo: "carnet",
				nombre: "Carnet",
				etapa: "INGRESO",
				obligatorio: true,
				permite_multiples: false,
				vigencia_meses: null,
				prioridad_alerta: "media",
				activo: true,
			},
		];
		const documentos = [
			{ id_documento: 1, id_usuarios: 1, id_tipo_documento: 1, ruta_archivo: "usuarios/1/a.pdf", es_vigente: true },
			{ id_documento: 2, id_usuarios: 1, id_tipo_documento: 2, ruta_archivo: "usuarios/1/b.pdf", es_vigente: true },
			{ id_documento: 3, id_usuarios: 1, id_tipo_documento: 3, ruta_archivo: "usuarios/1/c.pdf", es_vigente: true },
		];

		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.usuarios u")) return { rows: [usuarioAlDia, usuarioConPendientes] };
			if (sql.includes("FROM public.tbl_tipo_documento_usuario")) return { rows: tipos };
			if (sql.includes("FROM public.tbl_usuario_documentos")) return { rows: documentos };
			return { rows: [] };
		});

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
				{ tipo: "contrato_firmado", prioridad: "alta" },
				{ tipo: "induccion_sst", prioridad: "alta" },
				{ tipo: "carnet", prioridad: "media" },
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
