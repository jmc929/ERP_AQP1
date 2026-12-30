const express = require("express");
const {
	calcularValorTotal,
	obtenerSiguienteIdFactura,
	obtenerProveedores,
	obtenerProveedoresPaginados,
	obtenerProductos,
	obtenerBodegas,
	obtenerIvas,
	obtenerRetenciones,
	crearFactura,
	obtenerFacturas,
	obtenerDetalleFactura,
	obtenerProductosXProveedor,
} = require("./compras.controller");
const { logger } = require("../../common/logger");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const permIngresarFactura = requirePermission("compras.ingresar_factura");

const comprasRoutes = express.Router();

comprasRoutes.post("/calcular-valor-total", permIngresarFactura, calcularValorTotal);
comprasRoutes.get("/siguiente-id-factura", permIngresarFactura, obtenerSiguienteIdFactura);
comprasRoutes.get(
	"/proveedores",
	requireAnyPermission([
		"compras.ingresar_factura",
		"compras.ver_factura",
		"compras.productos_x_proveedor",
	]),
	obtenerProveedores
);
comprasRoutes.get("/proveedores/buscar", permIngresarFactura, obtenerProveedoresPaginados);
comprasRoutes.get("/productos", permIngresarFactura, obtenerProductos);
comprasRoutes.get(
	"/bodegas",
	requireAnyPermission([
		"compras.ingresar_factura",
		"inventario.bodegas.ver_inventario",
		"inventario.bodegas.ajustes",
	]),
	obtenerBodegas
);
comprasRoutes.get("/ivas", permIngresarFactura, obtenerIvas);
comprasRoutes.get("/retenciones", permIngresarFactura, obtenerRetenciones);
comprasRoutes.post("/facturas", permIngresarFactura, crearFactura);
comprasRoutes.get(
	"/facturas",
	requirePermission("compras.ver_factura"),
	obtenerFacturas
);
comprasRoutes.get(
	"/facturas/:id",
	requirePermission("compras.ver_factura"),
	obtenerDetalleFactura
);
comprasRoutes.get(
	"/productos-x-proveedor",
	requirePermission("compras.productos_x_proveedor"),
	obtenerProductosXProveedor
);

logger.info("Rutas de compras registradas: GET /facturas, GET /facturas/:id, GET /productos-x-proveedor");

module.exports = { comprasRoutes };
