const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ausentismoService = require("../../../src/modules/ausentismo/ausentismo.service");
const {
	crearAusentismo: crearAusentismoController,
	obtenerMotivos: obtenerMotivosController,
} = require("../../../src/modules/ausentismo/ausentismo.controller");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

const PDF_VALIDO_BUFFER = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n", "ascii");

function conDirectorioTemporal(t) {
	const dirAnterior = process.env.DOCUMENTOS_DIR;
	const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "aqp-ausentismo-test-"));
	process.env.DOCUMENTOS_DIR = tmpDir;
	t.after(() => {
		if (dirAnterior === undefined) {
			delete process.env.DOCUMENTOS_DIR;
		} else {
			process.env.DOCUMENTOS_DIR = dirAnterior;
		}
		fs.rmSync(tmpDir, { recursive: true, force: true });
	});
	return tmpDir;
}

describe("AusentismoService - catálogo de motivos", () => {
	it("crearMotivo rechaza nombres vacíos o duplicados (400 y 409)", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [{ id_motivo_ausentismo: 1 }] }));

		// Act & Assert
		await assert.rejects(
			() => ausentismoService.crearMotivo({ nombre: "   " }),
			(err) => err.statusCode === 400
		);
		await assert.rejects(
			() => ausentismoService.crearMotivo({ nombre: "Permisos" }),
			(err) => err.statusCode === 409
		);
	});

	it("eliminarMotivo devuelve 409 cuando el motivo ya tiene ausentismos asociados (FK 23503)", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => {
			const fkErr = new Error("violates foreign key constraint");
			fkErr.code = "23503";
			throw fkErr;
		});

		// Act & Assert
		await assert.rejects(
			() => ausentismoService.eliminarMotivo(2),
			(err) => err.statusCode === 409 && err.message.includes("ausentismos registrados")
		);
	});

	it("obtenerMotivos con incluirInactivos=false filtra solo motivos activos", async (t) => {
		// Arrange
		const { calls } = mockPoolQuery(t, async () => ({
			rows: [{ id_motivo_ausentismo: 1, nombre: "Permisos", activo: true }],
		}));

		// Act
		const motivos = await ausentismoService.obtenerMotivos({ incluirInactivos: false });

		// Assert
		assert.equal(motivos.length, 1);
		assert.match(calls[0].sql, /WHERE activo = true/);
	});
});

