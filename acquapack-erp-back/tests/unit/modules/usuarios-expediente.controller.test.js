const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const usuariosController = require("../../../src/modules/usuarios/usuarios.controller");
const usuariosDocumentosService = require("../../../src/modules/usuarios/usuarios-documentos.service");
const configuracionUsuariosController = require("../../../src/modules/configuracion-usuarios/configuracion-usuarios.controller");
const configuracionUsuariosService = require("../../../src/modules/configuracion-usuarios/configuracion-usuarios.service");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("UsuariosController - endpoints de expediente documental", () => {
	it("obtenerExpedienteUsuario valida ID numérico (400), mapea usuario inexistente (404) y devuelve expediente (200)", async (t) => {
		// Arrange
		t.mock.method(usuariosDocumentosService, "obtenerExpedienteUsuario", async (id) => {
			if (id === 404) throw new Error("Usuario no encontrado");
			return {
				usuario: { id_usuarios: id, nombre: "Ana" },
				en_egreso: false,
				resumen: { total_obligatorios: 2, total_completos: 2, total_pendientes: 0, total_vencidos_o_proximos: 0 },
				etapas: { INGRESO: [], VIGENCIA: [], EGRESO: [] },
			};
		});

		const resBad = createMockRes();
		const res404 = createMockRes();
		const resOk = createMockRes();

		// Act
		await usuariosController.obtenerExpedienteUsuario(createMockReq({ params: { id: "abc" } }), resBad);
		await usuariosController.obtenerExpedienteUsuario(createMockReq({ params: { id: "404" } }), res404);
		await usuariosController.obtenerExpedienteUsuario(createMockReq({ params: { id: "5" } }), resOk);

		// Assert
		assert.equal(resBad.statusCode, 400);
		assert.equal(res404.statusCode, 404);
		assert.equal(resOk.statusCode, 200);
		assert.equal(resOk.body.success, true);
		assert.equal(resOk.body.usuario.id_usuarios, 5);
	});

	it("registrarDocumentoUsuario usa req.user.id como autor y retorna 201", async (t) => {
		// Arrange
		let capturedArgs = null;
		t.mock.method(usuariosDocumentosService, "registrarDocumentoUsuario", async (...args) => {
			capturedArgs = args;
			return { id_documento: 101, id_usuarios: args[0] };
		});

		const req = createMockReq({
			params: { id: "12" },
			body: { id_tipo_documento: "3", fecha_documento: "2026-12-14" },
			file: { originalname: "eps.pdf", mimetype: "application/pdf", buffer: Buffer.from("pdf") },
			user: { id: 99 },
		});
		const res = createMockRes();

		// Act
		await usuariosController.registrarDocumentoUsuario(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(res.body.success, true);
		assert.equal(capturedArgs[0], 12);
		assert.equal(capturedArgs[3], 99);
	});

	it("actualizarDocumentoUsuario y eliminarDocumentoUsuario mapean 404 cuando el documento no existe", async (t) => {
		// Arrange
		t.mock.method(usuariosDocumentosService, "actualizarDocumentoUsuario", async () => {
			throw new Error("Documento no encontrado");
		});
		t.mock.method(usuariosDocumentosService, "eliminarDocumentoUsuario", async () => {
			throw new Error("Documento no encontrado");
		});

		const resUpd = createMockRes();
		const resDel = createMockRes();

		// Act
		await usuariosController.actualizarDocumentoUsuario(
			createMockReq({ params: { id: "12", docId: "77" }, body: {}, user: { id: 1 } }),
			resUpd
		);
		await usuariosController.eliminarDocumentoUsuario(
			createMockReq({ params: { id: "12", docId: "77" } }),
			resDel
		);

		// Assert
		assert.equal(resUpd.statusCode, 404);
		assert.equal(resDel.statusCode, 404);
	});

	it("descargarArchivoDocumento configura Content-Disposition inline por defecto y attachment con ?download=1", async (t) => {
		// Arrange
		t.mock.method(usuariosDocumentosService, "obtenerArchivoDocumento", async () => ({
			absolutePath: "/tmp/falso.pdf",
			nombre_original: "certificado.pdf",
			mime_type: "application/pdf",
		}));

		function buildFileRes() {
			const headers = {};
			return {
				statusCode: 200,
				headers,
				sentFile: null,
				setHeader(k, v) {
					headers[k] = v;
				},
				sendFile(p) {
					this.sentFile = p;
					return this;
				},
				status(c) {
					this.statusCode = c;
					return this;
				},
				json(b) {
					this.body = b;
					return this;
				},
			};
		}

		const resInline = buildFileRes();
		const resDownload = buildFileRes();

		// Act
		await usuariosController.descargarArchivoDocumento(
			createMockReq({ params: { id: "5", docId: "10" }, query: {} }),
			resInline
		);
		await usuariosController.descargarArchivoDocumento(
			createMockReq({ params: { id: "5", docId: "10" }, query: { download: "1" } }),
			resDownload
		);

		// Assert
		assert.equal(resInline.headers["Content-Type"], "application/pdf");
		assert.match(resInline.headers["Content-Disposition"], /^inline;/);
		assert.match(resDownload.headers["Content-Disposition"], /^attachment;/);
		assert.equal(resDownload.sentFile, "/tmp/falso.pdf");
	});
});

describe("ConfiguracionUsuariosController - endpoints de tipos de documento", () => {
	it("crearTipoDocumentoUsuario responde 201 en éxito, 400 en validación y 409 en duplicado", async (t) => {
		// Arrange
		let modo = "ok";
		t.mock.method(configuracionUsuariosService, "crearTipoDocumentoUsuario", async (body) => {
			if (modo === "invalido") throw new Error("El nombre es obligatorio");
			if (modo === "duplicado") throw new Error("Ya existe un tipo de documento con este nombre o código");
			return { id_tipo_documento: 40, ...body };
		});

		const res201 = createMockRes();
		const res400 = createMockRes();
		const res409 = createMockRes();

		// Act
		await configuracionUsuariosController.crearTipoDocumentoUsuario(
			createMockReq({ body: { nombre: "Certificado Alturas", etapa: "VIGENCIA" } }),
			res201
		);
		modo = "invalido";
		await configuracionUsuariosController.crearTipoDocumentoUsuario(createMockReq({ body: {} }), res400);
		modo = "duplicado";
		await configuracionUsuariosController.crearTipoDocumentoUsuario(
			createMockReq({ body: { nombre: "Duplicado" } }),
			res409
		);

		// Assert
		assert.equal(res201.statusCode, 201);
		assert.equal(res400.statusCode, 400);
		assert.equal(res409.statusCode, 409);
	});

	it("eliminarTipoDocumentoUsuario responde 409 cuando el tipo tiene documentos asociados", async (t) => {
		// Arrange
		t.mock.method(configuracionUsuariosService, "eliminarTipoDocumentoUsuario", async () => {
			throw new Error(
				"Este tipo de documento tiene archivos o registros asociados. Desactívelo en lugar de eliminarlo"
			);
		});
		const res = createMockRes();

		// Act
		await configuracionUsuariosController.eliminarTipoDocumentoUsuario(
			createMockReq({ params: { id: "1" } }),
			res
		);

		// Assert
		assert.equal(res.statusCode, 409);
		assert.equal(res.body.error, "Tipo en uso");
	});
});
