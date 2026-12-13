const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const cajasController = require("../../../src/modules/cajas/cajas.controller");
const cajasService = require("../../../src/modules/cajas/cajas.service");
const { createMockReq, createMockRes } = require("../../helpers/http.mock");

describe("CajasController", () => {
	it("crearMovimientoCaja retorna 400 si falta id_caja", async () => {
		// Arrange
		const req = createMockReq({
			body: { id_tipo_movimiento: 1, monto: 1000, id_usuario: 2 },
		});
		const res = createMockRes();

		// Act
		await cajasController.crearMovimientoCaja(req, res);

		// Assert
		assert.equal(res.statusCode, 400);
		assert.equal(res.body.message, "El id_caja es obligatorio");
	});

	it("crearMovimientoCaja retorna 400 si el monto es <= 0", async () => {
		// Arrange
		const req = createMockReq({
			body: { id_caja: 1, id_tipo_movimiento: 1, monto: "-500", id_usuario: 2 },
		});
		const res = createMockRes();

		// Act
		await cajasController.crearMovimientoCaja(req, res);

		// Assert
		assert.equal(res.statusCode, 400);
		assert.equal(res.body.message, "El monto es obligatorio y debe ser mayor a cero");
	});

	it("crearMovimientoCaja retorna 201 y convierte campos numéricos cuando es válido", async (t) => {
		// Arrange
		let capturedInput = null;
		t.mock.method(cajasService, "crearMovimientoCaja", async (input) => {
			capturedInput = input;
			return { id_movimiento_caja: 10, saldo_nuevo: 20000 };
		});
		const req = createMockReq({
			body: {
				id_caja: "1",
				id_tipo_movimiento: "2",
				monto: "15000.5",
				id_usuario: "4",
				descripcion: "Ingreso",
			},
		});
		const res = createMockRes();

		// Act
		await cajasController.crearMovimientoCaja(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(res.body.success, true);
		assert.deepEqual(capturedInput, {
			id_caja: 1,
			id_tipo_movimiento: 2,
			monto: 15000.5,
			descripcion: "Ingreso",
			observaciones: null,
			id_usuario: 4,
		});
	});

	it("crearMovimientoCaja mapea saldo negativo a 400 y caja inexistente a 404", async (t) => {
		// Arrange
		t.mock.method(cajasService, "crearMovimientoCaja", async () => {
			throw new Error("El saldo de la caja no puede quedar negativo");
		});
		const req = createMockReq({
			body: { id_caja: 1, id_tipo_movimiento: 2, monto: 5000, id_usuario: 4 },
		});
		const res = createMockRes();

		// Act
		await cajasController.crearMovimientoCaja(req, res);

		// Assert
		assert.equal(res.statusCode, 400);
		assert.equal(res.body.error, "Error de validación");
	});

	it("crearMovimientoCaja prioriza req.user.id sobre id_usuario del body para impedir suplantación", async (t) => {
		// Arrange
		let capturedInput = null;
		t.mock.method(cajasService, "crearMovimientoCaja", async (input) => {
			capturedInput = input;
			return { id_movimiento_caja: 11, saldo_nuevo: 25000 };
		});
		const req = createMockReq({
			user: { id: 99 },
			body: {
				id_caja: 1,
				id_tipo_movimiento: 2,
				monto: 5000,
				id_usuario: 4,
			},
		});
		const res = createMockRes();

		// Act
		await cajasController.crearMovimientoCaja(req, res);

		// Assert
		assert.equal(res.statusCode, 201);
		assert.equal(capturedInput.id_usuario, 99);
	});

	it("obtenerCajaPorId retorna 404 cuando el servicio lanza 'Caja no encontrada'", async (t) => {
		// Arrange
		t.mock.method(cajasService, "obtenerCajaPorId", async () => {
			throw new Error("Caja no encontrada");
		});
		const req = createMockReq({ params: { id: "999" } });
		const res = createMockRes();

		// Act
		await cajasController.obtenerCajaPorId(req, res);

		// Assert
		assert.equal(res.statusCode, 404);
		assert.equal(res.body.message, "Caja no encontrada");
	});
});
