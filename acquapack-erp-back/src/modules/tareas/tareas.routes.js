const express = require("express");
const {
	obtenerTareas,
	obtenerTareasPorUsuario,
	crearTarea,
	actualizarTarea,
	cambiarEstadoTarea,
	eliminarTarea,
} = require("./tareas.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const permVerTareas = requireAnyPermission(["gestion_tareas.ver", "gestion_tareas.gestionar"]);
const permGestionarTareas = requirePermission("gestion_tareas.gestionar");

const tareasRoutes = express.Router();

tareasRoutes.get("/", permVerTareas, obtenerTareas);
tareasRoutes.get("/usuario/:idUsuario", permVerTareas, obtenerTareasPorUsuario);
tareasRoutes.post("/", permGestionarTareas, crearTarea);
tareasRoutes.put("/:id", permGestionarTareas, actualizarTarea);
tareasRoutes.patch("/:id/estado", permGestionarTareas, cambiarEstadoTarea);
tareasRoutes.delete("/:id", permGestionarTareas, eliminarTarea);

module.exports = { tareasRoutes };
