const express = require("express");
const {
	obtenerTiposIdentificacion,
	crearTipoIdentificacion,
	actualizarTipoIdentificacion,
	eliminarTipoIdentificacion,
	obtenerTiposContrato,
	crearTipoContrato,
	actualizarTipoContrato,
	eliminarTipoContrato,
	obtenerEstadosCiviles,
	crearEstadoCivil,
	actualizarEstadoCivil,
	eliminarEstadoCivil,
	obtenerArls,
	crearArl,
	actualizarArl,
	eliminarArl,
	obtenerEpss,
	crearEps,
	actualizarEps,
	eliminarEps,
	obtenerCajasCompensacion,
	crearCajaCompensacion,
	actualizarCajaCompensacion,
	eliminarCajaCompensacion,
	obtenerFondosPensiones,
	crearFondoPensiones,
	actualizarFondoPensiones,
	eliminarFondoPensiones,
	obtenerRoles,
	crearRol,
	actualizarRol,
	eliminarRol,
	obtenerTiposDocumentoUsuario,
	crearTipoDocumentoUsuario,
	actualizarTipoDocumentoUsuario,
	eliminarTipoDocumentoUsuario,
} = require("./configuracion-usuarios.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const permConfig = requirePermission("gestion_humana.usuarios.configuracion");

const configuracionUsuariosRoutes = express.Router();

// Rutas de lectura compartidas con Crear/Editar Usuarios, Expediente y Niveles de Acceso
configuracionUsuariosRoutes.get(
	"/rol",
	requireAnyPermission([
		"gestion_humana.usuarios.configuracion",
		"gestion_humana.usuarios.crear",
		"gestion_humana.usuarios.editar",
		"gestion_humana.niveles_acceso",
	]),
	obtenerRoles
);
configuracionUsuariosRoutes.get(
	"/tipo-documento-usuario",
	requireAnyPermission([
		"gestion_humana.usuarios.configuracion",
		"gestion_humana.usuarios.crear",
		"gestion_humana.usuarios.expediente",
	]),
	obtenerTiposDocumentoUsuario
);

// Resto de catálogos de configuración de usuarios
configuracionUsuariosRoutes.get("/tipo-identificacion", permConfig, obtenerTiposIdentificacion);
configuracionUsuariosRoutes.post("/tipo-identificacion", permConfig, crearTipoIdentificacion);
configuracionUsuariosRoutes.put("/tipo-identificacion/:id", permConfig, actualizarTipoIdentificacion);
configuracionUsuariosRoutes.delete("/tipo-identificacion/:id", permConfig, eliminarTipoIdentificacion);

configuracionUsuariosRoutes.get("/tipo-contrato", permConfig, obtenerTiposContrato);
configuracionUsuariosRoutes.post("/tipo-contrato", permConfig, crearTipoContrato);
configuracionUsuariosRoutes.put("/tipo-contrato/:id", permConfig, actualizarTipoContrato);
configuracionUsuariosRoutes.delete("/tipo-contrato/:id", permConfig, eliminarTipoContrato);

configuracionUsuariosRoutes.get("/estado-civil", permConfig, obtenerEstadosCiviles);
configuracionUsuariosRoutes.post("/estado-civil", permConfig, crearEstadoCivil);
configuracionUsuariosRoutes.put("/estado-civil/:id", permConfig, actualizarEstadoCivil);
configuracionUsuariosRoutes.delete("/estado-civil/:id", permConfig, eliminarEstadoCivil);

configuracionUsuariosRoutes.get("/arl", permConfig, obtenerArls);
configuracionUsuariosRoutes.post("/arl", permConfig, crearArl);
configuracionUsuariosRoutes.put("/arl/:id", permConfig, actualizarArl);
configuracionUsuariosRoutes.delete("/arl/:id", permConfig, eliminarArl);

configuracionUsuariosRoutes.get("/eps", permConfig, obtenerEpss);
configuracionUsuariosRoutes.post("/eps", permConfig, crearEps);
configuracionUsuariosRoutes.put("/eps/:id", permConfig, actualizarEps);
configuracionUsuariosRoutes.delete("/eps/:id", permConfig, eliminarEps);

configuracionUsuariosRoutes.get("/caja-compensacion", permConfig, obtenerCajasCompensacion);
configuracionUsuariosRoutes.post("/caja-compensacion", permConfig, crearCajaCompensacion);
configuracionUsuariosRoutes.put("/caja-compensacion/:id", permConfig, actualizarCajaCompensacion);
configuracionUsuariosRoutes.delete("/caja-compensacion/:id", permConfig, eliminarCajaCompensacion);

configuracionUsuariosRoutes.get("/fondo-pensiones", permConfig, obtenerFondosPensiones);
configuracionUsuariosRoutes.post("/fondo-pensiones", permConfig, crearFondoPensiones);
configuracionUsuariosRoutes.put("/fondo-pensiones/:id", permConfig, actualizarFondoPensiones);
configuracionUsuariosRoutes.delete("/fondo-pensiones/:id", permConfig, eliminarFondoPensiones);

configuracionUsuariosRoutes.post(
	"/rol",
	requireAnyPermission([
		"gestion_humana.usuarios.configuracion",
		"gestion_humana.niveles_acceso",
	]),
	crearRol
);
configuracionUsuariosRoutes.put("/rol/:id", permConfig, actualizarRol);
configuracionUsuariosRoutes.delete("/rol/:id", permConfig, eliminarRol);

configuracionUsuariosRoutes.post("/tipo-documento-usuario", permConfig, crearTipoDocumentoUsuario);
configuracionUsuariosRoutes.put("/tipo-documento-usuario/:id", permConfig, actualizarTipoDocumentoUsuario);
configuracionUsuariosRoutes.delete("/tipo-documento-usuario/:id", permConfig, eliminarTipoDocumentoUsuario);

module.exports = { configuracionUsuariosRoutes };
