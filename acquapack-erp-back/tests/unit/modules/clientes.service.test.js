const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const clientesService = require("../../../src/modules/clientes/clientes.service");
const { mockPoolQuery } = require("../../helpers/db.mock");

describe("ClientesService - calcularDV (Algoritmo DIAN Módulo 11)", () => {
	it("calcula DV correcto para NIT oficial de la DIAN (800197268 -> 4)", () => {
		// Arrange
		const nit = "800197268";

		// Act
		const dv = clientesService.calcularDV(nit);

		// Assert
		assert.equal(dv, 4);
	});

	it("limpia puntos, guiones y espacios antes de calcular el DV", () => {
		// Arrange
		const nitFormateado = " 900.123.456 ";

		// Act
		const dv = clientesService.calcularDV(nitFormateado);

		// Assert
		assert.equal(dv, 8);
	});

	it("retorna 0 cuando el residuo módulo 11 es 0", () => {
		// Arrange
		const nitResiduoCero = "15"; // 5*3 + 1*7 = 22 -> 22 % 11 = 0

		// Act
		const dv = clientesService.calcularDV(nitResiduoCero);

		// Assert
		assert.equal(dv, 0);
	});

	it("retorna 1 cuando el residuo módulo 11 es 1", () => {
		// Arrange
		const nitResiduoUno = "19"; // 9*3 + 1*7 = 34 -> 34 % 11 = 1

		// Act
		const dv = clientesService.calcularDV(nitResiduoUno);

		// Assert
		assert.equal(dv, 1);
	});

	it("retorna null para cadenas vacías o sin dígitos", () => {
		// Arrange
		const entradasInvalidas = ["", "   ", "ABC---"];

		// Act
		const resultados = entradasInvalidas.map((val) => clientesService.calcularDV(val));

		// Assert
		assert.deepEqual(resultados, [null, null, null]);
	});
});

describe("ClientesService - operaciones CRUD y paginación", () => {
	it("obtenerClientesPaginados aplica búsqueda, offset y calcula totalPaginas", async (t) => {
		// Arrange
		const filas = [{ id_cliente: 1, razon_social: "Plásticos del Norte SAS" }];
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.startsWith("SELECT COUNT(*)")) {
				return { rows: [{ total: "45" }] };
			}
			return { rows: filas };
		});

		// Act
		const resultado = await clientesService.obtenerClientesPaginados(2, 20, "  Plásticos  ");

		// Assert
		assert.deepEqual(resultado.clientes, filas);
		assert.deepEqual(resultado.paginacion, {
			paginaActual: 2,
			totalPaginas: 3,
			totalRegistros: 45,
			limite: 20,
		});
		assert.deepEqual(calls[0].params, ["%Plásticos%", 20, 20]);
		assert.deepEqual(calls[1].params, ["%Plásticos%"]);
	});

	it("crearCliente rechaza identificaciones duplicadas", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [{ id_cliente: 99 }] }));
		const datosCliente = { identificacion: "800197268", razon_social: "Duplicado SAS" };

		// Act & Assert
		await assert.rejects(
			() => clientesService.crearCliente(datosCliente),
			/Ya existe un cliente con esta identificación/
		);
	});

	it("crearCliente calcula DV automáticamente e inserta representante legal si viene", async (t) => {
		// Arrange
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.includes("SELECT id_cliente FROM public.clientes")) {
				return { rows: [] };
			}
			if (sql.includes("INSERT INTO public.tbl_representantes_legales")) {
				return { rows: [{ id_representante_legal: 55 }] };
			}
			if (sql.includes("INSERT INTO public.clientes")) {
				return { rows: [{ id_cliente: 10, dv: 4, id_representante_legal: 55 }] };
			}
			return { rows: [] };
		});
		const datosCliente = {
			identificacion: "800197268",
			razon_social: "Acquapack Test SAS",
			representante_legal: {
				nombre_completo_representante: "María López",
				numero_documento: "43000111",
				persona_politicamente_pep: true,
			},
		};

		// Act
		const creado = await clientesService.crearCliente(datosCliente);

		// Assert
		assert.equal(creado.id_cliente, 10);
		assert.equal(calls.length, 3);
		const insertClienteParams = calls[2].params;
		assert.equal(insertClienteParams[3], 4); // DV calculado automáticamente
		assert.equal(insertClienteParams[17], 55); // id_representante_legal creado
	});

	it("actualizarCliente lanza error si no se envían campos actualizables", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [{ id_cliente: 10 }] }));

		// Act & Assert
		await assert.rejects(
			() => clientesService.actualizarCliente(10, {}),
			/No se proporcionaron campos para actualizar/
		);
	});

	it("eliminarCliente lanza error cuando el cliente no existe", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [] }));

		// Act & Assert
		await assert.rejects(
			() => clientesService.eliminarCliente(999),
			/Cliente no encontrado/
		);
	});
});
