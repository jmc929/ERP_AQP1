const usuariosService = require("./usuarios.service");
const usuariosDocumentosService = require("./usuarios-documentos.service");
const { logger } = require("../../common/logger");
const { resolveRequestPermissions } = require("../../common/middlewares/auth");

/**
 * Crea un nuevo usuario
 */
async function crearUsuario(req, res) {
	try {
		const datosUsuario = req.body;

		// Validaciones básicas
		if (!datosUsuario.documento || !datosUsuario.password) {
			return res.status(400).json({
				error: "Campos requeridos faltantes",
				message: "El documento y la contraseña son obligatorios"
			});
		}

		const { es_super_admin: ejecutorEsSuperAdmin } = await resolveRequestPermissions(req);
		const usuarioCreado = await usuariosService.crearUsuario(datosUsuario, { ejecutorEsSuperAdmin });

		res.status(201).json({
			success: true,
			message: "Usuario creado exitosamente",
			usuario: usuarioCreado
		});
	} catch (error) {
		logger.error({ err: error }, "Error en crearUsuario controller");
		
		if (error.statusCode) {
			return res.status(error.statusCode).json({
				error: error.statusCode === 403 ? "Acceso denegado" : "Error de validación",
				message: error.message
			});
		}

		if (error.message === "Ya existe un usuario con este documento") {
			return res.status(409).json({
				error: "Usuario duplicado",
				message: error.message
			});
		}

		res.status(500).json({
			error: "Error interno del servidor",
			message: error.message
		});
	}
}

/**
 * Obtiene los catálogos para el formulario de creación
 */
async function obtenerCatalogos(req, res) {
	try {
		const catalogos = await usuariosService.obtenerCatalogos();
		
		res.json({
			success: true,
			catalogos
		});
	} catch (error) {
		logger.error({ err: error }, "Error en obtenerCatalogos controller");
		res.status(500).json({
			error: "Error interno del servidor",
			message: error.message
		});
	}
}

/**
 * Obtiene todos los usuarios con sus roles
 */
async function obtenerUsuarios(req, res) {
	try {
		const usuarios = await usuariosService.obtenerUsuarios();
		
		res.json({
			success: true,
			usuarios
		});
	} catch (error) {
		logger.error({ err: error }, "Error en obtenerUsuarios controller");
		res.status(500).json({
			error: "Error interno del servidor",
			message: error.message
		});
	}
}

/**
 * Obtiene un usuario completo por ID
 */
async function obtenerUsuarioPorId(req, res) {
	try {
		const { id } = req.params;
		const usuario = await usuariosService.obtenerUsuarioPorId(Number.parseInt(id));
		
		res.json({
			success: true,
			usuario
		});
	} catch (error) {
		logger.error({ err: error }, "Error en obtenerUsuarioPorId controller");
		
		if (error.message === "Usuario no encontrado") {
			return res.status(404).json({
				error: "Usuario no encontrado",
				message: error.message
			});
		}

		res.status(500).json({
			error: "Error interno del servidor",
			message: error.message
		});
	}
}

/**
 * Actualiza el estado de un usuario
 */
async function actualizarEstadoUsuario(req, res) {
	try {
		const { id } = req.params;
		const { id_estado } = req.body;

		if (!id_estado) {
			return res.status(400).json({
				error: "Campo requerido faltante",
				message: "El id_estado es obligatorio"
			});
		}

		const { es_super_admin: ejecutorEsSuperAdmin } = await resolveRequestPermissions(req);
		const usuarioActualizado = await usuariosService.actualizarEstadoUsuario(
			Number.parseInt(id),
			Number.parseInt(id_estado),
			{ ejecutorEsSuperAdmin }
		);

		res.json({
			success: true,
			message: "Estado actualizado exitosamente",
			usuario: usuarioActualizado
		});
	} catch (error) {
		logger.error({ err: error }, "Error en actualizarEstadoUsuario controller");
		
		if (error.statusCode) {
			return res.status(error.statusCode).json({
				error: error.statusCode === 403 ? "Acceso denegado" : "Error de validación",
				message: error.message
			});
		}

		if (error.message === "Usuario no encontrado") {
			return res.status(404).json({
				error: "Usuario no encontrado",
				message: error.message
			});
		}

		res.status(500).json({
			error: "Error interno del servidor",
			message: error.message
		});
	}
}

