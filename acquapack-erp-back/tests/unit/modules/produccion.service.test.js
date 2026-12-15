const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { installPrismaMock } = require("../../helpers/prisma.mock");
const prisma = installPrismaMock();

const produccionService = require("../../../src/modules/produccion/produccion.service");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");
const { buildProduccionInput } = require("../../helpers/fixtures");

describe("ProduccionService - determinarTurnoPorHora", () => {
	const turnosMock = [
		{ id_turno: 1, nombre: "Diurno", horario: "06:00 - 18:00" },
		{ id_turno: 2, nombre: "Nocturno", horario: "18:00 - 06:00" },
	];

	it("selecciona turno Diurno desde las 06:15 hasta las 18:14 hora Colombia (UTC-5)", async (t) => {
		// Arrange
		t.mock.method(produccionService, "obtenerTurnos", async () => turnosMock);
		const inicioDiurno = new Date("2026-12-14T11:15:00.000Z"); // 06:15 Colombia
		const tardeColombia = new Date("2026-12-14T20:00:00.000Z"); // 15:00 Colombia (20:00 UTC)
		const finGabelaDiurno = new Date("2026-12-14T23:14:00.000Z"); // 18:14 Colombia

		// Act
		const turnoInicio = await produccionService.determinarTurnoPorHora(inicioDiurno);
		const turnoTarde = await produccionService.determinarTurnoPorHora(tardeColombia);
		const turnoGabela = await produccionService.determinarTurnoPorHora(finGabelaDiurno);

		// Assert
		assert.equal(turnoInicio.id_turno, 1);
		assert.equal(turnoInicio.fecha_turno, "2026-12-14");
		assert.equal(turnoTarde.id_turno, 1);
		assert.equal(turnoTarde.fecha_turno, "2026-12-14");
		assert.equal(turnoGabela.id_turno, 1);
		assert.equal(turnoGabela.fecha_turno, "2026-12-14");
	});

	it("selecciona turno Nocturno desde las 18:15 hasta las 06:14 hora Colombia y mantiene fecha_turno del día en que inició el turno", async (t) => {
		// Arrange
		t.mock.method(produccionService, "obtenerTurnos", async () => turnosMock);
		const inicioNocturno = new Date("2026-11-27T23:15:00.000Z"); // 27/11 18:15 Colombia -> jornada 27/11
		const nocheColombia = new Date("2026-11-28T03:00:00.000Z"); // 27/11 22:00 Colombia -> jornada 27/11
		const madrugadaColombia = new Date("2026-11-28T07:30:00.000Z"); // 28/11 02:30 Colombia -> jornada 27/11
		const finGabelaNocturno = new Date("2026-11-28T11:14:00.000Z"); // 28/11 06:14 Colombia -> jornada 27/11
		const cambioDeAnio = new Date("2027-01-01T08:00:00.000Z"); // 01/01/2027 03:00 Colombia -> jornada 2026-12-31

		// Act
		const turnoInicio = await produccionService.determinarTurnoPorHora(inicioNocturno);
		const turnoNoche = await produccionService.determinarTurnoPorHora(nocheColombia);
		const turnoMadrugada = await produccionService.determinarTurnoPorHora(madrugadaColombia);
		const turnoGabela = await produccionService.determinarTurnoPorHora(finGabelaNocturno);
		const turnoAnioNuevo = await produccionService.determinarTurnoPorHora(cambioDeAnio);

		// Assert
		assert.equal(turnoInicio.id_turno, 2);
		assert.equal(turnoInicio.fecha_turno, "2026-11-27");
		assert.equal(turnoNoche.id_turno, 2);
		assert.equal(turnoNoche.fecha_turno, "2026-11-27");
		assert.equal(turnoMadrugada.id_turno, 2);
		assert.equal(turnoMadrugada.fecha_turno, "2026-11-27");
		assert.equal(turnoGabela.id_turno, 2);
		assert.equal(turnoGabela.fecha_turno, "2026-11-27");
		assert.equal(turnoAnioNuevo.id_turno, 2);
		assert.equal(turnoAnioNuevo.fecha_turno, "2026-12-31");
	});

	it("retorna null si no existen turnos configurados", async (t) => {
		// Arrange
		t.mock.method(produccionService, "obtenerTurnos", async () => []);

		// Act
		const turno = await produccionService.determinarTurnoPorHora(
			new Date("2026-12-14T15:00:00.000Z")
		);

		// Assert
		assert.equal(turno, null);
	});
});

