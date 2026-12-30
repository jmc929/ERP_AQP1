const express = require("express");
const {
	obtenerTiposMaquina,
	crearTipoMaquina,
	actualizarTipoMaquina,
	eliminarTipoMaquina,
	obtenerMaquinas,
	crearMaquina,
	actualizarMaquina,
	eliminarMaquina,
} = require("./configuracion-produccion.controller");

const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const PERMISOS_LECTURA_TIPOS_MAQUINA = [
	"produccion",
	"produccion.agregar",
	"produccion.paro_maquina",
	"produccion.ver",
	"produccion.informes",
	"produccion.ver_paros",
	"produccion.corregir",
	"produccion.configuracion",
];

const configuracionProduccionRoutes = express.Router();

// GET tipo-maquina requerido por pantallas operativas y de supervisión de producción
configuracionProduccionRoutes.get(
	"/tipo-maquina",
	requireAnyPermission(PERMISOS_LECTURA_TIPOS_MAQUINA),
	obtenerTiposMaquina
);
configuracionProduccionRoutes.post(
	"/tipo-maquina",
	requirePermission("produccion.configuracion"),
	crearTipoMaquina
);
configuracionProduccionRoutes.put(
	"/tipo-maquina/:id",
	requirePermission("produccion.configuracion"),
	actualizarTipoMaquina
);
configuracionProduccionRoutes.delete(
	"/tipo-maquina/:id",
	requirePermission("produccion.configuracion"),
	eliminarTipoMaquina
);

// Rutas para administración de máquinas
configuracionProduccionRoutes.get(
	"/maquina",
	requirePermission("produccion.configuracion"),
	obtenerMaquinas
);
configuracionProduccionRoutes.post(
	"/maquina",
	requirePermission("produccion.configuracion"),
	crearMaquina
);
configuracionProduccionRoutes.put(
	"/maquina/:id",
	requirePermission("produccion.configuracion"),
	actualizarMaquina
);
configuracionProduccionRoutes.delete(
	"/maquina/:id",
	requirePermission("produccion.configuracion"),
	eliminarMaquina
);

module.exports = { configuracionProduccionRoutes };
