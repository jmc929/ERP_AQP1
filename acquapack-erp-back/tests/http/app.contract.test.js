const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// Instalar mock de Prisma antes de importar Express app (que monta produccion)
const { installPrismaMock } = require("../helpers/prisma.mock");
installPrismaMock();

const app = require("../../src/app");
const { mockPoolQuery, mockPoolTransaction } = require("../helpers/db.mock");
const { createHttpTestClient } = require("../helpers/http.mock");

describe("Contrato HTTP de Express (src/app.js)", () => {
	let client;

	before(async () => {
		client = await createHttpTestClient(app);
	});

	after(async () => {
		await client.close();
	});

	it("GET /api/health responde 200 con estado del servicio", async () => {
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

	it("POST /api/auth/login autentica correctamente vía HTTP 200", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({
			rows: [
				{
					id_usuarios: 1,
					documento: "102030",
					nombre: "Admin",
					apellido: "Test",
					correo_electronico: "admin@example.com",
					id_estado: 1,
					roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }],
				},
			],
		}));

		// Act
		const response = await client.request("POST", "/api/auth/login", {
			body: { documento: "102030", password: "demo" },
		});

		// Assert
		assert.equal(response.status, 200);
		assert.equal(response.body.success, true);
		assert.equal(response.body.usuario.documento, "102030");
	});

	it("POST /api/cajas/movimientos responde 400 cuando faltan campos obligatorios", async () => {
		// Arrange
		const payload = { id_caja: 1, monto: 0 };

		// Act
		const response = await client.request("POST", "/api/cajas/movimientos", {
			body: payload,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.error, "Campo requerido faltante");
	});

	it("POST /api/inventario/ajuste responde 400 si tipo de ajuste es inválido", async (t) => {
		// Arrange
		mockPoolTransaction(t);
		const payload = { tipo: "otro", id_bodega: 1, id_producto: 2, cantidad: 5 };

		// Act
		const response = await client.request("POST", "/api/inventario/ajuste", {
			body: payload,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.success, false);
		assert.match(response.body.message, /tipo debe ser/);
	});
});
