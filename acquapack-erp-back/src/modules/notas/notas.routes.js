const express = require("express");
const {
	obtenerNotasPorUsuario,
	obtenerTodasLasNotas,
	obtenerNotaPorId,
	crearNota,
	actualizarNota,
	eliminarNota,
} = require("./notas.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const permVerNotas = requireAnyPermission(["notas.ver", "notas.gestionar"]);
const permGestionarNotas = requirePermission("notas.gestionar");

const notasRoutes = express.Router();

notasRoutes.get("/", permVerNotas, obtenerTodasLasNotas);
notasRoutes.get("/usuario/:idUsuario", permVerNotas, obtenerNotasPorUsuario);
notasRoutes.get("/:id", permVerNotas, obtenerNotaPorId);
notasRoutes.post("/", permGestionarNotas, crearNota);
notasRoutes.put("/:id", permGestionarNotas, actualizarNota);
notasRoutes.delete("/:id", permGestionarNotas, eliminarNota);

module.exports = { notasRoutes };
