const express = require("express");
const {
	obtenerNominas,
	obtenerNominaPorId,
	crearNomina,
	obtenerTrabajadores,
	obtenerEstadosNomina,
	obtenerTiposHora,
	obtenerTiposDeduccion,
	enviarNominaPorEmail,
	upload,
} = require("./nomina.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const nominaRoutes = express.Router();

nominaRoutes.get("/", requirePermission("gestion_humana.nomina.ver"), obtenerNominas);
nominaRoutes.get(
	"/trabajadores",
	requireAnyPermission(["gestion_humana.nomina.hacer", "gestion_humana.nomina.ver"]),
	obtenerTrabajadores
);
nominaRoutes.get(
	"/estados",
	requireAnyPermission(["gestion_humana.nomina.hacer", "gestion_humana.nomina.ver"]),
	obtenerEstadosNomina
);
nominaRoutes.get(
	"/tipos-hora",
	requireAnyPermission(["gestion_humana.nomina.hacer", "gestion_humana.nomina.ver"]),
	obtenerTiposHora
);
nominaRoutes.get(
	"/tipos-deduccion",
	requireAnyPermission(["gestion_humana.nomina.hacer", "gestion_humana.nomina.ver"]),
	obtenerTiposDeduccion
);
nominaRoutes.get("/:id", requirePermission("gestion_humana.nomina.ver"), obtenerNominaPorId);
nominaRoutes.post("/crear", requirePermission("gestion_humana.nomina.hacer"), crearNomina);
nominaRoutes.post(
	"/enviar-email",
	requirePermission("gestion_humana.nomina.ver"),
	upload.single("pdf"),
	enviarNominaPorEmail
);

module.exports = { nominaRoutes };
