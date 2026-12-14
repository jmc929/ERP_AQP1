const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const usuariosDocumentosService = require("../../../src/modules/usuarios/usuarios-documentos.service");
const configuracionUsuariosService = require("../../../src/modules/configuracion-usuarios/configuracion-usuarios.service");
const storage = require("../../../src/common/storage/documentos.storage");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");

describe("UsuariosDocumentosService - evaluarAlertasExpediente (reglas por etapa y vigencia)", () => {
	const catalogoBase = [
		{
			id_tipo_documento: 1,
			codigo: "afiliacion_eps",
			nombre: "Afiliación a EPS",
			etapa: "INGRESO",
			obligatorio: true,
			permite_multiples: false,
			vigencia_meses: null,
			prioridad_alerta: "alta",
			activo: true,
		},
		{
			id_tipo_documento: 2,
			codigo: "examen_medico_periodico",
			nombre: "Examen médico periódico",
			etapa: "VIGENCIA",
			obligatorio: true,
			permite_multiples: true,
			vigencia_meses: 12,
			prioridad_alerta: "alta",
			activo: true,
		},
		{
			id_tipo_documento: 3,
			codigo: "cesantias",
			nombre: "Cesantías (anual)",
			etapa: "VIGENCIA",
			obligatorio: false,
			permite_multiples: true,
			vigencia_meses: 12,
			prioridad_alerta: "media",
			activo: true,
		},
		{
			id_tipo_documento: 4,
			codigo: "examen_medico_egreso",
			nombre: "Examen médico de egreso",
			etapa: "EGRESO",
			obligatorio: true,
			permite_multiples: false,
			vigencia_meses: null,
			prioridad_alerta: "alta",
			activo: true,
		},
		{
			id_tipo_documento: 5,
			codigo: "paz_y_salvo",
			nombre: "Paz y salvo",
			etapa: "EGRESO",
			obligatorio: true,
			permite_multiples: false,
			vigencia_meses: null,
			prioridad_alerta: "alta",
			activo: true,
		},
	];

	it("usuario activo recién ingresado solo alerta documentos de INGRESO sin exigir EGRESO ni examen periódico prematuro", () => {
		// Arrange
		const usuarios = [
			{
				id_usuarios: 10,
				documento: "1010",
				nombre: "Laura",
				apellido: "Gómez",
				dia_ingreso: "2026-10-01",
				fecha_egreso: null,
				estado_nombre: "Activo",
			},
		];

		// Act
		const alertas = usuariosDocumentosService.evaluarAlertasExpediente({
			usuarios,
			tipos: catalogoBase,
			documentos: [],
			hoy: "2026-12-14",
		});

		// Assert
		assert.equal(alertas.length, 1);
		assert.equal(alertas[0].en_egreso, false);
		assert.deepEqual(
			alertas[0].pendientes.map((p) => p.tipo),
			["afiliacion_eps"]
		);
	});

	it("alerta cuando un registro migrado tiene fecha pero falta adjuntar archivo soporte", () => {
		// Arrange
		const usuarios = [
			{
				id_usuarios: 11,
				documento: "1011",
				nombre: "Carlos",
				apellido: "Díaz",
				dia_ingreso: "2026-11-01",
				fecha_egreso: null,
				estado_nombre: "Activo",
			},
		];
		const documentos = [
			{
				id_documento: 100,
				id_usuarios: 11,
				id_tipo_documento: 1,
				ruta_archivo: null,
				fecha_documento: "2026-11-01",
				es_vigente: true,
			},
		];

		// Act
		const alertas = usuariosDocumentosService.evaluarAlertasExpediente({
			usuarios,
			tipos: catalogoBase,
			documentos,
			hoy: "2026-12-14",
		});

		// Assert
		assert.equal(alertas.length, 1);
		assert.equal(alertas[0].pendientes[0].categoria, "sin_archivo");
		assert.match(alertas[0].pendientes[0].mensaje, /Falta adjuntar archivo: Afiliación a EPS/);
	});

	it("alerta examen periódico próximo a vencer (media) y vencido (alta) según el registro más reciente del historial", () => {
		// Arrange
		const usuarios = [
			{
				id_usuarios: 12,
				documento: "1012",
				nombre: "Marta",
				apellido: "Vega",
				dia_ingreso: "2024-01-10",
				fecha_egreso: null,
				estado_nombre: "Activo",
			},
			{
				id_usuarios: 13,
				documento: "1013",
				nombre: "Jorge",
				apellido: "Paz",
				dia_ingreso: "2024-01-10",
				fecha_egreso: null,
				estado_nombre: "Activo",
			},
		];
		const documentos = [
			{ id_documento: 1, id_usuarios: 12, id_tipo_documento: 1, ruta_archivo: "u/12/eps.pdf", es_vigente: true },
			// Registro viejo vencido + registro reciente próximo a vencer en 15 días (2026-12-29)
			{ id_documento: 2, id_usuarios: 12, id_tipo_documento: 2, ruta_archivo: "u/12/e1.pdf", fecha_documento: "2024-12-29", es_vigente: true },
			{ id_documento: 3, id_usuarios: 12, id_tipo_documento: 2, ruta_archivo: "u/12/e2.pdf", fecha_documento: "2025-12-29", es_vigente: true },
			{ id_documento: 4, id_usuarios: 13, id_tipo_documento: 1, ruta_archivo: "u/13/eps.pdf", es_vigente: true },
			// Examen vencido en 2026-11-01
			{ id_documento: 5, id_usuarios: 13, id_tipo_documento: 2, ruta_archivo: "u/13/e1.pdf", fecha_documento: "2025-11-01", es_vigente: true },
		];

		// Act
		const alertas = usuariosDocumentosService.evaluarAlertasExpediente({
			usuarios,
			tipos: catalogoBase,
			documentos,
			hoy: "2026-12-14",
		});

		// Assert
		assert.equal(alertas.length, 2);
		assert.equal(alertas[0].id_usuarios, 12);
		assert.equal(alertas[0].pendientes[0].categoria, "por_vencer");
		assert.equal(alertas[0].pendientes[0].prioridad, "media");

		assert.equal(alertas[1].id_usuarios, 13);
		assert.equal(alertas[1].pendientes[0].categoria, "vencido");
		assert.equal(alertas[1].pendientes[0].prioridad, "alta");
	});

	it("usuario inactivo solo evalúa documentos de EGRESO y no muestra pendientes de INGRESO", () => {
		// Arrange
		const usuarios = [
			{
				id_usuarios: 14,
				documento: "1014",
				nombre: "Sofía",
				apellido: "Luna",
				dia_ingreso: "2024-01-10",
				fecha_egreso: "2026-12-10",
				estado_nombre: "Inactivo",
			},
		];
		const documentos = [
			{ id_documento: 10, id_usuarios: 14, id_tipo_documento: 4, ruta_archivo: "u/14/egreso.pdf", es_vigente: true },
		];

		// Act
		const alertas = usuariosDocumentosService.evaluarAlertasExpediente({
			usuarios,
			tipos: catalogoBase,
			documentos,
			hoy: "2026-12-14",
		});

		// Assert
		assert.equal(alertas.length, 1);
		assert.equal(alertas[0].en_egreso, true);
		assert.deepEqual(
			alertas[0].pendientes.map((p) => p.tipo),
			["paz_y_salvo"]
		);
		assert.equal(alertas[0].pendientes[0].etapa, "EGRESO");
	});
});

