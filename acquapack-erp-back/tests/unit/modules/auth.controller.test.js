const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const { login, obtenerPerfilActual } = require("../../../src/modules/auth/auth.controller");
const { hashPassword, isPasswordHashed } = require("../../../src/common/security/password");
const { verifyToken } = require("../../../src/common/security/jwt");
const { env } = require("../../../src/config/env");
const { mockPoolQuery } = require("../../helpers/db.mock");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("AuthController - login y perfil", () => {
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

	it("retorna 401 cuando el documento no existe en BD", async (t) => {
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

	it("retorna 401 cuando la contraseña no coincide con el hash scrypt", async (t) => {
		// Arrange
		const hashed = await hashPassword("clave-correcta");
		mockPoolQuery(t, async () => ({
			rows: [
				{
					id_usuarios: 7,
					documento: "10203040",
					nombre: "Carlos",
					apellido: "Gómez",
					correo_electronico: "carlos@example.com",
					id_estado: 1,
					estado_nombre: "Activo",
					password: hashed,
					roles: [{ id_rol: 8, nombre_rol: "Operario" }],
				},
			],
		}));
		const req = createMockReq({
			body: { documento: "10203040", password: "clave-incorrecta" },
		});
		const res = createMockRes();

		// Act
		await login(req, res);

		// Assert
		assert.equal(res.statusCode, 401);
		assert.equal(res.body.error, "Credenciales inválidas");
	});

	it("retorna 403 cuando el usuario está inactivo o archivado", async (t) => {
		// Arrange
		const hashed = await hashPassword("clave");
		mockPoolQuery(t, async () => ({
			rows: [
				{
					id_usuarios: 9,
					documento: "10203099",
					nombre: "Usuario",
					apellido: "Inactivo",
					correo_electronico: "inactivo@example.com",
					id_estado: 2,
					estado_nombre: "Inactivo",
					password: hashed,
					roles: [],
				},
			],
		}));
		const req = createMockReq({
			body: { documento: "10203099", password: "clave" },
		});
		const res = createMockRes();

		// Act
		await login(req, res);

		// Assert
		assert.equal(res.statusCode, 403);
		assert.equal(res.body.error, "Usuario inactivo");
	});

	it("retorna 200 con JWT válido, parsea roles JSON y omite password cuando el hash es scrypt", async (t) => {
		// Arrange
		const hashed = await hashPassword("clave");
		const usuarioDb = {
			id_usuarios: 7,
			documento: "10203040",
			nombre: "Carlos",
			apellido: "Gómez",
			correo_electronico: "carlos@example.com",
			id_estado: 1,
			estado_nombre: "Activo",
			password: hashed,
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
		assert.equal(res.body.usuario.password, undefined);
		assert.deepEqual(res.body.usuario.roles, [{ id_rol: 8, nombre_rol: "Operario" }]);
		assert.equal(calls.length, 1);
		assert.deepEqual(calls[0].params, ["10203040"]);

		const decoded = verifyToken(res.body.token, env.JWT_SECRET);
		assert.equal(decoded.id_usuarios, 7);
	});

	it("migra automáticamente contraseñas heredadas en texto plano a scrypt al iniciar sesión", async (t) => {
		// Arrange
		const usuarioLegacy = {
			id_usuarios: 15,
			documento: "55443322",
			nombre: "Laura",
			apellido: "Díaz",
			correo_electronico: "laura@example.com",
			id_estado: 1,
			estado_nombre: "Activo",
			password: "legacy-plaintext-pass",
			roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }],
		};
		const { calls } = mockPoolQuery(t, async (sql) => {
			if (sql.startsWith("UPDATE usuarios SET password")) {
				return { rows: [] };
			}
			return { rows: [usuarioLegacy] };
		});
		const req = createMockReq({
			body: { documento: "55443322", password: "legacy-plaintext-pass" },
		});
		const res = createMockRes();

		// Act
		await login(req, res);

		// Assert
		assert.equal(res.statusCode, 200);
		assert.equal(calls.length, 2);
		assert.match(calls[1].sql, /UPDATE usuarios SET password/);
		assert.equal(isPasswordHashed(calls[1].params[0]), true);
		assert.equal(calls[1].params[1], 15);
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

	it("obtenerPerfilActual devuelve req.user autenticado", () => {
		// Arrange
		const req = createMockReq({
			user: { id: 3, id_usuarios: 3, documento: "112233", roles: [] },
		});
		const res = createMockRes();

		// Act
		obtenerPerfilActual(req, res);

		// Assert
		assert.equal(res.statusCode, 200);
		assert.equal(res.body.success, true);
		assert.equal(res.body.usuario.id_usuarios, 3);
	});
});
