const express = require("express");
const {
	calcularValorTotal,
	obtenerSiguienteIdSalida,
	obtenerClientes,
	obtenerClientesPaginados,
	obtenerProductos,
	obtenerBodegas,
	obtenerIvas,
	obtenerRetenciones,
	crearSalida,
	obtenerSalidas,
	obtenerDetalleSalida,
} = require("./ventas.controller");
const { logger } = require("../../common/logger");
const { requirePermission } = require("../../common/middlewares/auth");

const permCrearVenta = requirePermission("ventas.venta_producto");
const permVerVentas = requirePermission("ventas.ver_ventas");

const ventasRoutes = express.Router();

ventasRoutes.post("/calcular-valor-total", permCrearVenta, calcularValorTotal);
ventasRoutes.get("/siguiente-id-salida", permCrearVenta, obtenerSiguienteIdSalida);
ventasRoutes.get("/clientes", permCrearVenta, obtenerClientes);
ventasRoutes.get("/clientes/buscar", permCrearVenta, obtenerClientesPaginados);
ventasRoutes.get("/productos", permCrearVenta, obtenerProductos);
ventasRoutes.get("/bodegas", permCrearVenta, obtenerBodegas);
ventasRoutes.get("/ivas", permCrearVenta, obtenerIvas);
ventasRoutes.get("/retenciones", permCrearVenta, obtenerRetenciones);
ventasRoutes.post("/salidas", permCrearVenta, crearSalida);
ventasRoutes.get("/salidas", permVerVentas, obtenerSalidas);
ventasRoutes.get("/salidas/:id", permVerVentas, obtenerDetalleSalida);

logger.info("Rutas de ventas registradas: GET /salidas, GET /salidas/:id, POST /salidas");

module.exports = { ventasRoutes };
