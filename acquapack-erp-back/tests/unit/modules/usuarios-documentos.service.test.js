const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const usuariosService = require("../../../src/modules/usuarios/usuarios.service");
const usuariosDocumentosService = require("../../../src/modules/usuarios/usuarios-documentos.service");
const configuracionUsuariosService = require("../../../src/modules/configuracion-usuarios/configuracion-usuarios.service");
const storage = require("../../../src/common/storage/documentos.storage");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");

function withTempDocsDir(fn) {
	return async (t) => {
		const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "acq-docs-test-"));
		const prevDir = process.env.DOCUMENTOS_DIR;
		process.env.DOCUMENTOS_DIR = tmpDir;
		try {
			await fn(t, tmpDir);
		} finally {
			if (prevDir === undefined) delete process.env.DOCUMENTOS_DIR;
			else process.env.DOCUMENTOS_DIR = prevDir;
			fs.rmSync(tmpDir, { recursive: true, force: true });
		}
	};
}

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
			{ id_documento: 2, id_usuarios: 12, id_tipo_documento: 2, ruta_archivo: "u/12/e1.pdf", fecha_documento: "2024-12-29", es_vigente: true },
			{ id_documento: 3, id_usuarios: 12, id_tipo_documento: 2, ruta_archivo: "u/12/e2.pdf", fecha_documento: "2025-12-29", es_vigente: true },
			{ id_documento: 4, id_usuarios: 13, id_tipo_documento: 1, ruta_archivo: "u/13/eps.pdf", es_vigente: true },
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

	it("usuario activo con más de 1 año sin primer examen periódico recibe alerta de vencido", () => {
		// Arrange
		const usuarios = [
			{
				id_usuarios: 20,
				documento: "2020",
				nombre: "Raúl",
				apellido: "Castro",
				dia_ingreso: "2025-05-01",
				fecha_egreso: null,
				estado_nombre: "Activo",
			},
		];
		const documentos = [
			{ id_documento: 1, id_usuarios: 20, id_tipo_documento: 1, ruta_archivo: "u/20/eps.pdf", es_vigente: true },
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
		assert.equal(alertas[0].pendientes[0].tipo, "examen_medico_periodico");
		assert.equal(alertas[0].pendientes[0].categoria, "vencido");
		assert.equal(alertas[0].pendientes[0].prioridad, "alta");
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

describe("UsuariosDocumentosService - expediente, CRUD documental y archivos", () => {
	const tiposMock = [
		{ id_tipo_documento: 1, codigo: "afiliacion_eps", nombre: "Afiliación EPS", etapa: "INGRESO", obligatorio: true, permite_multiples: false, requiere_fecha: true, vigencia_meses: null, prioridad_alerta: "alta", activo: true, orden: 10 },
		{ id_tipo_documento: 2, codigo: "cesantias", nombre: "Cesantías", etapa: "VIGENCIA", obligatorio: false, permite_multiples: true, requiere_fecha: true, vigencia_meses: 12, prioridad_alerta: "media", activo: true, orden: 20 },
		{ id_tipo_documento: 3, codigo: "paz_y_salvo", nombre: "Paz y salvo", etapa: "EGRESO", obligatorio: true, permite_multiples: false, requiere_fecha: true, vigencia_meses: null, prioridad_alerta: "alta", activo: true, orden: 30 },
	];

	it("obtenerExpedienteUsuario oculta la etapa EGRESO para usuarios activos", async (t) => {
		// Arrange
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
			if (sql.includes("FROM public.tbl_tipo_documento_usuario")) return { rows: tiposMock };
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

	it("obtenerExpedienteUsuario habilita la etapa EGRESO y calcula resumen sobre EGRESO cuando el usuario está inactivo", async (t) => {
		// Arrange
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.usuarios u")) {
				return {
					rows: [
						{
							id_usuarios: 6,
							documento: "888",
							nombre: "Elena",
							apellido: "Toro",
							estado_nombre: "Inactivo",
							fecha_egreso: "2026-12-01",
						},
					],
				};
			}
			if (sql.includes("FROM public.tbl_tipo_documento_usuario")) return { rows: tiposMock };
			return { rows: [] };
		});

		// Act
		const expInactivo = await usuariosDocumentosService.obtenerExpedienteUsuario(6);

		// Assert
		assert.equal(expInactivo.en_egreso, true);
		assert.equal(expInactivo.etapas.EGRESO.length, 1);
		assert.equal(expInactivo.resumen.total_obligatorios, 1);
		assert.equal(expInactivo.resumen.total_pendientes, 1);
	});

	it("obtenerExpedienteUsuario lanza error si el usuario no existe", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [] }));

		// Act & Assert
		await assert.rejects(
			() => usuariosDocumentosService.obtenerExpedienteUsuario(9999),
			/Usuario no encontrado/
		);
	});

	it(
		"registrarDocumentoUsuario conserva historial vigente cuando permite_multiples=true y autocalcula fecha_vencimiento",
		withTempDocsDir(async (t) => {
			// Arrange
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
			assert.equal(updatePrev, undefined);
			const insertCall = client.calls.find((c) => c.sql.includes("INSERT INTO public.tbl_usuario_documentos"));
			assert.equal(insertCall.params[6], "2026-06-15");
			assert.equal(insertCall.params[7], "2027-06-15");
			assert.equal(insertCall.params[8], "2026");
			assert.equal(client.hasTransactionCommand("COMMIT"), true);
			assert.equal(client.released, 1);
		})
	);

	it(
		"registrarDocumentoUsuario desactiva versión anterior (es_vigente=false) cuando permite_multiples=false",
		withTempDocsDir(async (t, tmpDir) => {
			// Arrange
			const { client } = mockPoolTransaction(t, async (sql) => {
				if (sql.includes("SELECT id_usuarios FROM public.usuarios")) return { rows: [{ id_usuarios: 7 }] };
				if (sql.includes("FROM public.tbl_tipo_documento_usuario")) {
					return {
						rows: [
							{
								id_tipo_documento: 1,
								nombre: "Cédula lado delantero",
								permite_multiples: false,
								vigencia_meses: null,
								activo: true,
							},
						],
					};
				}
				if (sql.includes("INSERT INTO public.tbl_usuario_documentos")) {
					return { rows: [{ id_documento: 89, id_usuarios: 7, id_tipo_documento: 1 }] };
				}
				return { rows: [] };
			});

			// Act
			await usuariosDocumentosService.registrarDocumentoUsuario(
				7,
				{ id_tipo_documento: 1 },
				{
					buffer: Buffer.from("fake-jpg"),
					originalname: "cedula.jpg",
					mimetype: "image/jpeg",
				},
				1
			);

			// Assert
			const updatePrev = client.calls.find((c) => c.sql.includes("SET es_vigente = false"));
			assert.ok(updatePrev);
			assert.deepEqual(updatePrev.params, [7, 1]);
			const insertCall = client.calls.find((c) => c.sql.includes("INSERT INTO public.tbl_usuario_documentos"));
			const savedRelPath = insertCall.params[3];
			assert.equal(fs.existsSync(path.join(tmpDir, savedRelPath)), true);
		})
	);

	it("registrarDocumentoUsuario rechaza cuando no se envía archivo ni fecha/periodo/observaciones", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_usuarios FROM public.usuarios")) return { rows: [{ id_usuarios: 7 }] };
			if (sql.includes("FROM public.tbl_tipo_documento_usuario")) {
				return { rows: [{ id_tipo_documento: 1, permite_multiples: false }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => usuariosDocumentosService.registrarDocumentoUsuario(7, { id_tipo_documento: 1 }, null, 1),
			/Debe adjuntar un archivo o ingresar fecha/
		);
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.released, 1);
	});

	it(
		"actualizarDocumentoUsuario adjunta archivo nuevo, elimina archivo anterior y recalcula vencimiento",
		withTempDocsDir(async (t, tmpDir) => {
			// Arrange
			const oldFile = await storage.guardarArchivoUsuario({
				idUsuario: 9,
				buffer: Buffer.from("old-pdf"),
				originalname: "viejo.pdf",
				mimetype: "application/pdf",
			});
			assert.equal(fs.existsSync(path.join(tmpDir, oldFile.ruta_archivo)), true);

			const { client } = mockPoolTransaction(t, async (sql) => {
				if (sql.includes("FROM public.tbl_usuario_documentos d")) {
					return {
						rows: [
							{
								id_documento: 50,
								id_usuarios: 9,
								id_tipo_documento: 2,
								nombre_original: oldFile.nombre_original,
								ruta_archivo: oldFile.ruta_archivo,
								mime_type: oldFile.mime_type,
								tamano_bytes: oldFile.tamano_bytes,
								fecha_documento: "2025-03-01",
								fecha_vencimiento: "2026-03-01",
								periodo: "2025",
								observaciones: "Anterior",
								vigencia_meses: 12,
							},
						],
					};
				}
				if (sql.includes("UPDATE public.tbl_usuario_documentos")) {
					return { rows: [{ id_documento: 50, nombre_original: "nuevo.pdf" }] };
				}
				return { rows: [] };
			});

			// Act
			const actualizado = await usuariosDocumentosService.actualizarDocumentoUsuario(
				9,
				50,
				{ fecha_documento: "2026-03-10", observaciones: "Actualizado" },
				{
					buffer: Buffer.from("new-pdf-bytes"),
					originalname: "nuevo.pdf",
					mimetype: "application/pdf",
				},
				1
			);

			// Assert
			assert.equal(actualizado.id_documento, 50);
			assert.equal(fs.existsSync(path.join(tmpDir, oldFile.ruta_archivo)), false);
			const updateCall = client.calls.find((c) => c.sql.includes("UPDATE public.tbl_usuario_documentos"));
			assert.equal(updateCall.params[0], "nuevo.pdf");
			assert.equal(updateCall.params[5], "2027-03-10");
			assert.equal(client.hasTransactionCommand("COMMIT"), true);
		})
	);

	it(
		"obtenerArchivoDocumento resuelve archivo físico existente y rechaza registros sin archivo",
		withTempDocsDir(async (t) => {
			// Arrange
			const saved = await storage.guardarArchivoUsuario({
				idUsuario: 12,
				buffer: Buffer.from("%PDF-content"),
				originalname: "certificado_eps.pdf",
				mimetype: "application/pdf",
			});

			let devolverConArchivo = true;
			mockPoolQuery(t, async () => ({
				rows: [
					devolverConArchivo
						? {
								id_documento: 77,
								nombre_original: saved.nombre_original,
								ruta_archivo: saved.ruta_archivo,
								mime_type: saved.mime_type,
						  }
						: {
								id_documento: 78,
								nombre_original: null,
								ruta_archivo: null,
								mime_type: null,
						  },
				],
			}));

			// Act
			const info = await usuariosDocumentosService.obtenerArchivoDocumento(12, 77);
			devolverConArchivo = false;

			// Assert
			assert.equal(info.nombre_original, "certificado_eps.pdf");
			assert.equal(info.mime_type, "application/pdf");
			assert.equal(fs.existsSync(info.absolutePath), true);
			await assert.rejects(
				() => usuariosDocumentosService.obtenerArchivoDocumento(12, 78),
				/no tiene un archivo adjunto/
			);
		})
	);

	it(
		"eliminarDocumentoUsuario borra registro, promueve versión previa si era vigente y elimina archivo físico",
		withTempDocsDir(async (t, tmpDir) => {
			// Arrange
			const saved = await storage.guardarArchivoUsuario({
				idUsuario: 15,
				buffer: Buffer.from("pdf-to-delete"),
				originalname: "borrar.pdf",
				mimetype: "application/pdf",
			});

			const { client } = mockPoolTransaction(t, async (sql) => {
				if (sql.includes("DELETE FROM public.tbl_usuario_documentos")) {
					return {
						rows: [
							{
								id_documento: 90,
								id_tipo_documento: 1,
								ruta_archivo: saved.ruta_archivo,
								es_vigente: true,
							},
						],
					};
				}
				return { rows: [] };
			});

			// Act
			const ok = await usuariosDocumentosService.eliminarDocumentoUsuario(15, 90);

			// Assert
			assert.equal(ok, true);
			assert.equal(fs.existsSync(path.join(tmpDir, saved.ruta_archivo)), false);
			const promoteCall = client.calls.find((c) => c.sql.includes("UPDATE public.tbl_usuario_documentos"));
			assert.ok(promoteCall);
			assert.equal(client.hasTransactionCommand("COMMIT"), true);
		})
	);
});

