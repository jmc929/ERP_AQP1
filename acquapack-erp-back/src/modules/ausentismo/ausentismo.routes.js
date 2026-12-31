const express = require("express");
const multer = require("multer");
const {
	obtenerMotivos,
	crearMotivo,
	actualizarMotivo,
	eliminarMotivo,
	crearAusentismo,
	obtenerAusentismos,
	descargarDocumentoAusentismo,
	eliminarAusentismo,
} = require("./ausentismo.controller");
const {
	requirePermission,
	requireAnyPermission,
} = require("../../common/middlewares/auth");
const {
	MAX_FILE_SIZE_BYTES,
	isAllowedPdfFile,
} = require("../../common/storage/documentos.storage");

const MAX_PDF_FILES = 10;

const uploadPdfs = multer({
	storage: multer.memoryStorage(),
	limits: {
		fileSize: MAX_FILE_SIZE_BYTES,
		files: MAX_PDF_FILES,
	},
	fileFilter: (_req, file, cb) => {
		if (!isAllowedPdfFile(file)) {
			const err = new Error("Solo se permiten archivos en formato PDF (.pdf)");
			err.statusCode = 400;
			return cb(err);
		}
		return cb(null, true);
	},
});

function manejarSubidaPdfs(req, res, next) {
	uploadPdfs.array("archivos", MAX_PDF_FILES)(req, res, (err) => {
		if (!err) return next();

		let message = err.message || "Error al procesar los archivos PDF";
		if (err.code === "LIMIT_FILE_SIZE") {
			message = "Cada archivo PDF debe pesar máximo 10 MB";
		} else if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
			message = `Puedes adjuntar máximo ${MAX_PDF_FILES} archivos PDF por registro`;
		}

		return res.status(400).json({
			success: false,
			error: "Error de validación",
			message,
		});
	});
}

const ausentismoRouter = express.Router();

// Catálogo de motivos
ausentismoRouter.get(
	"/motivos",
	requireAnyPermission([
		"gestion_humana.ausentismo.registrar",
		"gestion_humana.ausentismo.ver",
		"gestion_humana.ausentismo.configuracion",
	]),
	obtenerMotivos
);
ausentismoRouter.post(
	"/motivos",
	requirePermission("gestion_humana.ausentismo.configuracion"),
	crearMotivo
);
ausentismoRouter.put(
	"/motivos/:id",
	requirePermission("gestion_humana.ausentismo.configuracion"),
	actualizarMotivo
);
ausentismoRouter.delete(
	"/motivos/:id",
	requirePermission("gestion_humana.ausentismo.configuracion"),
	eliminarMotivo
);

// Registros de ausentismo y sus documentos PDF
ausentismoRouter.post(
	"/",
	requirePermission("gestion_humana.ausentismo.registrar"),
	manejarSubidaPdfs,
	crearAusentismo
);
ausentismoRouter.get(
	"/",
	requirePermission("gestion_humana.ausentismo.ver"),
	obtenerAusentismos
);
ausentismoRouter.get(
	"/:id/documentos/:docId/archivo",
	requirePermission("gestion_humana.ausentismo.ver"),
	descargarDocumentoAusentismo
);
ausentismoRouter.delete(
	"/:id",
	requirePermission("gestion_humana.ausentismo.ver"),
	eliminarAusentismo
);

module.exports = { ausentismoRouter };
