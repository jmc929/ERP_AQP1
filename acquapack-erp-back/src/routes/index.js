const express = require("express");
const { healthRouter } = require("../modules/health");
const { comprasRouter } = require("../modules/compras");
const { authRouter } = require("../modules/auth");
const { usuariosRouter } = require("../modules/usuarios");
const { productosRouter } = require("../modules/productos");
const { configuracionProductosRouter } = require("../modules/configuracion-productos");
const { configuracionUsuariosRoutes } = require("../modules/configuracion-usuarios");
const { configuracionProveedoresRoutes } = require("../modules/configuracion-proveedores");
const { configuracionClientesRoutes } = require("../modules/configuracion-clientes");
const { configuracionNominaRouter } = require("../modules/configuracion-nomina");
const { configuracionProduccionRouter } = require("../modules/configuracion-produccion");
const { produccionRouter } = require("../modules/produccion");
const { nominaRouter } = require("../modules/nomina");
const { tareasRoutes } = require("../modules/tareas");
const { proveedoresRoutes } = require("../modules/proveedores");
const { clientesRoutes } = require("../modules/clientes");
const { bodegasRoutes } = require("../modules/bodegas");
const { inventarioRouter } = require("../modules/inventario");
const { ventasRouter } = require("../modules/ventas");
const { notasRoutes } = require("../modules/notas");
const { cajasRouter } = require("../modules/cajas");
const { configuracionCajasRouter } = require("../modules/configuracion-cajas");
const { conteoInventarioRouter } = require("../modules/conteo-inventario");
const { dashboardRouter } = require("../modules/dashboard");
const { nivelesAccesoRouter } = require("../modules/niveles-acceso");
const { logger } = require("../common/logger");
const { requireAuth, requirePermission } = require("../common/middlewares/auth");

const routes = express.Router();

// Rutas públicas (salud y autenticación)
routes.use("/health", healthRouter);
routes.use("/auth", authRouter);

// Módulo de Niveles de Acceso (incluye /mis-permisos para todo autenticado y gestión protegida)
routes.use("/niveles-acceso", requireAuth, nivelesAccesoRouter);

// Módulos con RBAC granular por endpoint dentro de su router
routes.use("/produccion", requireAuth, produccionRouter);
routes.use("/configuracion-produccion", requireAuth, configuracionProduccionRouter);
routes.use("/conteo-inventario", requireAuth, conteoInventarioRouter);
routes.use("/compras", requireAuth, comprasRouter);
routes.use("/usuarios", requireAuth, usuariosRouter);
routes.use("/productos", requireAuth, productosRouter);
routes.use("/configuracion-productos", requireAuth, configuracionProductosRouter);
routes.use("/configuracion-usuarios", requireAuth, configuracionUsuariosRoutes);
routes.use("/configuracion-nomina", requireAuth, configuracionNominaRouter);
routes.use("/nomina", requireAuth, nominaRouter);
routes.use("/tareas", requireAuth, tareasRoutes);
routes.use("/bodegas", requireAuth, bodegasRoutes);
routes.use("/ventas", requireAuth, ventasRouter);
routes.use("/notas", requireAuth, notasRoutes);
routes.use("/cajas", requireAuth, cajasRouter);

// Módulos con permiso único de pantalla/submódulo
routes.use(
	"/configuracion-proveedores",
	requireAuth,
	requirePermission("compras.configuracion_proveedores"),
	configuracionProveedoresRoutes
);
routes.use(
	"/configuracion-clientes",
	requireAuth,
	requirePermission("ventas.configuracion_clientes"),
	configuracionClientesRoutes
);
routes.use(
	"/proveedores",
	requireAuth,
	requirePermission("compras.gestionar_proveedores"),
	proveedoresRoutes
);
routes.use(
	"/clientes",
	requireAuth,
	requirePermission("ventas.gestionar_clientes"),
	clientesRoutes
);
routes.use(
	"/inventario",
	requireAuth,
	requirePermission("inventario.bodegas.ajustes"),
	inventarioRouter
);
routes.use(
	"/configuracion-cajas",
	requireAuth,
	requirePermission("cajas.configuracion"),
	configuracionCajasRouter
);
routes.use("/dashboard", requireAuth, requirePermission("inicio"), dashboardRouter);

logger.info(
	"Rutas cargadas con RBAC dinámico (Niveles de Acceso): /health, /auth, /niveles-acceso, /produccion, /configuracion-produccion, /conteo-inventario, /compras, /usuarios, /productos, /configuracion-productos, /configuracion-usuarios, /configuracion-proveedores, /configuracion-clientes, /configuracion-nomina, /nomina, /tareas, /proveedores, /clientes, /bodegas, /inventario, /ventas, /notas, /cajas, /configuracion-cajas, /dashboard"
);

module.exports = { routes };
