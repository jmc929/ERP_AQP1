const express = require("express");
const multer = require("multer");
const {
	crearUsuario,
	obtenerCatalogos,
	obtenerUsuarios,
	obtenerUsuarioPorId,
	actualizarEstadoUsuario,
	actualizarUsuario,
	obtenerAlertasUsuarios,
	obtenerExpedienteUsuario,
	registrarDocumentoUsuario,
	actualizarDocumentoUsuario,
	descargarArchivoDocumento,
	eliminarDocumentoUsuario,
} = require("./usuarios.controller");

const { requireSuperAdmin } = require("../../common/middlewares/auth");
const {
	MAX_FILE_SIZE_BYTES,
	isAllowedFile,
} = require("../../common/storage/documentos.storage");

const uploadDocumento = multer({
	storage: multer.memoryStorage(),
	limits: { fileSize: MAX_FILE_SIZE_BYTES },
	fileFilter: (_req, file, cb) => {
		if (!isAllowedFile(file)) {
			return cb(new Error("Solo se permiten archivos PDF o imágenes (JPG, PNG, WEBP)"));
		}
		return cb(null, true);
	},
});

const usuariosRoutes = express.Router();

usuariosRoutes.get("/catalogos", obtenerCatalogos);
usuariosRoutes.get("/", obtenerUsuarios);
usuariosRoutes.get("/alertas", obtenerAlertasUsuarios);
usuariosRoutes.get("/:id/expediente", obtenerExpedienteUsuario);
usuariosRoutes.post("/:id/documentos", uploadDocumento.single("archivo"), registrarDocumentoUsuario);
usuariosRoutes.put("/:id/documentos/:docId", uploadDocumento.single("archivo"), actualizarDocumentoUsuario);
usuariosRoutes.get("/:id/documentos/:docId/archivo", descargarArchivoDocumento);
usuariosRoutes.delete("/:id/documentos/:docId", eliminarDocumentoUsuario);
usuariosRoutes.get("/:id", obtenerUsuarioPorId);
usuariosRoutes.post("/", crearUsuario);
usuariosRoutes.put("/:id", requireSuperAdmin, actualizarUsuario);
usuariosRoutes.patch("/:id/estado", requireSuperAdmin, actualizarEstadoUsuario);

module.exports = { usuariosRoutes };
