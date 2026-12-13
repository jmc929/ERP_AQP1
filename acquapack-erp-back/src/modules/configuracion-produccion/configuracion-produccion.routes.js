const express = require("express");
const {
	obtenerTiposMaquina,
	crearTipoMaquina,
	actualizarTipoMaquina,
	eliminarTipoMaquina,
	obtenerMaquinas,
	crearMaquina,
	actualizarMaquina,
	eliminarMaquina
} = require("./configuracion-produccion.controller");

const { denyOperarioOnly } = require("../../common/middlewares/auth");

const configuracionProduccionRoutes = express.Router();

// Rutas para tipo_maquina (GET requerido por pantallas de operario en planta)
configuracionProduccionRoutes.get("/tipo-maquina", obtenerTiposMaquina);
configuracionProduccionRoutes.post("/tipo-maquina", denyOperarioOnly, crearTipoMaquina);
configuracionProduccionRoutes.put("/tipo-maquina/:id", denyOperarioOnly, actualizarTipoMaquina);
configuracionProduccionRoutes.delete("/tipo-maquina/:id", denyOperarioOnly, eliminarTipoMaquina);

// Rutas para maquinas (solo roles administrativos)
configuracionProduccionRoutes.get("/maquina", denyOperarioOnly, obtenerMaquinas);
configuracionProduccionRoutes.post("/maquina", denyOperarioOnly, crearMaquina);
configuracionProduccionRoutes.put("/maquina/:id", denyOperarioOnly, actualizarMaquina);
configuracionProduccionRoutes.delete("/maquina/:id", denyOperarioOnly, eliminarMaquina);

module.exports = { configuracionProduccionRoutes };

