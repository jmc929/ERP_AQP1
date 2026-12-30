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

const { requirePermission, requireAnyPermission } = require("../../common/middlewares/auth");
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

const MENSAJE_PERMISO_EDICION_USUARIOS =
	"Esta acción requiere permiso de edición de usuarios o rol de Super Administrador";

const usuariosRoutes = express.Router();

usuariosRoutes.get(
	"/catalogos",
	requireAnyPermission([
		"gestion_humana.usuarios.ver",
		"gestion_humana.usuarios.crear",
		"gestion_humana.usuarios.editar",
		"gestion_humana.usuarios.configuracion",
		"gestion_humana.niveles_acceso",
	]),
	obtenerCatalogos
);
usuariosRoutes.get(
	"/",
	requireAnyPermission([
		"gestion_humana.usuarios.ver",
		"gestion_humana.usuarios.editar",
		"gestion_humana.niveles_acceso",
		"gestion_tareas.ver",
		"gestion_tareas.gestionar",
		"notas.ver",
		"notas.gestionar",
	]),
	obtenerUsuarios
);
usuariosRoutes.get(
	"/alertas",
	requireAnyPermission([
		"gestion_humana.usuarios.ver",
		"gestion_humana.usuarios.editar",
		"gestion_humana.usuarios.expediente",
	]),
	obtenerAlertasUsuarios
);
usuariosRoutes.get(
	"/:id/expediente",
	requirePermission("gestion_humana.usuarios.expediente"),
	obtenerExpedienteUsuario
);
usuariosRoutes.post(
	"/:id/documentos",
	requireAnyPermission([
		"gestion_humana.usuarios.expediente",
		"gestion_humana.usuarios.crear",
	]),
	uploadDocumento.single("archivo"),
	registrarDocumentoUsuario
);
usuariosRoutes.put(
	"/:id/documentos/:docId",
	requirePermission("gestion_humana.usuarios.expediente"),
	uploadDocumento.single("archivo"),
	actualizarDocumentoUsuario
);
usuariosRoutes.get(
	"/:id/documentos/:docId/archivo",
	requirePermission("gestion_humana.usuarios.expediente"),
	descargarArchivoDocumento
);
usuariosRoutes.delete(
	"/:id/documentos/:docId",
	requirePermission("gestion_humana.usuarios.expediente"),
	eliminarDocumentoUsuario
);
usuariosRoutes.get(
	"/:id",
	requireAnyPermission([
		"gestion_humana.usuarios.ver",
		"gestion_humana.usuarios.editar",
		"gestion_humana.usuarios.expediente",
	]),
	obtenerUsuarioPorId
);
usuariosRoutes.post("/", requirePermission("gestion_humana.usuarios.crear"), crearUsuario);
usuariosRoutes.put(
	"/:id",
	requirePermission("gestion_humana.usuarios.editar", {
		message: MENSAJE_PERMISO_EDICION_USUARIOS,
	}),
	actualizarUsuario
);
usuariosRoutes.patch(
	"/:id/estado",
	requirePermission("gestion_humana.usuarios.editar", {
		message: MENSAJE_PERMISO_EDICION_USUARIOS,
	}),
	actualizarEstadoUsuario
);

module.exports = { usuariosRoutes };