describe("ProduccionService - crearProduccion", () => {
	const turnosTabla = [
		{ id_turno: 1, nombre: "Diurno", horario: "06:00 - 18:00" },
		{ id_turno: 2, nombre: "Nocturno", horario: "18:00 - 06:00" },
	];

	it("valida producto, máquina, usuario, turno y medidas, inserta y confirma transacción", async (t) => {
		// Arrange
		const datosProduccion = buildProduccionInput({
			fecha_hora: "2026-12-14T15:00:00.000Z", // 10:00 Colombia -> Diurno (1)
		});
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("FROM public.producto")) return { rows: [{ id_producto: 12 }] };
			if (sql.includes("FROM public.maquinas")) return { rows: [{ id_maquina: 3 }] };
			if (sql.includes("FROM public.usuarios")) return { rows: [{ id_usuarios: 7 }] };
			if (sql.includes("FROM public.turno")) return { rows: turnosTabla };
			if (sql.includes("INSERT INTO public.produccion (")) return { rows: [{ id_produccion: 500 }] };
			if (sql.includes("FROM public.medida")) return { rows: [{ id_medida: 5 }] };
			return { rows: [] };
		});
		t.mock.method(produccionService, "obtenerProduccionPorId", async (id) => ({
			id_produccion: id,
			medidas: datosProduccion.medidas,
		}));

		// Act
		const creada = await produccionService.crearProduccion(datosProduccion);

		// Assert
		assert.equal(creada.id_produccion, 500);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
		assert.equal(client.released, 1);
		const insertProduccion = client.calls.find((c) =>
			c.sql.includes("INSERT INTO public.produccion (")
		);
		assert.equal(insertProduccion.params[3], 1);
		assert.equal(insertProduccion.params[5], "2026-12-14");
		const insertsMedida = client.calls.filter((c) =>
			c.sql.includes("INSERT INTO public.produccion_medida")
		);
		assert.equal(insertsMedida.length, 2);
	});

	it("asigna turno Nocturno y fecha_turno del día anterior en madrugada (28/11 02:30 CO -> 2026-11-27)", async (t) => {
		// Arrange
		const datosProduccion = buildProduccionInput({
			id_turno: 1, // Turno diurno vencido de una tablet abierta desde la tarde
			fecha_hora: "2026-11-28T07:30:00.000Z", // 28/11 02:30 Colombia -> Nocturno (2), jornada 2026-11-27
		});
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("FROM public.producto")) return { rows: [{ id_producto: 12 }] };
			if (sql.includes("FROM public.maquinas")) return { rows: [{ id_maquina: 3 }] };
			if (sql.includes("FROM public.usuarios")) return { rows: [{ id_usuarios: 7 }] };
			if (sql.includes("FROM public.turno")) return { rows: turnosTabla };
			if (sql.includes("INSERT INTO public.produccion (")) return { rows: [{ id_produccion: 501 }] };
			if (sql.includes("FROM public.medida")) return { rows: [{ id_medida: 5 }] };
			return { rows: [] };
		});
		t.mock.method(produccionService, "obtenerProduccionPorId", async (id) => ({
			id_produccion: id,
			id_turno: 2,
			fecha_turno: "2026-11-27",
		}));

		// Act
		const creada = await produccionService.crearProduccion(datosProduccion);

		// Assert
		assert.equal(creada.id_produccion, 501);
		const insertProduccion = client.calls.find((c) =>
			c.sql.includes("INSERT INTO public.produccion (")
		);
		assert.equal(insertProduccion.params[3], 2);
		assert.equal(insertProduccion.params[5], "2026-11-27");
	});

	it("hace ROLLBACK si el producto indicado no existe", async (t) => {
		// Arrange
		const datosProduccion = buildProduccionInput({ id_producto: 9999 });
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("FROM public.producto")) return { rows: [] };
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => produccionService.crearProduccion(datosProduccion),
			/El producto seleccionado no existe/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});
});