describe("UsuariosService - transiciones de estado y fecha_egreso", () => {
	it("actualizarEstadoUsuario asigna fecha_egreso al inactivar y la limpia a NULL al reactivar", async (t) => {
		// Arrange
		let nombreEstadoSimulado = "Inactivo";
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.includes("SELECT nombre FROM public.estado")) {
				return { rows: [{ nombre: nombreEstadoSimulado }] };
			}
			return {
				rows: [
					{
						id_usuarios: 4,
						documento: "444",
						nombre: "Camilo",
						apellido: "Rojas",
						id_estado: nombreEstadoSimulado === "Inactivo" ? 2 : 1,
						fecha_egreso: nombreEstadoSimulado === "Inactivo" ? "2026-12-14" : null,
					},
				],
			};
		});

		// Act
		const inactivado = await usuariosService.actualizarEstadoUsuario(4, 2, { ejecutorEsSuperAdmin: true });
		nombreEstadoSimulado = "Activo";
		const reactivado = await usuariosService.actualizarEstadoUsuario(4, 1, { ejecutorEsSuperAdmin: true });

		// Assert
		assert.equal(inactivado.fecha_egreso, "2026-12-14");
		assert.match(calls[1].sql, /COALESCE\(fecha_egreso, CURRENT_DATE\)/);
		assert.equal(reactivado.fecha_egreso, null);
		assert.match(calls[3].sql, /fecha_egreso = NULL/);
	});

	it("actualizarUsuario permite limpiar explícitamente fecha_egreso enviando null", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_usuarios FROM usuarios WHERE id_usuarios")) {
				return { rows: [{ id_usuarios: 4 }] };
			}
			if (sql.includes("UPDATE public.usuarios")) {
				return { rows: [{ id_usuarios: 4, documento: "444", nombre: "Camilo", apellido: "Rojas" }] };
			}
			return { rows: [] };
		});

		// Act
		await usuariosService.actualizarUsuario(4, { fecha_egreso: null });

		// Assert
		const updateCall = client.calls.find((c) => c.sql.includes("UPDATE public.usuarios"));
		assert.match(updateCall.sql, /fecha_egreso = \$1/);
		assert.equal(updateCall.params[0], null);
		assert.equal(client.hasTransactionCommand("COMMIT"), true);
	});
});

