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
	obtenerInformeProduccion
} = require("./produccion.controller");

const { denyOperarioOnly } = require("../../common/middlewares/auth");

const produccionRoutes = express.Router();

// Catálogos y registro operativo (permitidos también para operarios de planta)
produccionRoutes.get("/turnos", obtenerTurnos);
produccionRoutes.get("/turno-actual", determinarTurno);
produccionRoutes.get("/medidas", obtenerMedidas);
produccionRoutes.get("/maquinas", obtenerMaquinas);
produccionRoutes.get("/productos", obtenerProductos);
produccionRoutes.get("/usuarios", obtenerUsuarios);
produccionRoutes.get("/catalogos", obtenerCatalogos);
produccionRoutes.post("/", crearProduccion);
produccionRoutes.post("/paros", crearParo);

// Supervisión, informes y corrección (solo roles administrativos)
produccionRoutes.get("/paros", denyOperarioOnly, obtenerParosFiltrados);
produccionRoutes.get("/informes", denyOperarioOnly, obtenerInformeProduccion);
produccionRoutes.get("/filtradas", denyOperarioOnly, obtenerProduccionesFiltradas);
produccionRoutes.get("/", denyOperarioOnly, obtenerProducciones);
produccionRoutes.get("/:id", denyOperarioOnly, obtenerProduccionPorId);
produccionRoutes.put("/:id", denyOperarioOnly, actualizarProduccion);

module.exports = { produccionRoutes };

