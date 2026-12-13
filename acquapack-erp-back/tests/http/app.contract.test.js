const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// Instalar mock de Prisma antes de importar Express app (que monta produccion)
const { installPrismaMock } = require("../helpers/prisma.mock");
installPrismaMock();

const app = require("../../src/app");
const { env } = require("../../src/config/env");
const { hashPassword } = require("../../src/common/security/password");
const { signToken } = require("../../src/common/security/jwt");
const { mockPoolQuery, mockPoolTransaction } = require("../helpers/db.mock");
const { createHttpTestClient } = require("../helpers/http.mock");

function buildBearerHeader({ id = 1, documento = "102030", roles = [{ id_rol: 1, nombre_rol: "Super Administrador" }] } = {}) {
	const token = signToken(
		{ sub: id, id_usuarios: id, documento, roles },
		{ secret: env.JWT_SECRET, expiresIn: "1h" }
	);
	return { Authorization: `Bearer ${token}` };
}

describe("Contrato HTTP de Express (src/app.js)", () => {
	let client;

	before(async () => {
		client = await createHttpTestClient(app);
	});

	after(async () => {
		await client.close();
	});

	it("GET /api/health responde 200 sin autenticación", async () => {
		// Arrange
		const endpoint = "/api/health";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 200);
		assert.equal(response.body.ok, true);
		assert.equal(response.body.service, "acquapack-erp-back");
		assert.ok(response.body.timestamp);
	});

	it("GET /api/auth/test fue eliminado y responde 404", async () => {
		// Arrange
		const endpoint = "/api/auth/test";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 404);
	});

	it("GET /api/ruta-que-no-existe responde 404 mediante notFoundHandler", async () => {
		// Arrange
		const endpoint = "/api/ruta-que-no-existe";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 404);
		assert.deepEqual(response.body, {
			error: "Not Found",
			path: "/api/ruta-que-no-existe",
		});
	});

	it("rutas protegidas responden 401 sin token Bearer JWT", async () => {
		// Arrange
		const endpoint = "/api/usuarios";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 401);
		assert.equal(response.body.error, "No autorizado");
	});

	it("POST /api/auth/login valida campos requeridos con HTTP 400", async () => {
		// Arrange
		const payloadIncompleto = { documento: "102030" };

		// Act
		const response = await client.request("POST", "/api/auth/login", {
			body: payloadIncompleto,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.error, "Campos requeridos faltantes");
	});

	it("POST /api/auth/login autentica vía HTTP 200 emitiendo JWT válido para GET /api/auth/me", async (t) => {
		// Arrange
		const hashed = await hashPassword("demo");
		mockPoolQuery(t, async () => ({
			rows: [
				{
					id_usuarios: 1,
					documento: "102030",
					nombre: "Admin",
					apellido: "Test",
					correo_electronico: "admin@example.com",
					id_estado: 1,
					estado_nombre: "Activo",
					password: hashed,
					roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }],
				},
			],
		}));

		// Act
		const loginRes = await client.request("POST", "/api/auth/login", {
			body: { documento: "102030", password: "demo" },
		});
		const meRes = await client.request("GET", "/api/auth/me", {
			headers: { Authorization: `Bearer ${loginRes.body.token}` },
		});

		// Assert
		assert.equal(loginRes.status, 200);
		assert.equal(loginRes.body.success, true);
		assert.ok(loginRes.body.token);
		assert.equal(loginRes.body.usuario.documento, "102030");
		assert.equal(loginRes.body.usuario.password, undefined);
		assert.equal(meRes.status, 200);
		assert.equal(meRes.body.usuario.id_usuarios, 1);
	});

	it("RBAC bloquea con 403 a operario en módulos administrativos y permite rutas de planta", async (t) => {
		// Arrange
		const operarioHeaders = buildBearerHeader({
			id: 8,
			roles: [{ id_rol: 8, nombre_rol: "Operario" }],
		});
		mockPoolQuery(t, async () => ({ rows: [{ id_tipo_maquina: 1, nombre: "Extrusora" }] }));

		// Act
		const adminRouteRes = await client.request("GET", "/api/usuarios", {
			headers: operarioHeaders,
		});
		const informesRes = await client.request("GET", "/api/produccion/informes", {
			headers: operarioHeaders,
		});
		const tipoMaquinaRes = await client.request("GET", "/api/configuracion-produccion/tipo-maquina", {
			headers: operarioHeaders,
		});

		// Assert
		assert.equal(adminRouteRes.status, 403);
		assert.equal(informesRes.status, 403);
		assert.equal(tipoMaquinaRes.status, 200);
	});

	it("RBAC bloquea con 403 la edición de usuarios si no es Super Administrador", async () => {
		// Arrange
		const adminHeaders = buildBearerHeader({
			id: 2,
			roles: [{ id_rol: 2, nombre_rol: "Administrador" }],
		});

		// Act
		const response = await client.request("PUT", "/api/usuarios/7", {
			headers: adminHeaders,
			body: { nombre: "Modificado" },
		});

		// Assert
		assert.equal(response.status, 403);
		assert.match(response.body.message, /Super Administrador/);
	});

	it("POST /api/cajas/movimientos autenticado responde 400 cuando faltan campos obligatorios", async () => {
		// Arrange
		const headers = buildBearerHeader();
		const payload = { id_caja: 1, monto: 0 };

		// Act
		const response = await client.request("POST", "/api/cajas/movimientos", {
			headers,
			body: payload,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.error, "Campo requerido faltante");
	});

	it("POST /api/inventario/ajuste autenticado responde 400 si tipo de ajuste es inválido", async (t) => {
		// Arrange
		mockPoolTransaction(t);
		const headers = buildBearerHeader();
		const payload = { tipo: "otro", id_bodega: 1, id_producto: 2, cantidad: 5 };

		// Act
		const response = await client.request("POST", "/api/inventario/ajuste", {
			headers,
			body: payload,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.success, false);
		assert.match(response.body.message, /tipo debe ser/);
	});
});
