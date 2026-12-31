const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
	hashPassword,
	verifyPassword,
	isPasswordHashed,
} = require("../../../src/common/security/password");
const {
	signToken,
	verifyToken,
	parseDurationToSeconds,
} = require("../../../src/common/security/jwt");
const {
	requireAuth,
	denyOperarioOnly,
	requireSuperAdmin,
	isSuperAdmin,
	isOperarioRestringido,
} = require("../../../src/common/middlewares/auth");
const { errorHandler } = require("../../../src/common/middlewares/error-handler");
const { env } = require("../../../src/config/env");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("Seguridad - password.js (scrypt)", () => {
	it("hashPassword genera hash scrypt con salt aleatorio dentro de varchar(200)", async () => {
		// Arrange
		const plain = "ClaveSegura2026!";

		// Act
		const hash1 = await hashPassword(plain);
		const hash2 = await hashPassword(plain);

		// Assert
		assert.equal(isPasswordHashed(hash1), true);
		assert.notEqual(hash1, hash2);
		assert.ok(hash1.length <= 200);
		assert.equal(hash1.includes(plain), false);
	});

	it("verifyPassword valida hash scrypt correcto y rechaza contraseña incorrecta", async () => {
		// Arrange
		const hash = await hashPassword("MiClave#123");

		// Act
		const okResult = await verifyPassword("MiClave#123", hash);
		const badResult = await verifyPassword("OtraClave", hash);

		// Assert
		assert.deepEqual(okResult, { valid: true, needsRehash: false });
		assert.deepEqual(badResult, { valid: false, needsRehash: false });
	});

	it("verifyPassword soporta contraseña heredada en texto plano marcando needsRehash=true", async () => {
		// Arrange
		const legacyPlaintext = "clave_antigua_123";

		// Act
		const okLegacy = await verifyPassword("clave_antigua_123", legacyPlaintext);
		const badLegacy = await verifyPassword("incorrecta", legacyPlaintext);

		// Assert
		assert.deepEqual(okLegacy, { valid: true, needsRehash: true });
		assert.deepEqual(badLegacy, { valid: false, needsRehash: false });
	});

	it("hashPassword rechaza contraseñas vacías", async () => {
		// Arrange
		const empty = "";

		// Act & Assert
		await assert.rejects(() => hashPassword(empty), /no vacío/);
	});
});

describe("Seguridad - jwt.js (HS256)", () => {
	const testSecret = "secreto-de-prueba-muy-seguro-32chars";

	it("signToken y verifyToken firman y verifican un JWT HS256 válido", () => {
		// Arrange
		const payload = { sub: 7, id_usuarios: 7, documento: "102030", roles: [{ id_rol: 1 }] };

		// Act
		const token = signToken(payload, { secret: testSecret, expiresIn: "2h", nowSeconds: 1000 });
		const decoded = verifyToken(token, testSecret, { nowSeconds: 2000 });

		// Assert
		assert.equal(token.split(".").length, 3);
		assert.equal(decoded.id_usuarios, 7);
		assert.equal(decoded.iat, 1000);
		assert.equal(decoded.exp, 8200);
	});

	it("verifyToken rechaza firma alterada, secreto incorrecto y token expirado", () => {
		// Arrange
		const token = signToken({ sub: 1 }, { secret: testSecret, expiresIn: "10s", nowSeconds: 1000 });
		const tampered = `${token.slice(0, -4)}AAAA`;

		// Act & Assert
		assert.throws(() => verifyToken(tampered, testSecret, { nowSeconds: 1005 }), /Token inválido/);
		assert.throws(() => verifyToken(token, "otro-secreto-diferente-32caracteres", { nowSeconds: 1005 }), /Token inválido/);
		assert.throws(() => verifyToken(token, testSecret, { nowSeconds: 1011 }), /Token expirado/);
	});

	it("parseDurationToSeconds interpreta segundos, minutos, horas y días", () => {
		// Arrange & Act & Assert
		assert.equal(parseDurationToSeconds("30m"), 1800);
		assert.equal(parseDurationToSeconds("8h"), 28800);
		assert.equal(parseDurationToSeconds("7d"), 604800);
		assert.equal(parseDurationToSeconds(120), 120);
	});
});

describe("Seguridad - middlewares/auth.js y errorHandler Multer", () => {
	it("requireAuth retorna 401 cuando falta el header Authorization Bearer", () => {
		// Arrange
		const req = createMockReq();
		const res = createMockRes();
		let nextCalled = false;

		// Act
		requireAuth(req, res, () => {
			nextCalled = true;
		});

		// Assert
		assert.equal(res.statusCode, 401);
		assert.equal(nextCalled, false);
	});

	it("requireAuth valida el token JWT, adjunta req.user y llama next()", () => {
		// Arrange
		const token = signToken(
			{
				sub: 12,
				id_usuarios: 12,
				documento: "123456",
				roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }],
			},
			{ secret: env.JWT_SECRET, expiresIn: "1h" }
		);
		const req = createMockReq({ headers: { authorization: `Bearer ${token}` } });
		const res = createMockRes();
		let nextCalled = false;

		// Act
		requireAuth(req, res, () => {
			nextCalled = true;
		});

		// Assert
		assert.equal(nextCalled, true);
		assert.equal(req.user.id, 12);
		assert.equal(isSuperAdmin(req.user), true);
		assert.equal(isOperarioRestringido(req.user), false);
	});

	it("denyOperarioOnly bloquea con 403 a operarios de planta y permite administradores", () => {
		// Arrange
		const reqOperario = createMockReq({
			user: { id: 5, roles: [{ id_rol: 8, nombre_rol: "Operario Extrusora" }] },
		});
		const resOperario = createMockRes();
		let operarioNext = false;

		const reqAdmin = createMockReq({
			user: { id: 2, roles: [{ id_rol: 2, nombre_rol: "Administrador" }] },
		});
		const resAdmin = createMockRes();
		let adminNext = false;

		// Act
		denyOperarioOnly(reqOperario, resOperario, () => {
			operarioNext = true;
		});
		denyOperarioOnly(reqAdmin, resAdmin, () => {
			adminNext = true;
		});

		// Assert
		assert.equal(resOperario.statusCode, 403);
		assert.equal(operarioNext, false);
		assert.equal(adminNext, true);
	});

	it("requireSuperAdmin bloquea con 403 a no superadmins y permite Super Administrador", async () => {
		// Arrange
		const reqAdmin = createMockReq({
			user: { id: 2, roles: [{ id_rol: 2, nombre_rol: "Administrador" }] },
		});
		const resAdmin = createMockRes();
		const reqSuper = createMockReq({
			user: { id: 1, roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }] },
		});
		const resSuper = createMockRes();
		let superNext = false;

		// Act
		await requireSuperAdmin(reqAdmin, resAdmin, () => {});
		await requireSuperAdmin(reqSuper, resSuper, () => {
			superNext = true;
		});

		// Assert
		assert.equal(resAdmin.statusCode, 403);
		assert.equal(superNext, true);
	});

	it("errorHandler mapea errores de Multer/PDF a HTTP 400", () => {
		// Arrange
		const err = new Error("Solo se permiten archivos PDF");
		const req = createMockReq();
		const res = createMockRes();

		// Act
		errorHandler(err, req, res, () => {});

		// Assert
		assert.equal(res.statusCode, 400);
		assert.equal(res.body.error, "Archivo inválido");
	});
});
