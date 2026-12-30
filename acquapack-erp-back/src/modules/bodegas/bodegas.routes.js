const express = require("express");
const {
	obtenerBodegas,
	obtenerBodegaPorId,
	obtenerCatalogos,
	crearBodega,
	actualizarBodega,
	cambiarEstadoBodega,
	obtenerProductosPorBodega,
	realizarTraslado,
	obtenerMovimientosKardex,
} = require("./bodegas.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const PERMISOS_LECTURA_BODEGAS = [
	"inventario.bodegas.ver_inventario",
	"inventario.bodegas.traslados",
	"inventario.bodegas.gestionar",
	"inventario.bodegas.ajustes",
];

const bodegasRoutes = express.Router();

// Rutas sin parámetros primero
bodegasRoutes.get(
	"/catalogos",
	requireAnyPermission(PERMISOS_LECTURA_BODEGAS),
	obtenerCatalogos
);
bodegasRoutes.post(
	"/traslado",
	requirePermission("inventario.bodegas.traslados"),
	realizarTraslado
);
bodegasRoutes.get("/", requireAnyPermission(PERMISOS_LECTURA_BODEGAS), obtenerBodegas);
bodegasRoutes.post(
	"/",
	requirePermission("inventario.bodegas.gestionar"),
	crearBodega
);

// Rutas con sub-rutas específicas
bodegasRoutes.get(
	"/:id/movimientos-kardex",
	requirePermission("inventario.bodegas.ver_inventario"),
	obtenerMovimientosKardex
);
bodegasRoutes.get(
	"/:id/productos",
	requireAnyPermission([
		"inventario.bodegas.ver_inventario",
		"inventario.bodegas.traslados",
		"inventario.bodegas.ajustes",
	]),
	obtenerProductosPorBodega
);
bodegasRoutes.patch(
	"/:id/estado",
	requirePermission("inventario.bodegas.gestionar"),
	cambiarEstadoBodega
);

// Rutas genéricas con parámetros al final
bodegasRoutes.get(
	"/:id",
	requireAnyPermission(PERMISOS_LECTURA_BODEGAS),
	obtenerBodegaPorId
);
bodegasRoutes.put(
	"/:id",
	requirePermission("inventario.bodegas.gestionar"),
	actualizarBodega
);

module.exports = { bodegasRoutes };
