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
const { logger } = require("../common/logger");
const { requireAuth, denyOperarioOnly } = require("../common/middlewares/auth");

const routes = express.Router();

// Rutas públicas (salud y autenticación)
routes.use("/health", healthRouter);
routes.use("/auth", authRouter);

// Rutas autenticadas con acceso parcial para operarios de planta (RBAC granular dentro del router)
routes.use("/produccion", requireAuth, produccionRouter);
routes.use("/configuracion-produccion", requireAuth, configuracionProduccionRouter);
routes.use("/conteo-inventario", requireAuth, conteoInventarioRouter);

// Rutas administrativas (requieren JWT y bloquean perfil exclusivo de operario de planta)
routes.use("/compras", requireAuth, denyOperarioOnly, comprasRouter);
routes.use("/usuarios", requireAuth, denyOperarioOnly, usuariosRouter);
routes.use("/productos", requireAuth, denyOperarioOnly, productosRouter);
routes.use("/configuracion-productos", requireAuth, denyOperarioOnly, configuracionProductosRouter);
routes.use("/configuracion-usuarios", requireAuth, denyOperarioOnly, configuracionUsuariosRoutes);
routes.use("/configuracion-proveedores", requireAuth, denyOperarioOnly, configuracionProveedoresRoutes);
routes.use("/configuracion-clientes", requireAuth, denyOperarioOnly, configuracionClientesRoutes);
routes.use("/configuracion-nomina", requireAuth, denyOperarioOnly, configuracionNominaRouter);
routes.use("/nomina", requireAuth, denyOperarioOnly, nominaRouter);
routes.use("/tareas", requireAuth, denyOperarioOnly, tareasRoutes);
routes.use("/proveedores", requireAuth, denyOperarioOnly, proveedoresRoutes);
routes.use("/clientes", requireAuth, denyOperarioOnly, clientesRoutes);
routes.use("/bodegas", requireAuth, denyOperarioOnly, bodegasRoutes);
routes.use("/inventario", requireAuth, denyOperarioOnly, inventarioRouter);
routes.use("/ventas", requireAuth, denyOperarioOnly, ventasRouter);
routes.use("/notas", requireAuth, denyOperarioOnly, notasRoutes);
routes.use("/cajas", requireAuth, denyOperarioOnly, cajasRouter);
routes.use("/configuracion-cajas", requireAuth, denyOperarioOnly, configuracionCajasRouter);
routes.use("/dashboard", requireAuth, denyOperarioOnly, dashboardRouter);

// Log para verificar que las rutas se cargaron
logger.info("Rutas cargadas: /health, /compras, /auth, /usuarios, /productos, /configuracion-productos, /configuracion-usuarios, /configuracion-proveedores, /configuracion-clientes, /configuracion-nomina, /configuracion-produccion, /produccion, /nomina, /tareas, /proveedores, /clientes, /bodegas, /inventario, /ventas, /notas, /cajas, /configuracion-cajas, /conteo-inventario, /dashboard");

module.exports = { routes };