/**
 * Actualiza un usuario completo
 */
async function actualizarUsuario(req, res) {
	try {
		const { id } = req.params;
		const datosUsuario = req.body;

		const { es_super_admin: ejecutorEsSuperAdmin } = await resolveRequestPermissions(req);
		const usuarioActualizado = await usuariosService.actualizarUsuario(
			Number.parseInt(id),
			datosUsuario,
			{ ejecutorEsSuperAdmin, idEjecutor: req.user?.id ?? null }
		);

		res.json({
			success: true,
			message: "Usuario actualizado exitosamente",
			usuario: usuarioActualizado
		});
	} catch (error) {
		logger.error({ err: error }, "Error en actualizarUsuario controller");
		
		if (error.statusCode) {
			return res.status(error.statusCode).json({
				error: error.statusCode === 403 ? "Acceso denegado" : "Error de validación",
				message: error.message
			});
		}

		if (error.message === "Usuario no encontrado" || error.message === "Ya existe otro usuario con este documento") {
			return res.status(400).json({
				error: "Error de validación",
				message: error.message
			});
		}

		res.status(500).json({
			error: "Error interno del servidor",
			message: error.message
		});
	}
}

/**
 * Obtiene las alertas/pendientes de todos los usuarios
 */
async function obtenerAlertasUsuarios(req, res) {
	try {
		const alertas = await usuariosService.obtenerAlertasUsuarios();
		
		res.json({
			success: true,
			alertas
		});
	} catch (error) {
		logger.error({ err: error }, "Error en obtenerAlertasUsuarios controller");
		res.status(500).json({
			error: "Error interno del servidor",
			message: error.message
		});
	}
}

/**
 * Obtiene el expediente documental completo de un usuario
 */
async function obtenerExpedienteUsuario(req, res) {
	try {
		const idUsuario = Number.parseInt(req.params.id, 10);
		if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
			return res.status(400).json({ error: "ID inválido", message: "El ID de usuario es inválido" });
		}

		const expediente = await usuariosDocumentosService.obtenerExpedienteUsuario(idUsuario);
		res.json({
			success: true,
			...expediente
		});
	} catch (error) {
		logger.error({ err: error }, "Error en obtenerExpedienteUsuario controller");
		if (error.message === "Usuario no encontrado") {
			return res.status(404).json({ error: "Usuario no encontrado", message: error.message });
		}
		res.status(500).json({ error: "Error interno del servidor", message: error.message });
	}
}

/**
 * Registra un nuevo documento/fecha/archivo en el expediente de un usuario
 */
async function registrarDocumentoUsuario(req, res) {
	try {
		const idUsuario = Number.parseInt(req.params.id, 10);
		if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
			return res.status(400).json({ error: "ID inválido", message: "El ID de usuario es inválido" });
		}

		const idUsuarioSubio = req.user?.id || null;
		const documento = await usuariosDocumentosService.registrarDocumentoUsuario(
			idUsuario,
			req.body || {},
			req.file || null,
			idUsuarioSubio
		);

		res.status(201).json({
			success: true,
			message: "Documento registrado exitosamente",
			documento
		});
	} catch (error) {
		logger.error({ err: error }, "Error en registrarDocumentoUsuario controller");
		if (error.message === "Usuario no encontrado" || error.message === "Tipo de documento no encontrado") {
			return res.status(404).json({ error: "No encontrado", message: error.message });
		}
		if (
			error.message.includes("obligatorio") ||
			error.message.includes("Debe adjuntar")
		) {
			return res.status(400).json({ error: "Error de validación", message: error.message });
		}
		res.status(500).json({ error: "Error interno del servidor", message: error.message });
	}
}

