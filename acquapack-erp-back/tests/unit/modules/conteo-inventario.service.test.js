const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const ExcelJS = require("exceljs");

const conteoService = require("../../../src/modules/conteo-inventario/conteo-inventario.service");
const conteoController = require("../../../src/modules/conteo-inventario/conteo-inventario.controller");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("ConteoInventarioService - extracción desde Excel y CSV", () => {
	it("extrae nombres desde un archivo .xlsx omitiendo encabezado, vacíos y duplicados", async () => {
		// Arrange
		const wb = new ExcelJS.Workbook();
		const ws = wb.addWorksheet("Hoja1");
		ws.addRow(["Nombre"]);
		ws.addRow(["Bolsa 10x12"]);
		ws.addRow(["  bolsa 10x12  "]);
		ws.addRow([""]);
		ws.addRow(["Tubería PVC 1/2"]);
		const buffer = Buffer.from(await wb.xlsx.writeBuffer());

		// Act
		const resultado = await conteoService.extraerNombresDesdeArchivo(buffer, "lista.xlsx");

		// Assert
		assert.deepEqual(resultado.nombres, ["Bolsa 10x12", "Tubería PVC 1/2"]);
		assert.equal(resultado.duplicadosEnArchivo, 1);
	});

	it("extrae nombres desde un archivo .csv sin encabezado", async () => {
		// Arrange
		const csv = Buffer.from("\uFEFFRollo Negro\nRollo Azul;extra\nRollo Negro\n", "utf8");

		// Act
		const resultado = await conteoService.extraerNombresDesdeArchivo(csv, "productos.csv");

		// Assert
		assert.deepEqual(resultado.nombres, ["Rollo Negro", "Rollo Azul"]);
		assert.equal(resultado.duplicadosEnArchivo, 1);
	});

	it("rechaza formatos de archivo no soportados", async () => {
		// Arrange
		const buffer = Buffer.from("contenido");

		// Act & Assert
		await assert.rejects(
			() => conteoService.extraerNombresDesdeArchivo(buffer, "lista.pdf"),
			(err) => err.statusCode === 400
		);
	});
});

