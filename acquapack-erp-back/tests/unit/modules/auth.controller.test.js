const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { login } = require("../../../src/modules/auth/auth.controller");
const { mockPoolQuery } = require("../../helpers/db.mock");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("AuthController - login", () => {
	it("retorna 400 cuando faltan documento o contraseña", async () => {
		// Arrange
		const req = createMockReq({ body: { documento: "100123456" } });
		const res = createMockRes();

		// Act
		await login(req, res);

		// Assert
		assert.equal(res.statusCode, 400);
		assert.equal(res.body.error, "Campos requeridos faltantes");
	});

	it("retorna 401 cuando las credenciales no coinciden con ningún usuario", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({ rows: [] }));
		const req = createMockReq({
			body: { documento: "99999999", password: "incorrecta" },
		});
		const res = createMockRes();

		// Act
		await login(req, res);

		// Assert
		assert.equal(res.statusCode, 401);
		assert.equal(res.body.error, "Credenciales inválidas");
	});

	it("retorna 200 y parsea roles cuando vienen como string JSON", async (t) => {
		// Arrange
		const usuarioDb = {
			id_usuarios: 7,
			documento: "10203040",
			nombre: "Carlos",
			apellido: "Gómez",
			correo_electronico: "carlos@example.com",
			id_estado: 1,
			roles: JSON.stringify([{ id_rol: 8, nombre_rol: "Operario" }]),
		};
		const { calls } = mockPoolQuery(t, async () => ({ rows: [usuarioDb] }));
		const req = createMockReq({
			body: { documento: "10203040", password: "clave" },
		});
		const res = createMockRes();

		// Act
		await login(req, res);

		// Assert
		assert.equal(res.statusCode, 200);
		assert.equal(res.body.success, true);
		assert.deepEqual(res.body.usuario.roles, [{ id_rol: 8, nombre_rol: "Operario" }]);
		assert.deepEqual(calls[0].params, ["10203040", "clave"]);
	});

	it("retorna 500 si la consulta a la base de datos falla", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => {
			throw new Error("Connection refused");
		});
		const req = createMockReq({
			body: { documento: "10203040", password: "clave" },
		});
		const res = createMockRes();

		// Act
		await login(req, res);

		// Assert
		assert.equal(res.statusCode, 500);
		assert.equal(res.body.error, "Error interno del servidor");
		assert.equal(res.body.message, "Connection refused");
	});
});