/**
 * Actualiza metadatos o adjunta/reemplaza archivo en un documento existente del expediente
 */
async function actualizarDocumentoUsuario(req, res) {
	try {
		const idUsuario = Number.parseInt(req.params.id, 10);
		const idDocumento = Number.parseInt(req.params.docId, 10);
		if (!Number.isInteger(idUsuario) || idUsuario <= 0 || !Number.isInteger(idDocumento) || idDocumento <= 0) {
			return res.status(400).json({ error: "ID inválido", message: "Los parámetros de ruta son inválidos" });
		}

		const idUsuarioSubio = req.user?.id || null;
		const documento = await usuariosDocumentosService.actualizarDocumentoUsuario(
			idUsuario,
			idDocumento,
			req.body || {},
			req.file || null,
			idUsuarioSubio
		);

		res.json({
			success: true,
			message: "Documento actualizado exitosamente",
			documento
		});
	} catch (error) {
		logger.error({ err: error }, "Error en actualizarDocumentoUsuario controller");
		if (error.message === "Documento no encontrado") {
			return res.status(404).json({ error: "No encontrado", message: error.message });
		}
		res.status(500).json({ error: "Error interno del servidor", message: error.message });
	}
}

/**
 * Descarga o previsualiza un archivo del expediente (protegido por JWT)
 */
async function descargarArchivoDocumento(req, res) {
	try {
		const idUsuario = Number.parseInt(req.params.id, 10);
		const idDocumento = Number.parseInt(req.params.docId, 10);
		if (!Number.isInteger(idUsuario) || idUsuario <= 0 || !Number.isInteger(idDocumento) || idDocumento <= 0) {
			return res.status(400).json({ error: "ID inválido", message: "Los parámetros de ruta son inválidos" });
		}

		const archivo = await usuariosDocumentosService.obtenerArchivoDocumento(idUsuario, idDocumento);
		const disposition = req.query.download === "1" ? "attachment" : "inline";
		const safeName = String(archivo.nombre_original).replace(/["\r\n]/g, "_");

		res.setHeader("Content-Type", archivo.mime_type);
		res.setHeader("Content-Disposition", `${disposition}; filename="${safeName}"`);
		return res.sendFile(archivo.absolutePath);
	} catch (error) {
		logger.error({ err: error }, "Error en descargarArchivoDocumento controller");
		if (
			error.message === "Documento no encontrado" ||
			error.message === "Este registro aún no tiene un archivo adjunto" ||
			error.message === "El archivo físico no existe en el servidor"
		) {
			return res.status(404).json({ error: "Archivo no encontrado", message: error.message });
		}
		res.status(500).json({ error: "Error interno del servidor", message: error.message });
	}
}

/**
 * Elimina un registro documental del expediente
 */
async function eliminarDocumentoUsuario(req, res) {
	try {
		const idUsuario = Number.parseInt(req.params.id, 10);
		const idDocumento = Number.parseInt(req.params.docId, 10);
		if (!Number.isInteger(idUsuario) || idUsuario <= 0 || !Number.isInteger(idDocumento) || idDocumento <= 0) {
			return res.status(400).json({ error: "ID inválido", message: "Los parámetros de ruta son inválidos" });
		}

		await usuariosDocumentosService.eliminarDocumentoUsuario(idUsuario, idDocumento);
		res.json({
			success: true,
			message: "Documento eliminado exitosamente"
		});
	} catch (error) {
		logger.error({ err: error }, "Error en eliminarDocumentoUsuario controller");
		if (error.message === "Documento no encontrado") {
			return res.status(404).json({ error: "No encontrado", message: error.message });
		}
		res.status(500).json({ error: "Error interno del servidor", message: error.message });
	}
}

module.exports = {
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
	eliminarDocumentoUsuario
};

