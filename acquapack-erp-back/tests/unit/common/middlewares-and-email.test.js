const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { ZodError } = require("zod");

const { errorHandler } = require("../../../src/common/middlewares/error-handler");
const { notFoundHandler } = require("../../../src/common/middlewares/not-found");
const emailService = require("../../../src/common/email.service");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("Middlewares comunes", () => {
	it("notFoundHandler responde 404 con mensaje estándar", () => {
		// Arrange
		const req = createMockReq({ originalUrl: "/api/inexistente" });
		const res = createMockRes();

		// Act
		notFoundHandler(req, res);

		// Assert
		assert.equal(res.statusCode, 404);
		assert.deepEqual(res.body, { error: "Not Found", path: "/api/inexistente" });
	});

	it("errorHandler responde 400 con issues cuando recibe ZodError", () => {
		// Arrange
		const zodError = new ZodError([
			{
				code: "custom",
				path: ["monto"],
				message: "El monto debe ser positivo",
			},
		]);
		const req = createMockReq();
		const res = createMockRes();

		// Act
		errorHandler(zodError, req, res, () => {});

		// Assert
		assert.equal(res.statusCode, 400);
		assert.equal(res.body.error, "ValidationError");
		assert.equal(res.body.issues.length, 1);
		assert.equal(res.body.issues[0].message, "El monto debe ser positivo");
	});

	it("errorHandler responde 500 para errores no controlados", () => {
		// Arrange
		const genericError = new Error("Fallo inesperado de BD");
		const req = createMockReq();
		const res = createMockRes();

		// Act
		errorHandler(genericError, req, res, () => {});

		// Assert
		assert.equal(res.statusCode, 500);
		assert.deepEqual(res.body, { error: "InternalServerError" });
	});
});

describe("EmailService", () => {
	const originalUser = process.env.SMTP_USER;
	const originalPass = process.env.SMTP_PASS;

	afterEach(() => {
		if (originalUser === undefined) delete process.env.SMTP_USER;
		else process.env.SMTP_USER = originalUser;

		if (originalPass === undefined) delete process.env.SMTP_PASS;
		else process.env.SMTP_PASS = originalPass;
	});

	it("enviarEmailConPDF falla si faltan SMTP_USER o SMTP_PASS", async () => {
		// Arrange
		delete process.env.SMTP_USER;
		delete process.env.SMTP_PASS;
		const payload = {
			to: "empleado@example.com",
			subject: "Desprendible",
			html: "<p>Adjunto</p>",
			pdfBuffer: Buffer.from("%PDF-1.4"),
			pdfFileName: "nomina.pdf",
		};

		// Act & Assert
		await assert.rejects(
			() => emailService.enviarEmailConPDF(payload),
			/Configuración de email no encontrada/
		);
	});

	it("enviarEmailConPDF envía adjunto PDF con metadatos esperados", async (t) => {
		// Arrange
		process.env.SMTP_USER = "erp@example.com";
		process.env.SMTP_PASS = "secret-test";
		let capturedMailOptions = null;
		t.mock.method(emailService.transporter, "sendMail", async (options) => {
			capturedMailOptions = options;
			return { messageId: "msg-123" };
		});
		const pdfBuffer = Buffer.from("%PDF-1.4-test");

		// Act
		const result = await emailService.enviarEmailConPDF({
			to: "trabajador@example.com",
			subject: "Nómina Quincena 1",
			html: "<p>Hola</p>",
			pdfBuffer,
			pdfFileName: "nomina-1.pdf",
		});

		// Assert
		assert.deepEqual(result, { success: true, messageId: "msg-123" });
		assert.equal(capturedMailOptions.to, "trabajador@example.com");
		assert.equal(capturedMailOptions.attachments.length, 1);
		assert.equal(capturedMailOptions.attachments[0].filename, "nomina-1.pdf");
		assert.equal(capturedMailOptions.attachments[0].contentType, "application/pdf");
		assert.equal(capturedMailOptions.attachments[0].content, pdfBuffer);
	});

	it("verificarConexion retorna false si no hay credenciales SMTP configuradas", async () => {
		// Arrange
		delete process.env.SMTP_USER;
		delete process.env.SMTP_PASS;

		// Act
		const conectado = await emailService.verificarConexion();

		// Assert
		assert.equal(conectado, false);
	});

	it("verificarConexion retorna true cuando transporter.verify tiene éxito", async (t) => {
		// Arrange
		process.env.SMTP_USER = "erp@example.com";
		process.env.SMTP_PASS = "secret-test";
		t.mock.method(emailService.transporter, "verify", async () => true);

		// Act
		const conectado = await emailService.verificarConexion();

		// Assert
		assert.equal(conectado, true);
	});
});
