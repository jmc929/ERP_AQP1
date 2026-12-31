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
const { ausentismoRouter } = require("../modules/ausentismo");
const { logger } = require("../common/logger");
const {
	requireAuth,
	requirePermission,
	soloSuperAdminElimina,
} = require("../common/middlewares/auth");

const routes = express.Router();

// Rutas públicas (salud y autenticación)
routes.use("/health", healthRouter);
routes.use("/auth", authRouter);

// Módulo de Niveles de Acceso (incluye /mis-permisos para todo autenticado y gestión protegida)
routes.use("/niveles-acceso", requireAuth, nivelesAccesoRouter);

// Sesión válida + eliminación reservada a Super Administrador en todos los módulos de negocio.
// /niveles-acceso queda fuera porque su único DELETE retira un rol a un usuario, no elimina registros.
const sesionProtegida = [requireAuth, soloSuperAdminElimina];

// Módulos con RBAC granular por endpoint dentro de su router
routes.use("/produccion", sesionProtegida, produccionRouter);
routes.use("/configuracion-produccion", sesionProtegida, configuracionProduccionRouter);
routes.use("/conteo-inventario", sesionProtegida, conteoInventarioRouter);
routes.use("/compras", sesionProtegida, comprasRouter);
routes.use("/usuarios", sesionProtegida, usuariosRouter);
routes.use("/productos", sesionProtegida, productosRouter);
routes.use("/configuracion-productos", sesionProtegida, configuracionProductosRouter);
routes.use("/configuracion-usuarios", sesionProtegida, configuracionUsuariosRoutes);
routes.use("/configuracion-nomina", sesionProtegida, configuracionNominaRouter);
routes.use("/nomina", sesionProtegida, nominaRouter);
routes.use("/tareas", sesionProtegida, tareasRoutes);
routes.use("/bodegas", sesionProtegida, bodegasRoutes);
routes.use("/ventas", sesionProtegida, ventasRouter);
routes.use("/notas", sesionProtegida, notasRoutes);
routes.use("/cajas", sesionProtegida, cajasRouter);
routes.use("/ausentismo", sesionProtegida, ausentismoRouter);

// Módulos con permiso único de pantalla/submódulo
routes.use(
	"/configuracion-proveedores",
	sesionProtegida,
	requirePermission("compras.configuracion_proveedores"),
	configuracionProveedoresRoutes
);
routes.use(
	"/configuracion-clientes",
	sesionProtegida,
	requirePermission("ventas.configuracion_clientes"),
	configuracionClientesRoutes
);
routes.use(
	"/proveedores",
	sesionProtegida,
	requirePermission("compras.gestionar_proveedores"),
	proveedoresRoutes
);
routes.use(
	"/clientes",
	sesionProtegida,
	requirePermission("ventas.gestionar_clientes"),
	clientesRoutes
);
routes.use(
	"/inventario",
	sesionProtegida,
	requirePermission("inventario.bodegas.ajustes"),
	inventarioRouter
);
routes.use(
	"/configuracion-cajas",
	sesionProtegida,
	requirePermission("cajas.configuracion"),
	configuracionCajasRouter
);
routes.use("/dashboard", sesionProtegida, requirePermission("inicio"), dashboardRouter);

logger.info(
	"Rutas cargadas con RBAC dinámico (Niveles de Acceso): /health, /auth, /niveles-acceso, /produccion, /configuracion-produccion, /conteo-inventario, /compras, /usuarios, /productos, /configuracion-productos, /configuracion-usuarios, /configuracion-proveedores, /configuracion-clientes, /configuracion-nomina, /nomina, /tareas, /proveedores, /clientes, /bodegas, /inventario, /ventas, /notas, /cajas, /configuracion-cajas, /ausentismo, /dashboard"
);

module.exports = { routes };
