const express = require("express");
const {
	obtenerGrupos,
	crearGrupo,
	actualizarGrupo,
	eliminarGrupo,
	obtenerFamilias,
	crearFamilia,
	actualizarFamilia,
	eliminarFamilia,
	obtenerMedidas,
	crearMedida,
	actualizarMedida,
	eliminarMedida,
	generarPDFCodigosBarras,
} = require("./configuracion-productos.controller");
const { requirePermission } = require("../../common/middlewares/auth");

const permConfigProductos = requirePermission("inventario.productos.configuracion");

const configuracionProductosRoutes = express.Router();

// Rutas para Grupos
configuracionProductosRoutes.get("/grupos", permConfigProductos, obtenerGrupos);
configuracionProductosRoutes.post("/grupos", permConfigProductos, crearGrupo);
configuracionProductosRoutes.put("/grupos/:id", permConfigProductos, actualizarGrupo);
configuracionProductosRoutes.delete("/grupos/:id", permConfigProductos, eliminarGrupo);

// Rutas para Familias
configuracionProductosRoutes.get("/familias", permConfigProductos, obtenerFamilias);
configuracionProductosRoutes.post("/familias", permConfigProductos, crearFamilia);
configuracionProductosRoutes.put("/familias/:id", permConfigProductos, actualizarFamilia);
configuracionProductosRoutes.delete("/familias/:id", permConfigProductos, eliminarFamilia);

// Rutas para Medidas
configuracionProductosRoutes.get("/medidas", permConfigProductos, obtenerMedidas);
configuracionProductosRoutes.post("/medidas", permConfigProductos, crearMedida);
configuracionProductosRoutes.put("/medidas/:id", permConfigProductos, actualizarMedida);
configuracionProductosRoutes.delete("/medidas/:id", permConfigProductos, eliminarMedida);

// Ruta para generar PDF de códigos de barras
configuracionProductosRoutes.post(
	"/generar-pdf-codigos-barras",
	requirePermission("inventario.productos.etiquetas"),
	generarPDFCodigosBarras
);

module.exports = { configuracionProductosRoutes };
