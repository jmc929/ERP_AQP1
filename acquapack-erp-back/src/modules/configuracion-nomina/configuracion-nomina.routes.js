const express = require("express");
const {
	obtenerTiposHora,
	crearTipoHora,
	actualizarTipoHora,
	eliminarTipoHora,
	obtenerTiposDeduccion,
	crearTipoDeduccion,
	actualizarTipoDeduccion,
	eliminarTipoDeduccion,
	calcularAuxilioPorDias,
	obtenerValoresAuxilioTransporte,
	crearValorAuxilioTransporte,
	actualizarValorAuxilioTransporte,
	eliminarValorAuxilioTransporte,
} = require("./configuracion-nomina.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const permConfigNomina = requirePermission("gestion_humana.nomina.configuracion");

const configuracionNominaRoutes = express.Router();

// Rutas para Tipo Hora
configuracionNominaRoutes.get("/tipo-hora", permConfigNomina, obtenerTiposHora);
configuracionNominaRoutes.post("/tipo-hora", permConfigNomina, crearTipoHora);
configuracionNominaRoutes.put("/tipo-hora/:id", permConfigNomina, actualizarTipoHora);
configuracionNominaRoutes.delete("/tipo-hora/:id", permConfigNomina, eliminarTipoHora);

// Rutas para Tipo Deducción
configuracionNominaRoutes.get("/tipo-deduccion", permConfigNomina, obtenerTiposDeduccion);
configuracionNominaRoutes.post("/tipo-deduccion", permConfigNomina, crearTipoDeduccion);
configuracionNominaRoutes.put("/tipo-deduccion/:id", permConfigNomina, actualizarTipoDeduccion);
configuracionNominaRoutes.delete("/tipo-deduccion/:id", permConfigNomina, eliminarTipoDeduccion);

// Rutas para Valor Auxilio Transporte (calcular también es consumido por HacerNomina.tsx)
configuracionNominaRoutes.get(
	"/valor-auxilio-transporte/calcular",
	requireAnyPermission([
		"gestion_humana.nomina.hacer",
		"gestion_humana.nomina.configuracion",
	]),
	calcularAuxilioPorDias
);
configuracionNominaRoutes.get(
	"/valor-auxilio-transporte",
	permConfigNomina,
	obtenerValoresAuxilioTransporte
);
configuracionNominaRoutes.post(
	"/valor-auxilio-transporte",
	permConfigNomina,
	crearValorAuxilioTransporte
);
configuracionNominaRoutes.put(
	"/valor-auxilio-transporte/:id",
	permConfigNomina,
	actualizarValorAuxilioTransporte
);
configuracionNominaRoutes.delete(
	"/valor-auxilio-transporte/:id",
	permConfigNomina,
	eliminarValorAuxilioTransporte
);

module.exports = { configuracionNominaRoutes };
