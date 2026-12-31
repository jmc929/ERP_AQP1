const express = require("express");
const {
	obtenerProductos,
	obtenerCatalogos,
	obtenerSiguienteCodigoBarras,
	obtenerProductoPorId,
	actualizarProducto,
	crearProducto,
	eliminarProducto,
	obtenerCostosPorProductos,
} = require("./productos.controller");
const { requirePermission, requireAnyPermission, requireSuperAdmin } = require("../../common/middlewares/auth");

const PERMISOS_LECTURA_PRODUCTOS = [
	"inventario.productos.catalogo",
	"inventario.productos.crear_editar",
	"inventario.productos.archivados",
	"inventario.productos.etiquetas",
];

const productosRoutes = express.Router();

productosRoutes.get(
	"/catalogos",
	requireAnyPermission(PERMISOS_LECTURA_PRODUCTOS),
	obtenerCatalogos
);
productosRoutes.get(
	"/siguiente-codigo-barras",
	requirePermission("inventario.productos.crear_editar"),
	obtenerSiguienteCodigoBarras
);
productosRoutes.get(
	"/costos",
	requirePermission("inventario.costos"),
	obtenerCostosPorProductos
);
productosRoutes.get(
	"/:id",
	requireAnyPermission(PERMISOS_LECTURA_PRODUCTOS),
	obtenerProductoPorId
);
productosRoutes.get(
	"/",
	requireAnyPermission(PERMISOS_LECTURA_PRODUCTOS),
	obtenerProductos
);
productosRoutes.put(
	"/:id",
	requireAnyPermission([
		"inventario.productos.crear_editar",
		"inventario.productos.archivados",
	]),
	actualizarProducto
);
productosRoutes.post(
	"/",
	requirePermission("inventario.productos.crear_editar"),
	crearProducto
);
productosRoutes.delete("/:id", requireSuperAdmin, eliminarProducto);

module.exports = { productosRoutes };