describe("UsuariosDocumentosService - expediente y registro transaccional", () => {
	it("obtenerExpedienteUsuario oculta la etapa EGRESO para usuarios activos y la muestra en usuarios inactivos", async (t) => {
		// Arrange
		const tipos = [
			{ id_tipo_documento: 1, codigo: "afiliacion_eps", nombre: "Afiliación EPS", etapa: "INGRESO", obligatorio: true, permite_multiples: false, requiere_fecha: true, vigencia_meses: null, prioridad_alerta: "alta", activo: true, orden: 10 },
			{ id_tipo_documento: 2, codigo: "cesantias", nombre: "Cesantías", etapa: "VIGENCIA", obligatorio: false, permite_multiples: true, requiere_fecha: true, vigencia_meses: 12, prioridad_alerta: "media", activo: true, orden: 20 },
			{ id_tipo_documento: 3, codigo: "paz_y_salvo", nombre: "Paz y salvo", etapa: "EGRESO", obligatorio: true, permite_multiples: false, requiere_fecha: true, vigencia_meses: null, prioridad_alerta: "alta", activo: true, orden: 30 },
		];

		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.usuarios u")) {
				return {
					rows: [
						{
							id_usuarios: 5,
							documento: "999",
							nombre: "Andrés",
							apellido: "Mora",
							estado_nombre: "Activo",
							fecha_egreso: null,
							eps_nombre: "Sura",
						},
					],
				};
			}
			if (sql.includes("FROM public.tbl_tipo_documento_usuario")) return { rows: tipos };
			return { rows: [] };
		});

		// Act
		const expActivo = await usuariosDocumentosService.obtenerExpedienteUsuario(5);

		// Assert
		assert.equal(expActivo.en_egreso, false);
		assert.equal(expActivo.etapas.INGRESO.length, 1);
		assert.equal(expActivo.etapas.INGRESO[0].entidad_asociada, "Sura");
		assert.equal(expActivo.etapas.VIGENCIA.length, 1);
		assert.equal(expActivo.etapas.EGRESO.length, 0);
	});

	it("registrarDocumentoUsuario marca es_vigente=false en anteriores si permite_multiples=false y calcula fecha_vencimiento en periódicos", async (t) => {
		// Arrange
		const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "acq-docs-test-"));
		const prevDir = process.env.DOCUMENTOS_DIR;
		process.env.DOCUMENTOS_DIR = tmpDir;

		try {
			const { client } = mockPoolTransaction(t, async (sql) => {
				if (sql.includes("SELECT id_usuarios FROM public.usuarios")) return { rows: [{ id_usuarios: 7 }] };
				if (sql.includes("FROM public.tbl_tipo_documento_usuario")) {
					return {
						rows: [
							{
								id_tipo_documento: 2,
								nombre: "Examen médico periódico",
								permite_multiples: true,
								vigencia_meses: 12,
								activo: true,
							},
						],
					};
				}
				if (sql.includes("INSERT INTO public.tbl_usuario_documentos")) {
					return { rows: [{ id_documento: 88, id_usuarios: 7, id_tipo_documento: 2 }] };
				}
				return { rows: [] };
			});

			// Act
			const doc = await usuariosDocumentosService.registrarDocumentoUsuario(
				7,
				{
					id_tipo_documento: 2,
					fecha_documento: "2026-06-15",
					periodo: "2026",
					observaciones: "Apto sin restricciones",
				},
				{
					buffer: Buffer.from("%PDF-1.4 test"),
					originalname: "examen_2026.pdf",
					mimetype: "application/pdf",
				},
				1
			);

			// Assert
			assert.equal(doc.id_documento, 88);
			const updatePrev = client.calls.find((c) => c.sql.includes("SET es_vigente = false"));
			assert.equal(updatePrev, undefined); // permite_multiples=true conserva historial vigente
			const insertCall = client.calls.find((c) => c.sql.includes("INSERT INTO public.tbl_usuario_documentos"));
			assert.equal(insertCall.params[6], "2026-06-15");
			assert.equal(insertCall.params[7], "2027-06-15"); // +12 meses calculado automáticamente
			assert.equal(insertCall.params[8], "2026");
			assert.equal(client.hasTransactionCommand("COMMIT"), true);
			assert.equal(client.released, 1);
		} finally {
			if (prevDir === undefined) delete process.env.DOCUMENTOS_DIR;
			else process.env.DOCUMENTOS_DIR = prevDir;
			fs.rmSync(tmpDir, { recursive: true, force: true });
		}
	});
});