describe("AusentismoService - registro, consulta y eliminación", () => {
	it("crearAusentismo rechaza fecha_hasta anterior a fecha_desde y archivos que no sean PDF real", async () => {
		// Arrange
		const archivoFalso = {
			originalname: "falso.pdf",
			mimetype: "application/pdf",
			buffer: Buffer.from("NOT_A_PDF_FILE"),
		};

		// Act & Assert
		await assert.rejects(
			() =>
				ausentismoService.crearAusentismo({
					idUsuario: 7,
					idMotivoAusentismo: 1,
					fechaDesde: "2026-05-10",
					fechaHasta: "2026-05-08",
				}),
			(err) => err.statusCode === 400 && err.message.includes("anterior")
		);

		await assert.rejects(
			() =>
				ausentismoService.crearAusentismo({
					idUsuario: 7,
					idMotivoAusentismo: 1,
					fechaDesde: "2026-05-10",
					fechaHasta: "2026-05-10",
					archivos: [archivoFalso],
				}),
			(err) => err.statusCode === 400 && err.message.includes("PDF válido")
		);

		await assert.rejects(
			() =>
				ausentismoService.crearAusentismo({
					idUsuario: 7,
					idMotivoAusentismo: 1,
					fechaDesde: "2026-12-15",
					fechaHasta: "2026-12-15",
					incluyeHoras: true,
					horaDesde: "10:00",
					horaHasta: "08:30",
				}),
			(err) => err.statusCode === 400 && err.message.includes("posteriores")
		);
	});

	it("crearAusentismo acepta ausentismos con hora exacta (mismo día o cruzando de un día a otro)", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({
			rows: [{ id_motivo_ausentismo: 3, nombre: "Permisos", activo: true }],
		}));
		let paramsInsert = null;
		const { client } = mockPoolTransaction(t, async (sql, params) => {
			if (sql.includes("INSERT INTO public.tbl_ausentismos")) {
				paramsInsert = params;
				return {
					rows: [
						{
							id_ausentismo: 61,
							id_usuario: params[0],
							id_motivo_ausentismo: params[1],
							fecha_desde: params[2],
							fecha_hasta: params[3],
							incluye_horas: params[4],
							hora_desde: "08:00",
							hora_hasta: "17:00",
							dias: null,
							duracion_minutos: 1980,
							observaciones: params[7],
							fecha_registro: "2026-12-31T16:25:00.000Z",
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const resultado = await ausentismoService.crearAusentismo({
			idUsuario: 15,
			idMotivoAusentismo: 3,
			fechaDesde: "2026-12-15",
			fechaHasta: "2026-12-16",
			incluyeHoras: "true",
			horaDesde: "08:00",
			horaHasta: "17:00",
			observaciones: "Día completo + hasta las 5pm",
		});

		// Assert
		assert.equal(resultado.id_ausentismo, 61);
		assert.equal(resultado.incluye_horas, true);
		assert.equal(resultado.duracion_minutos, 1980);
		assert.equal(paramsInsert[4], true);
		assert.equal(paramsInsert[5], "08:00:00");
		assert.equal(paramsInsert[6], "17:00:00");
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
	});

	it("crearAusentismo guarda el registro y múltiples PDFs en disco y BD dentro de una transacción", async (t) => {
		// Arrange
		const tmpDir = conDirectorioTemporal(t);
		mockPoolQuery(t, async () => ({
			rows: [{ id_motivo_ausentismo: 2, nombre: "Enfermedad común", activo: true }],
		}));

		const rutasGuardadas = [];
		let docSeq = 10;
		const { client } = mockPoolTransaction(t, async (sql, params) => {
			if (sql.includes("INSERT INTO public.tbl_ausentismos")) {
				return {
					rows: [
						{
							id_ausentismo: 44,
							id_usuario: params[0],
							id_motivo_ausentismo: params[1],
							fecha_desde: params[2],
							fecha_hasta: params[3],
							dias: 3,
							observaciones: params[4],
							fecha_registro: "2026-12-31T16:00:00.000Z",
						},
					],
				};
			}
			if (sql.includes("INSERT INTO public.tbl_ausentismo_documentos")) {
				rutasGuardadas.push(params[2]);
				docSeq += 1;
				return {
					rows: [
						{
							id_documento_ausentismo: docSeq,
							id_ausentismo: params[0],
							nombre_original: params[1],
							mime_type: params[3],
							tamano_bytes: params[4],
							fecha_subida: "2026-12-31T16:00:00.000Z",
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const resultado = await ausentismoService.crearAusentismo({
			idUsuario: 15,
			idMotivoAusentismo: 2,
			fechaDesde: "2026-12-28",
			fechaHasta: "2026-12-30",
			observaciones: "Incapacidad EPS + soporte",
			archivos: [
				{
					originalname: "incapacidad.pdf",
					mimetype: "application/pdf",
					buffer: PDF_VALIDO_BUFFER,
				},
				{
					originalname: "historia.pdf",
					mimetype: "application/pdf",
					buffer: PDF_VALIDO_BUFFER,
				},
			],
		});

		// Assert
		assert.equal(resultado.id_ausentismo, 44);
		assert.equal(resultado.motivo_nombre, "Enfermedad común");
		assert.equal(resultado.documentos.length, 2);
		assert.equal(rutasGuardadas.length, 2);
		for (const rel of rutasGuardadas) {
			assert.equal(fs.existsSync(path.join(tmpDir, rel)), true);
		}
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
	});

	it("crearAusentismo limpia los archivos PDF escritos en disco si ocurre rollback", async (t) => {
		// Arrange
		const tmpDir = conDirectorioTemporal(t);
		mockPoolQuery(t, async () => ({
			rows: [{ id_motivo_ausentismo: 1, nombre: "Permisos", activo: true }],
		}));
		let rutaEscrita = null;
		const { client } = mockPoolTransaction(t, async (sql, params) => {
			if (sql.includes("INSERT INTO public.tbl_ausentismos")) {
				return {
					rows: [{ id_ausentismo: 50, id_usuario: 9, id_motivo_ausentismo: 1 }],
				};
			}
			if (sql.includes("INSERT INTO public.tbl_ausentismo_documentos")) {
				rutaEscrita = params[2];
				throw new Error("fallo simulado de BD");
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() =>
				ausentismoService.crearAusentismo({
					idUsuario: 9,
					idMotivoAusentismo: 1,
					fechaDesde: "2026-12-31",
					fechaHasta: "2026-12-31",
					archivos: [
						{
							originalname: "soporte.pdf",
							mimetype: "application/pdf",
							buffer: PDF_VALIDO_BUFFER,
						},
					],
				}),
			/fallo simulado/
		);
		assert.ok(rutaEscrita);
		assert.equal(fs.existsSync(path.join(tmpDir, rutaEscrita)), false);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
	});

	it("obtenerAusentismos aplica filtros de búsqueda, motivo y rango de fechas", async (t) => {
		// Arrange
		const { calls } = mockPoolQuery(t, async () => ({ rows: [] }));

		// Act
		await ausentismoService.obtenerAusentismos({
			busqueda: "Miguel",
			idMotivo: "2",
			fechaDesde: "2026-12-01",
			fechaHasta: "2026-12-31",
		});

		// Assert
		assert.equal(calls.length, 1);
		assert.deepEqual(calls[0].params, ["%Miguel%", 2, "2026-12-01", "2026-12-31"]);
		assert.match(calls[0].sql, /a\.fecha_hasta >= \$3::date/);
		assert.match(calls[0].sql, /a\.fecha_desde <= \$4::date/);
	});

	it("eliminarAusentismo borra el registro y elimina físicamente todos sus PDFs", async (t) => {
		// Arrange
		const tmpDir = conDirectorioTemporal(t);
		const rel1 = "ausentismos/15/doc1.pdf";
		const rel2 = "ausentismos/15/doc2.pdf";
		fs.mkdirSync(path.join(tmpDir, "ausentismos", "15"), { recursive: true });
		fs.writeFileSync(path.join(tmpDir, rel1), PDF_VALIDO_BUFFER);
		fs.writeFileSync(path.join(tmpDir, rel2), PDF_VALIDO_BUFFER);

		mockPoolTransaction(t, async (sql) => {
			if (sql.includes("FROM public.tbl_ausentismo_documentos")) {
				return { rows: [{ ruta_archivo: rel1 }, { ruta_archivo: rel2 }] };
			}
			if (sql.includes("DELETE FROM public.tbl_ausentismos")) {
				return { rows: [{ id_ausentismo: 99 }] };
			}
			return { rows: [] };
		});

		// Act
		const resultado = await ausentismoService.eliminarAusentismo(99);

		// Assert
		assert.deepEqual(resultado, { id_ausentismo: 99, documentos_eliminados: 2 });
		assert.equal(fs.existsSync(path.join(tmpDir, rel1)), false);
		assert.equal(fs.existsSync(path.join(tmpDir, rel2)), false);
	});
});

describe("AusentismoController - seguridad de identidad", () => {
	it("crearAusentismo usa siempre req.user.id_usuarios ignorando cualquier id_usuario del body", async (t) => {
		// Arrange
		let idRecibido = null;
		const original = ausentismoService.crearAusentismo;
		ausentismoService.crearAusentismo = async (payload) => {
			idRecibido = payload.idUsuario;
			return { id_ausentismo: 1, id_usuario: payload.idUsuario, documentos: [] };
		};
		t.after(() => {
			ausentismoService.crearAusentismo = original;
		});

		const req = createMockReq({
			user: { id_usuarios: 77, id: 77 },
			body: {
				id_usuario: 999,
				id_motivo_ausentismo: "1",
				fecha_desde: "2026-12-31",
				fecha_hasta: "2026-12-31",
			},
			files: [],
		});
		const res = createMockRes();

		// Act
		await crearAusentismoController(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(idRecibido, 77);
	});

	it("obtenerMotivos no devuelve inactivos si el usuario solo tiene permiso registrar", async (t) => {
		// Arrange
		let incluirInactivosRecibido = null;
		const original = ausentismoService.obtenerMotivos;
		ausentismoService.obtenerMotivos = async (opts) => {
			incluirInactivosRecibido = opts.incluirInactivos;
			return [];
		};
		t.after(() => {
			ausentismoService.obtenerMotivos = original;
		});

		const req = createMockReq({
			user: { id_usuarios: 12, roles: [{ id_rol: 8, nombre_rol: "Operario" }] },
			query: { incluir_inactivos: "1" },
		});
		req._permisosInfo = {
			es_super_admin: false,
			permisosSet: new Set(["gestion_humana.ausentismo.registrar"]),
		};
		const res = createMockRes();

		// Act
		await obtenerMotivosController(req, res);

		// Assert
		assert.equal(res.statusCode, 200);
		assert.equal(incluirInactivosRecibido, false);
	});
});
