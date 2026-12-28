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
const { denyOperarioOnly } = require("../../common/middlewares/auth");

const uploadExcel = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: 10 * 1024 * 1024 },
	fileFilter: (req, file, cb) => {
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

// Rutas accesibles para operarios y administradores (JWT ya verificado en routes/index.js)
conteoInventarioRoutes.get("/config", obtenerConfig);
conteoInventarioRoutes.get("/productos", buscarProductos);
// Permite operarios únicamente cuando config.permitir_agregar_operarios = true
conteoInventarioRoutes.post("/productos", agregarProducto);
conteoInventarioRoutes.post("/contar", registrarConteo);
// Permite operarios únicamente cuando config.permitir_correccion_operarios = true
conteoInventarioRoutes.post("/corregir", registrarCorreccion);

// Rutas exclusivas de administración
conteoInventarioRoutes.put("/config", denyOperarioOnly, actualizarConfig);
conteoInventarioRoutes.post(
	"/importar-excel",
	denyOperarioOnly,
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
conteoInventarioRoutes.get("/plantilla-excel", denyOperarioOnly, descargarPlantillaExcel);
conteoInventarioRoutes.get("/resumen", denyOperarioOnly, obtenerResumen);
conteoInventarioRoutes.get("/movimientos", denyOperarioOnly, obtenerMovimientos);
conteoInventarioRoutes.get("/exportar-excel", denyOperarioOnly, exportarExcelResultados);
conteoInventarioRoutes.get(
	"/exportar-formato-importacion",
	denyOperarioOnly,
	exportarExcelFormatoImportacion
);
conteoInventarioRoutes.delete("/reiniciar", denyOperarioOnly, reiniciarConteo);

module.exports = { conteoInventarioRoutes };
