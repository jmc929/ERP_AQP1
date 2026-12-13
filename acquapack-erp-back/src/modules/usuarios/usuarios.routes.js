const express = require("express");
const { 
	crearUsuario, 
	obtenerCatalogos, 
	obtenerUsuarios, 
	obtenerUsuarioPorId,
	actualizarEstadoUsuario,
	actualizarUsuario,
	obtenerAlertasUsuarios
} = require("./usuarios.controller");

const { requireSuperAdmin } = require("../../common/middlewares/auth");

const usuariosRoutes = express.Router();

usuariosRoutes.get("/catalogos", obtenerCatalogos);
usuariosRoutes.get("/", obtenerUsuarios);
usuariosRoutes.get("/alertas", obtenerAlertasUsuarios);
usuariosRoutes.get("/:id", obtenerUsuarioPorId);
usuariosRoutes.post("/", crearUsuario);
usuariosRoutes.put("/:id", requireSuperAdmin, actualizarUsuario);
usuariosRoutes.patch("/:id/estado", requireSuperAdmin, actualizarEstadoUsuario);

module.exports = { usuariosRoutes };

