const express = require("express");
const {
	obtenerTurnos,
	obtenerMedidas,
	obtenerMaquinas,
	obtenerProductos,
	obtenerUsuarios,
	obtenerCatalogos,
	determinarTurno,
	crearProduccion,
	obtenerProducciones,
	obtenerProduccionesFiltradas,
	obtenerProduccionPorId,
	actualizarProduccion,
	crearParo,
	obtenerParosFiltrados,
	obtenerInformeProduccion,
} = require("./produccion.controller");

const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const PERMISOS_CUALQUIERA_PRODUCCION = [
	"produccion",
	"produccion.agregar",
	"produccion.paro_maquina",
	"produccion.ver",
	"produccion.informes",
	"produccion.ver_paros",
	"produccion.corregir",
	"produccion.configuracion",
];

const produccionRoutes = express.Router();

// Catálogos operativos (accesibles con cualquier permiso del módulo de producción)
produccionRoutes.get("/turnos", requireAnyPermission(PERMISOS_CUALQUIERA_PRODUCCION), obtenerTurnos);
produccionRoutes.get("/turno-actual", requireAnyPermission(PERMISOS_CUALQUIERA_PRODUCCION), determinarTurno);
produccionRoutes.get("/medidas", requireAnyPermission(PERMISOS_CUALQUIERA_PRODUCCION), obtenerMedidas);
produccionRoutes.get("/maquinas", requireAnyPermission(PERMISOS_CUALQUIERA_PRODUCCION), obtenerMaquinas);
produccionRoutes.get("/productos", requireAnyPermission(PERMISOS_CUALQUIERA_PRODUCCION), obtenerProductos);
produccionRoutes.get("/usuarios", requireAnyPermission(PERMISOS_CUALQUIERA_PRODUCCION), obtenerUsuarios);
produccionRoutes.get("/catalogos", requireAnyPermission(PERMISOS_CUALQUIERA_PRODUCCION), obtenerCatalogos);

// Registro operativo en planta
produccionRoutes.post("/", requirePermission("produccion.agregar"), crearProduccion);
produccionRoutes.post("/paros", requirePermission("produccion.paro_maquina"), crearParo);

// Supervisión, informes y corrección
produccionRoutes.get("/paros", requirePermission("produccion.ver_paros"), obtenerParosFiltrados);
produccionRoutes.get("/informes", requirePermission("produccion.informes"), obtenerInformeProduccion);
produccionRoutes.get(
	"/filtradas",
	requireAnyPermission(["produccion.ver", "produccion.corregir"]),
	obtenerProduccionesFiltradas
);
produccionRoutes.get(
	"/",
	requireAnyPermission(["produccion.ver", "produccion.corregir"]),
	obtenerProducciones
);
produccionRoutes.get(
	"/:id",
	requireAnyPermission(["produccion.ver", "produccion.corregir"]),
	obtenerProduccionPorId
);
produccionRoutes.put("/:id", requirePermission("produccion.corregir"), actualizarProduccion);

module.exports = { produccionRoutes };