describe("ConfiguracionUsuariosService - CRUD tipos de documento de usuario", () => {
	it("crearTipoDocumentoUsuario normaliza código automáticamente y valida etapa", async (t) => {
		// Arrange
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.includes("SELECT id_tipo_documento")) return { rows: [] };
			return {
				rows: [
					{
						id_tipo_documento: 99,
						codigo: "certificado_alturas",
						nombre: "Certificado de Alturas",
						etapa: "VIGENCIA",
						obligatorio: true,
						permite_multiples: true,
						requiere_fecha: true,
						vigencia_meses: 12,
						prioridad_alerta: "alta",
						activo: true,
						orden: 50,
					},
				],
			};
		});

		// Act
		const creado = await configuracionUsuariosService.crearTipoDocumentoUsuario({
			nombre: "Certificado de Alturas",
			etapa: "VIGENCIA",
			permite_multiples: true,
			requiere_fecha: true,
			vigencia_meses: 12,
			prioridad_alerta: "alta",
			orden: 50,
		});

		// Assert
		assert.equal(creado.codigo, "certificado_alturas");
		const insertCall = calls.find((c) => c.sql.includes("INSERT INTO public.tbl_tipo_documento_usuario"));
		assert.equal(insertCall.params[0], "certificado_de_alturas");
	});

	it("eliminarTipoDocumentoUsuario bloquea borrado si existen documentos asociados", async (t) => {
		// Arrange
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("COUNT(*)")) return { rows: [{ total: 4 }] };
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => configuracionUsuariosService.eliminarTipoDocumentoUsuario(10),
			/tiene archivos o registros asociados/
		);
	});
});

describe("documentos.storage - seguridad de rutas y MIME", () => {
	it("bloquea path traversal y rechaza tipos MIME no permitidos", () => {
		// Arrange & Act & Assert
		assert.throws(() => storage.resolverRutaArchivoSegura("../../etc/passwd"), /no permitido/);
		assert.equal(storage.isAllowedFile({ mimetype: "application/pdf", originalname: "doc.pdf" }), true);
		assert.equal(storage.isAllowedFile({ mimetype: "image/jpeg", originalname: "foto.jpg" }), true);
		assert.equal(storage.isAllowedFile({ mimetype: "text/html", originalname: "xss.html" }), false);
	});
});