describe("ConfiguracionUsuariosService - CRUD tipos de documento de usuario", () => {
	it("crearTipoDocumentoUsuario normaliza código automáticamente y valida etapa/vigencia", async (t) => {
		// Arrange
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.includes("SELECT id_tipo_documento")) return { rows: [] };
			return {
				rows: [
					{
						id_tipo_documento: 99,
						codigo: "certificado_de_alturas",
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
		assert.equal(creado.codigo, "certificado_de_alturas");
		const insertCall = calls.find((c) => c.sql.includes("INSERT INTO public.tbl_tipo_documento_usuario"));
		assert.equal(insertCall.params[0], "certificado_de_alturas");

		await assert.rejects(
			() => configuracionUsuariosService.crearTipoDocumentoUsuario({ nombre: "X", etapa: "OTRA" }),
			/etapa debe ser INGRESO, VIGENCIA o EGRESO/
		);
		await assert.rejects(
			() => configuracionUsuariosService.crearTipoDocumentoUsuario({ nombre: "X", vigencia_meses: -3 }),
			/vigencia en meses debe ser un entero positivo/
		);
	});

	it("actualizarTipoDocumentoUsuario actualiza campos parciales y valida duplicados", async (t) => {
		// Arrange
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("WHERE id_tipo_documento = $1") && !sql.includes("UPDATE")) {
				return {
					rows: [
						{
							id_tipo_documento: 10,
							codigo: "cesantias",
							nombre: "Cesantías",
							etapa: "VIGENCIA",
							obligatorio: false,
							permite_multiples: true,
							requiere_fecha: true,
							vigencia_meses: 12,
							prioridad_alerta: "media",
							activo: true,
							orden: 250,
						},
					],
				};
			}
			if (sql.includes("AND id_tipo_documento != $3")) return { rows: [] };
			return { rows: [{ id_tipo_documento: 10, activo: false }] };
		});

		// Act
		const actualizado = await configuracionUsuariosService.actualizarTipoDocumentoUsuario(10, {
			activo: false,
		});

		// Assert
		assert.equal(actualizado.activo, false);
	});

	it("eliminarTipoDocumentoUsuario bloquea borrado si existen documentos asociados y elimina si está libre", async (t) => {
		// Arrange
		let totalAsociados = 4;
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("COUNT(*)")) return { rows: [{ total: totalAsociados }] };
			if (sql.includes("DELETE FROM public.tbl_tipo_documento_usuario")) {
				return { rows: [{ id_tipo_documento: 10 }] };
			}
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(
			() => configuracionUsuariosService.eliminarTipoDocumentoUsuario(10),
			/tiene archivos o registros asociados/
		);

		totalAsociados = 0;
		const eliminado = await configuracionUsuariosService.eliminarTipoDocumentoUsuario(10);
		assert.equal(eliminado, true);
	});
});

describe("documentos.storage - seguridad de rutas y MIME", () => {
	it("bloquea path traversal y rechaza tipos MIME no permitidos", () => {
		// Arrange & Act & Assert
		assert.throws(() => storage.resolverRutaArchivoSegura("../../etc/passwd"), /no permitido/);
		assert.equal(storage.isAllowedFile({ mimetype: "application/pdf", originalname: "doc.pdf" }), true);
		assert.equal(storage.isAllowedFile({ mimetype: "image/jpeg", originalname: "foto.jpg" }), true);
		assert.equal(storage.isAllowedFile({ mimetype: "image/png", originalname: "foto.png" }), true);
		assert.equal(storage.isAllowedFile({ mimetype: "image/webp", originalname: "foto.webp" }), true);
		assert.equal(storage.isAllowedFile({ mimetype: "text/html", originalname: "xss.html" }), false);
	});
});
