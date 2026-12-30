const express = require("express");
const multer = require("multer");
const {
	obtenerConfig,
	actualizarConfig,
	agregarProducto,
	buscarProductos,
	importarExcel,
	registrarConteo,
	registrarCorreccion,
	obtenerResumen,
	obtenerMovimientos,
	reiniciarConteo,
	descargarPlantillaExcel,
	exportarExcelResultados,
	exportarExcelFormatoImportacion,
} = require("./conteo-inventario.controller");
const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");

const uploadExcel = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 10 * 1024 * 1024 },
	fileFilter: (_req, file, cb) => {
		const nombre = String(file?.originalname || "").toLowerCase();
		if (nombre.endsWith(".xlsx") || nombre.endsWith(".csv") || nombre.endsWith(".txt")) {
			return cb(null, true);
		}
		const err = new Error("Solo se permiten archivos .xlsx o .csv");
		err.statusCode = 400;
		return cb(err);
	},
});

const conteoInventarioRoutes = express.Router();

// Configuración consultable por sesión autenticada (usado por Dashboard y pantallas de conteo)
conteoInventarioRoutes.get("/config", obtenerConfig);
conteoInventarioRoutes.get(
	"/productos",
	requireAnyPermission([
		"inventario.conteo.contar",
		"inventario.conteo.corregir",
		"inventario.conteo.resultados",
	]),
	buscarProductos
);
// Permite operarios únicamente cuando config.permitir_agregar_operarios = true
conteoInventarioRoutes.post(
	"/productos",
	requireAnyPermission(["inventario.conteo.contar", "inventario.conteo.resultados"]),
	agregarProducto
);
conteoInventarioRoutes.post(
	"/contar",
	requirePermission("inventario.conteo.contar"),
	registrarConteo
);
// Permite operarios únicamente cuando config.permitir_correccion_operarios = true
conteoInventarioRoutes.post(
	"/corregir",
	requirePermission("inventario.conteo.corregir"),
	registrarCorreccion
);

// Rutas de supervisión, consolidado y Excel del conteo
conteoInventarioRoutes.put(
	"/config",
	requirePermission("inventario.conteo.resultados"),
	actualizarConfig
);
conteoInventarioRoutes.post(
	"/importar-excel",
	requirePermission("inventario.conteo.resultados"),
	(req, res, next) => {
		uploadExcel.single("archivo")(req, res, (err) => {
			if (err) {
				return res.status(err.statusCode || 400).json({
					success: false,
					error: err.message || "Error al subir archivo",
				});
			}
			return next();
		});
	},
	importarExcel
);
conteoInventarioRoutes.get(
	"/plantilla-excel",
	requirePermission("inventario.conteo.resultados"),
	descargarPlantillaExcel
);
conteoInventarioRoutes.get(
	"/resumen",
	requirePermission("inventario.conteo.resultados"),
	obtenerResumen
);
conteoInventarioRoutes.get(
	"/movimientos",
	requirePermission("inventario.conteo.resultados"),
	obtenerMovimientos
);
conteoInventarioRoutes.get(
	"/exportar-excel",
	requirePermission("inventario.conteo.resultados"),
	exportarExcelResultados
);
conteoInventarioRoutes.get(
	"/exportar-formato-importacion",
	requirePermission("inventario.conteo.resultados"),
	exportarExcelFormatoImportacion
);
conteoInventarioRoutes.delete(
	"/reiniciar",
	requirePermission("inventario.conteo.resultados"),
	reiniciarConteo
);

module.exports = { conteoInventarioRoutes };
