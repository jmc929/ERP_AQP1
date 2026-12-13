const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const nominaController = require("../../../src/modules/nomina/nomina.controller");
const nominaService = require("../../../src/modules/nomina/nomina.service");
const emailService = require("../../../src/common/email.service");
const notasController = require("../../../src/modules/notas/notas.controller");
const notasService = require("../../../src/modules/notas/notas.service");
const tareasController = require("../../../src/modules/tareas/tareas.controller");
const tareasService = require("../../../src/modules/tareas/tareas.service");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("Seguridad en controladores - identidad JWT y sanitización HTML", () => {
	it("nominaController.crearNomina usa req.user.id e ignora x-user-id / body.id_usuario_creador", async (t) => {
		// Arrange
		let capturedDatos = null;
		t.mock.method(nominaService, "crearNomina", async (datos) => {
			capturedDatos = datos;
			return { id_nomina: 101 };
		});
		const req = createMockReq({
			user: { id: 42 },
			headers: { "x-user-id": "999" },
			body: { id_usuario_creador: 888, id_usuario_trabajador: 5 },
		});
		const res = createMockRes();

		// Act
		await nominaController.crearNomina(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(capturedDatos.id_usuario_creador, 42);
	});

	it("nominaController.enviarNominaPorEmail toma nombre/total reales de BD y escapa HTML", async (t) => {
		// Arrange
		let capturedEmailPayload = null;
		t.mock.method(nominaService, "obtenerDatosEmailNomina", async () => ({
			email: "trabajador@example.com",
			nombre_trabajador: "Ana <script>alert(1)</script> Pérez",
			total_pagar: 1500000,
		}));
		t.mock.method(emailService, "enviarEmailConPDF", async (payload) => {
			capturedEmailPayload = payload;
			return { messageId: "msg-123" };
		});
		const req = createMockReq({
			file: {
				mimetype: "application/pdf",
				originalname: "desprendible.pdf",
				buffer: Buffer.from("%PDF-1.4 test"),
			},
			body: {
				id_nomina: "12",
				nombre_trabajador: "Nombre Suplantado",
				total_pagar: "999999999",
			},
		});
		const res = createMockRes();

		// Act
		await nominaController.enviarNominaPorEmail(req, res);

		// Assert
		assert.equal(res.statusCode, 200);
		assert.equal(capturedEmailPayload.to, "trabajador@example.com");
		assert.equal(capturedEmailPayload.html.includes("<script>"), false);
		assert.equal(capturedEmailPayload.html.includes("&lt;script&gt;"), true);
		assert.equal(capturedEmailPayload.html.includes("Nombre Suplantado"), false);
		assert.equal(capturedEmailPayload.html.includes("999.999.999"), false);
	});

	it("notasController.crearNota exige req.user.id y rechaza con 401 si no hay usuario autenticado", async (t) => {
		// Arrange
		let capturedNota = null;
		t.mock.method(notasService, "crearNota", async (nota) => {
			capturedNota = nota;
			return { id_notas: 1, ...nota };
		});
		const reqSinAuth = createMockReq({
			headers: { "x-user-id": "77" },
			body: { titulo: "Aviso", nota: "Contenido", id_usuario: 3 },
		});
		const resSinAuth = createMockRes();

		const reqConAuth = createMockReq({
			user: { id: 14 },
			headers: { "x-user-id": "77" },
			body: { titulo: "Aviso", nota: "Contenido", id_usuario: 3, id_usuario_creador: 77 },
		});
		const resConAuth = createMockRes();

		// Act
		await notasController.crearNota(reqSinAuth, resSinAuth);
		await notasController.crearNota(reqConAuth, resConAuth);

		// Assert
		assert.equal(resSinAuth.statusCode, 401);
		assert.equal(resConAuth.statusCode, 201);
		assert.equal(capturedNota.id_usuario_creador, 14);
	});

	it("tareasController.crearTarea usa req.user.id e ignora id_usuario_creador del body", async (t) => {
		// Arrange
		let capturedTarea = null;
		t.mock.method(tareasService, "crearTarea", async (tarea) => {
			capturedTarea = tarea;
			return { id_tareas: 9, ...tarea };
		});
		const req = createMockReq({
			user: { id: 21 },
			body: { id_usuarios: 5, descripcion: "Revisar máquina", id_usuario_creador: 99 },
		});
		const res = createMockRes();

		// Act
		await tareasController.crearTarea(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(capturedTarea.id_usuario_creador, 21);
	});
});