describe("ConteoInventarioService - conteo y corrección", () => {
	it("registra un CONTEO positivo y retorna el total acumulado del producto", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("FROM public.tbl_conteo_productos")) {
				return { rows: [{ id_conteo_producto: 5, nombre: "Bolsa 10x12" }] };
			}
			if (sql.includes("INSERT INTO public.tbl_conteo_movimientos")) {
				return {
					rows: [
						{
							id_conteo_movimiento: 101,
							id_conteo_producto: 5,
							id_usuario: 7,
							tipo: "CONTEO",
							cantidad: 25,
							observacion: null,
							fecha_hora: "2026-12-21T22:30:00.000Z",
						},
					],
				};
			}
			if (sql.includes("COALESCE(SUM(cantidad), 0)")) {
				return { rows: [{ total_contado: 75 }] };
			}
			return { rows: [] };
		});

		// Act
		const res = await conteoService.registrarConteo({
			id_conteo_producto: 5,
			id_usuario: 7,
			cantidad: 25,
		});

		// Assert
		assert.equal(res.movimiento.tipo, "CONTEO");
		assert.equal(res.movimiento.cantidad, 25);
		assert.equal(res.producto.total_contado, 75);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);
	});

	it("registra una CORRECCION como cantidad negativa cuando hay acumulado suficiente", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("FROM public.tbl_conteo_productos")) {
				return { rows: [{ id_conteo_producto: 5, nombre: "Bolsa 10x12" }] };
			}
			if (sql.includes("COALESCE(SUM(cantidad), 0)")) {
				return { rows: [{ total_contado: 50 }] };
			}
			if (sql.includes("INSERT INTO public.tbl_conteo_movimientos")) {
				return {
					rows: [
						{
							id_conteo_movimiento: 102,
							id_conteo_producto: 5,
							id_usuario: 1,
							tipo: "CORRECCION",
							cantidad: -12,
							observacion: "Digitado doble",
							fecha_hora: "2026-12-21T22:35:00.000Z",
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const res = await conteoService.registrarCorreccion({
			id_conteo_producto: 5,
			id_usuario: 1,
			cantidad: 12,
			observacion: "Digitado doble",
		});

		// Assert
		const insertCall = client.calls.find((c) =>
			c.sql.includes("INSERT INTO public.tbl_conteo_movimientos")
		);
		assert.equal(insertCall.params[2], -12);
		assert.equal(res.producto.total_anterior, 50);
		assert.equal(res.producto.total_contado, 38);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
	});

	it("rechaza una CORRECCION que dejaría el total del producto negativo y hace ROLLBACK", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("FROM public.tbl_conteo_productos")) {
				return { rows: [{ id_conteo_producto: 5, nombre: "Bolsa 10x12" }] };
			}
			if (sql.includes("COALESCE(SUM(cantidad), 0)")) {
				return { rows: [{ total_contado: 8 }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() =>
				conteoService.registrarCorreccion({
					id_conteo_producto: 5,
					id_usuario: 1,
					cantidad: 10,
				}),
			(err) => err.statusCode === 400 && err.message.includes("solo tiene 8")
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});
});

describe("ConteoInventarioController - permiso dinámico de corrección para operarios", () => {
	it("bloquea con 403 a un operario cuando permitir_correccion_operarios está en false", async (t) => {
		// Arrange
		t.mock.method(conteoService, "obtenerConfig", async () => ({
			id: 1,
			permitir_correccion_operarios: false,
		}));
		const req = createMockReq({
			body: { id_conteo_producto: 5, cantidad: 2 },
			user: { id_usuarios: 10, roles: [{ id_rol: 8, nombre_rol: "Operario" }] },
		});
		const res = createMockRes();

		// Act
		await conteoController.registrarCorreccion(req, res);

		// Assert
		assert.equal(res.statusCode, 403);
		assert.equal(res.body.success, false);
	});

	it("permite corregir a un operario cuando permitir_correccion_operarios está en true", async (t) => {
		// Arrange
		t.mock.method(conteoService, "obtenerConfig", async () => ({
			id: 1,
			permitir_correccion_operarios: true,
		}));
		t.mock.method(conteoService, "registrarCorreccion", async () => ({
			movimiento: { id_conteo_movimiento: 20, tipo: "CORRECCION", cantidad: -2 },
			producto: { id_conteo_producto: 5, nombre: "Bolsa 10x12", total_contado: 18 },
		}));
		const req = createMockReq({
			body: { id_conteo_producto: 5, cantidad: 2 },
			user: { id_usuarios: 10, roles: [{ id_rol: 8, nombre_rol: "Operario" }] },
		});
		const res = createMockRes();

		// Act
		await conteoController.registrarCorreccion(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(res.body.success, true);
		assert.equal(res.body.producto.total_contado, 18);
	});
});

describe("ConteoInventarioService - agregar producto individual sin afectar lista ni conteos", () => {
	it("inserta un producto nuevo sin eliminar ni modificar registros previos", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_conteo_producto, nombre FROM public.tbl_conteo_productos")) {
				return {
					rows: [{ id_conteo_producto: 1, nombre: "Bolsa 10x12" }],
				};
			}
			if (sql.includes("INSERT INTO public.tbl_conteo_productos")) {
				return {
					rows: [
						{
							id_conteo_producto: 2,
							nombre: "Manguera Riego 3/4",
							fecha_carga: "2026-12-23T23:00:00.000Z",
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const nuevo = await conteoService.agregarProducto({ nombre: "  Manguera   Riego 3/4  " });

		// Assert
		const huboDelete = client.calls.some((c) => c.sql.toUpperCase().includes("DELETE"));
		assert.equal(huboDelete, false);
		assert.equal(nuevo.id_conteo_producto, 2);
		assert.equal(nuevo.nombre, "Manguera Riego 3/4");
		assert.equal(nuevo.total_contado, 0);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);
	});

	it("rechaza con 409 si el producto ya existe en la lista (ignorando mayúsculas y tildes)", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_conteo_producto, nombre FROM public.tbl_conteo_productos")) {
				return {
					rows: [{ id_conteo_producto: 4, nombre: "Tubería PVC 1/2" }],
				};
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => conteoService.agregarProducto({ nombre: "tuberia pvc 1/2" }),
			(err) => err.statusCode === 409 && err.message.includes("Tubería PVC 1/2")
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});

	it("rechaza con 400 cuando el nombre está vacío", async () => {
		// Arrange & Act & Assert
		await assert.rejects(
			() => conteoService.agregarProducto({ nombre: "   " }),
			(err) => err.statusCode === 400
		);
	});
});

describe("ConteoInventarioController - permiso dinámico de agregar producto para operarios", () => {
	it("bloquea con 403 a un operario cuando permitir_agregar_operarios está en false", async (t) => {
		// Arrange
		t.mock.method(conteoService, "obtenerConfig", async () => ({
			id: 1,
			permitir_correccion_operarios: false,
			permitir_agregar_operarios: false,
		}));
		const req = createMockReq({
			body: { nombre: "Producto Nuevo" },
			user: { id_usuarios: 10, roles: [{ id_rol: 8, nombre_rol: "Operario" }] },
		});
		const res = createMockRes();

		// Act
		await conteoController.agregarProducto(req, res);

		// Assert
		assert.equal(res.statusCode, 403);
		assert.equal(res.body.success, false);
	});

	it("permite agregar producto a un operario cuando permitir_agregar_operarios está en true", async (t) => {
		// Arrange
		t.mock.method(conteoService, "obtenerConfig", async () => ({
			id: 1,
			permitir_correccion_operarios: false,
			permitir_agregar_operarios: true,
		}));
		t.mock.method(conteoService, "agregarProducto", async () => ({
			id_conteo_producto: 33,
			nombre: "Producto Nuevo",
			total_contado: 0,
		}));
		const req = createMockReq({
			body: { nombre: "Producto Nuevo" },
			user: { id_usuarios: 10, roles: [{ id_rol: 8, nombre_rol: "Operario" }] },
		});
		const res = createMockRes();

		// Act
		await conteoController.agregarProducto(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(res.body.success, true);
		assert.equal(res.body.producto.id_conteo_producto, 33);
	});
});

describe("ConteoInventarioService - configuración y exportación Excel", () => {
	it("retorna false por defecto en ambos permisos si tbl_conteo_config está vacía", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [] }));

		// Act
		const config = await conteoService.obtenerConfig();

		// Assert
		assert.equal(config.permitir_correccion_operarios, false);
		assert.equal(config.permitir_agregar_operarios, false);
	});

	it("genera buffer .xlsx válido con 3 hojas (Inventario Final, Conteo por Usuario, Historial Movimientos)", async (t) => {
		// Arrange
		t.mock.method(conteoService, "obtenerResumen", async () => ({
			productos: [
				{
					id_conteo_producto: 1,
					nombre: "Bolsa 10x12",
					total_sumado: 80,
					total_restado: 10,
					total_contado: 70,
					cantidad_movimientos: 3,
				},
			],
			por_usuario: [],
			detalle_por_usuario: [
				{
					id_usuarios: 2,
					usuario_nombre: "Pepito Pérez",
					documento: "12345",
					id_conteo_producto: 1,
					producto_nombre: "Bolsa 10x12",
					total_sumado: 50,
					total_restado: 0,
					total_neto: 50,
					cantidad_movimientos: 1,
				},
			],
			totales: {
				total_productos: 1,
				productos_contados: 1,
				productos_sin_contar: 0,
				total_unidades: 70,
				total_movimientos: 3,
			},
		}));
		t.mock.method(conteoService, "obtenerMovimientos", async () => [
			{
				id_conteo_movimiento: 1,
				producto_nombre: "Bolsa 10x12",
				usuario_nombre: "Pepito Pérez",
				tipo: "CONTEO",
				cantidad: 50,
				observacion: null,
				fecha_hora: "2026-12-21T22:00:00.000Z",
			},
		]);

		// Act
		const buffer = await conteoService.generarExcelResultados();
		const wb = new ExcelJS.Workbook();
		await wb.xlsx.load(buffer);

		// Assert
		assert.deepEqual(
			wb.worksheets.map((s) => s.name),
			["Inventario Final", "Conteo por Usuario", "Historial Movimientos"]
		);
	});
});