describe("ProduccionService - paros con Prisma y reportes por referencia", () => {
	it("crearParo delega a prisma.tbl_paros.create con id_maquina entero y horas parseadas", async (t) => {
		// Arrange
		let capturedArgs = null;
		t.mock.method(prisma.tbl_paros, "create", async (args) => {
			capturedArgs = args;
			return { id_paro: 14, id_maquina: args.data.id_maquina, motivo: args.data.motivo };
		});

		// Act
		const paro = await produccionService.crearParo({
			id_maquina: "3",
			motivo: "Mantenimiento preventivo",
			hora_paro: "08:30",
			hora_fin_paro: "09:15",
		});

		// Assert
		assert.equal(paro.id_paro, 14);
		assert.equal(capturedArgs.data.id_maquina, 3);
		assert.equal(capturedArgs.data.motivo, "Mantenimiento preventivo");
		assert.equal(capturedArgs.data.hora_paro.getHours(), 8);
		assert.equal(capturedArgs.data.hora_paro.getMinutes(), 30);
		assert.equal(capturedArgs.data.hora_fin_paro.getHours(), 9);
		assert.equal(capturedArgs.data.hora_fin_paro.getMinutes(), 15);
	});

	it("obtenerParosFiltrados aplica filtros de tipo de máquina y fechas en Prisma", async (t) => {
		// Arrange
		let capturedWhere = null;
		t.mock.method(prisma.tbl_paros, "findMany", async (args) => {
			capturedWhere = args.where;
			return [{ id_paro: 1 }, { id_paro: 2 }];
		});
		t.mock.method(prisma.tbl_paros, "count", async () => 12);

		// Act
		const resultado = await produccionService.obtenerParosFiltrados(
			{
				id_tipo_maquina: "2",
				fecha_desde: "2026-12-01",
				fecha_hasta: "2026-12-12",
			},
			2,
			5
		);

		// Assert
		assert.deepEqual(capturedWhere.maquinas, { id_tipo_maquina: 2 });
		assert.equal(capturedWhere.fecha_paro.gte.toISOString(), "2026-12-01T00:00:00.000Z");
		assert.equal(capturedWhere.fecha_paro.lte.toISOString(), "2026-12-12T23:59:59.999Z");
		assert.deepEqual(resultado.paginacion, {
			paginaActual: 2,
			totalPaginas: 3,
			totalRegistros: 12,
			limite: 5,
			hasNextPage: true,
			hasPrevPage: true,
		});
	});

	it("obtenerInformeProduccionPorReferencia exige id_tipo_maquina válido", async () => {
		// Arrange
		const filtrosInvalidos = { id_tipo_maquina: "abc" };

		// Act & Assert
		await assert.rejects(
			() => produccionService.obtenerInformeProduccionPorReferencia(filtrosInvalidos),
			/El tipo de máquina es requerido para generar el informe/
		);
	});

	it("obtenerInformeProduccionPorReferencia agrega totales generales y filtra por fecha_turno", async (t) => {
		// Arrange
		let capturedSql = "";
		mockPoolQuery(t, async (sql) => {
			capturedSql = sql;
			return {
				rows: [
					{
						id_producto: 1,
						producto_nombre: "Tubería 1/2",
						producto_codigo: "T-01",
						total_registros: "3",
						total_kilos: "150.5",
						total_metros: "400",
					},
					{
						id_producto: 2,
						producto_nombre: "Tubería 3/4",
						producto_codigo: "T-02",
						total_registros: "2",
						total_kilos: "49.5",
						total_metros: "250.25",
					},
				],
			};
		});

		// Act
		const resultado = await produccionService.obtenerInformeProduccionPorReferencia({
			id_tipo_maquina: "4",
			fecha_desde: "2026-11-27",
			fecha_hasta: "2026-11-27",
		});

		// Assert
		assert.match(capturedSql, /p\.fecha_turno >= \$2::date/);
		assert.match(capturedSql, /p\.fecha_turno <= \$3::date/);
		assert.equal(resultado.informe.length, 2);
		assert.deepEqual(resultado.totales, {
			totalKilos: 200,
			totalMetros: 650.25,
			totalRegistros: 5,
		});
	});
});
