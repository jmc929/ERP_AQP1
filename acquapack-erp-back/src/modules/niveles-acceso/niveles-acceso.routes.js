const express = require("express");
const {
	obtenerMisPermisos,
	obtenerMatrizNivelesAcceso,
	actualizarPermisosRol,
	asignarUsuarioARol,
	quitarUsuarioDeRol,
} = require("./niveles-acceso.controller");
const { requirePermission } = require("../../common/middlewares/auth");

const nivelesAccesoRoutes = express.Router();

// Cualquier usuario autenticado puede consultar sus propios permisos efectivos
nivelesAccesoRoutes.get("/mis-permisos", obtenerMisPermisos);

// Gestión de matriz de niveles de acceso y usuarios por rol
nivelesAccesoRoutes.get(
	"/",
	requirePermission("gestion_humana.niveles_acceso"),
	obtenerMatrizNivelesAcceso
);
nivelesAccesoRoutes.put(
	"/roles/:idRol/permisos",
	requirePermission("gestion_humana.niveles_acceso"),
	actualizarPermisosRol
);
nivelesAccesoRoutes.post(
	"/roles/:idRol/usuarios",
	requirePermission("gestion_humana.niveles_acceso"),
	asignarUsuarioARol
);
nivelesAccesoRoutes.delete(
	"/roles/:idRol/usuarios/:idUsuario",
	requirePermission("gestion_humana.niveles_acceso"),
	quitarUsuarioDeRol
);

module.exports = { nivelesAccesoRoutes };
