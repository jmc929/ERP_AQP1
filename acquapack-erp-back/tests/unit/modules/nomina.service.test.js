const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const nominaService = require("../../../src/modules/nomina/nomina.service");
const configuracionNominaService = require("../../../src/modules/configuracion-nomina/configuracion-nomina.service");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");
const { buildNominaInput } = require("../../helpers/fixtures");

describe("NominaService - crearNomina", () => {
	it("calcula total bruto, deducciones, auxilio por días trabajados y total a pagar", async (t) => {
		// Arrange
		const datosNomina = buildNominaInput();
		// Bruto = 80*10000 + 10*12500 = 800000 + 125000 = 925000
		// Deducciones = 50000 + 50000 = 100000
		// Auxilio = 8303.33 * 15 = 124549.95
		// Total pagar = 925000 - 100000 + 124549.95 = 949549.95
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT valor FROM public.valor_auxilio_transporte")) {
				return { rows: [{ valor: "8303.33" }] };
			}
			if (sql.includes("INSERT INTO public.nomina")) {
				return { rows: [{ id_nomina: 77 }] };
			}
			return { rows: [] };
		});
		t.mock.method(nominaService, "obtenerNominaPorId", async (id) => ({
			id_nomina: id,
			total_pagar: 949549.95,
		}));

		// Act
		const resultado = await nominaService.crearNomina(datosNomina);

		// Assert
		assert.equal(resultado.id_nomina, 77);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);

		const insertNominaCall = client.calls.find((c) => c.sql.includes("INSERT INTO public.nomina"));
		assert.equal(insertNominaCall.params[5], 925000); // total_bruto_nomina
		assert.equal(insertNominaCall.params[6], 100000); // total_deducciones
		assert.equal(insertNominaCall.params[7], 124549.95); // valor_auxilio_transporte
		assert.equal(insertNominaCall.params[8], 949549.95); // total_pagar
		assert.equal(insertNominaCall.params[11], 15); // dias_trabajados

		const insertsHoras = client.calls.filter((c) => c.sql.includes("INSERT INTO public.detalle_nomina"));
		const insertsDeducciones = client.calls.filter((c) =>
			c.sql.includes("INSERT INTO public.detalle_deducciones")
		);
		assert.equal(insertsHoras.length, 2);
		assert.equal(insertsDeducciones.length, 2);
	});

	it("usa valor_auxilio_transporte manual cuando dias_trabajados es 0", async (t) => {
		// Arrange
		const datosNomina = buildNominaInput({
			dias_trabajados: 0,
			valor_auxilio_transporte: 60000,
			detalles_horas: [{ id_tipo_hora: 1, cantidad_horas: 10, valor_hora: 10000 }],
			detalles_deducciones: [],
		});
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.nomina")) {
				return { rows: [{ id_nomina: 78 }] };
			}
			return { rows: [] };
		});
		t.mock.method(nominaService, "obtenerNominaPorId", async (id) => ({ id_nomina: id }));

		// Act
		await nominaService.crearNomina(datosNomina);

		// Assert
		const consultoTablaAuxilio = client.calls.some((c) =>
			c.sql.includes("valor_auxilio_transporte WHERE id = 1")
		);
		assert.equal(consultoTablaAuxilio, false);
		const insertNominaCall = client.calls.find((c) => c.sql.includes("INSERT INTO public.nomina"));
		assert.equal(insertNominaCall.params[7], 60000); // valor_auxilio_transporte
		assert.equal(insertNominaCall.params[8], 160000); // 100000 - 0 + 60000
		assert.equal(insertNominaCall.params[11], null); // dias_trabajados = 0 -> null
	});

	it("ejecuta ROLLBACK y entrega mensaje amigable en error 23505 de secuencia id_nomina", async (t) => {
		// Arrange
		const datosNomina = buildNominaInput({ dias_trabajados: 0 });
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("INSERT INTO public.nomina")) {
				const err = new Error('duplicate key value violates unique constraint "nomina_pkey" (id_nomina)');
				err.code = "23505";
				throw err;
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => nominaService.crearNomina(datosNomina),
			/La secuencia de ID de nómina está desincronizada/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});
});

describe("NominaService - obtenerNominaPorId", () => {
	it("ensambla nómina principal con detalles de horas y deducciones", async (t) => {
		// Arrange
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.nomina n")) {
				return { rows: [{ id_nomina: 5, nombre_trabajador: "Luis Mora" }] };
			}
			if (sql.includes("FROM public.detalle_nomina dn")) {
				return { rows: [{ id_detalle_nomina: 1, total: 100000 }] };
			}
			return { rows: [{ id_detalle_deducciones: 2, valor_deduccion: 20000 }] };
		});

		// Act
		const nomina = await nominaService.obtenerNominaPorId(5);

		// Assert
		assert.equal(nomina.id_nomina, 5);
		assert.equal(nomina.detalles_horas.length, 1);
		assert.equal(nomina.detalles_deducciones.length, 1);
	});

	it("lanza error cuando la nómina no existe", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [] }));

		// Act & Assert
		await assert.rejects(
			() => nominaService.obtenerNominaPorId(999),
			/Nómina no encontrada/
		);
	});
});

describe("ConfiguracionNominaService - calcularAuxilioPorDias", () => {
	it("multiplica valor diario vigente por días y redondea a 2 decimales", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [{ valor: "6666.666" }] }));

		// Act
		const resultado = await configuracionNominaService.calcularAuxilioPorDias(15);

		// Assert
		assert.deepEqual(resultado, { valor_auxilio: 99999.99 });
	});

	it("retorna 0 cuando no existe registro vigente de auxilio de transporte", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [] }));

		// Act
		const resultado = await configuracionNominaService.calcularAuxilioPorDias(15);

		// Assert
		assert.deepEqual(resultado, { valor_auxilio: 0 });
	});
});
