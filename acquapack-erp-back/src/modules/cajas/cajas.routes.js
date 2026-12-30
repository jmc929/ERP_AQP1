const express = require("express");
const {
	obtenerCajas,
	obtenerCajaPorId,
	obtenerMovimientosCaja,
	obtenerHistorialCaja,
	obtenerTodosLosMovimientos,
	obtenerTiposMovimiento,
	crearMovimientoCaja,
} = require("./cajas.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const permVerCajas = requirePermission("cajas.ver");
const permMovimientosCaja = requirePermission("cajas.movimientos");

const cajasRoutes = express.Router();

cajasRoutes.get("/", requireAnyPermission(["cajas.ver", "cajas.movimientos"]), obtenerCajas);
cajasRoutes.get("/tipos-movimiento", permMovimientosCaja, obtenerTiposMovimiento);
cajasRoutes.post("/movimientos", permMovimientosCaja, crearMovimientoCaja);
cajasRoutes.get("/movimientos/todos", permVerCajas, obtenerTodosLosMovimientos);
cajasRoutes.get("/:id", permVerCajas, obtenerCajaPorId);
cajasRoutes.get("/:id/movimientos", permVerCajas, obtenerMovimientosCaja);
cajasRoutes.get("/:id/historial", permVerCajas, obtenerHistorialCaja);

module.exports = { cajasRoutes };
