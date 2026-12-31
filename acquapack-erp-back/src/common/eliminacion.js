// 23503: foreign_key_violation. 23001: restrict_violation (ON DELETE RESTRICT en PostgreSQL 18+).
const CODIGOS_REGISTRO_EN_USO = new Set(["23503", "23001"]);

/**
 * Crea un error de negocio con código HTTP asociado.
 * @param {string} mensaje
 * @param {number} statusCode
 * @returns {Error & { statusCode: number }}
 */
function crearErrorEliminacion(mensaje, statusCode) {
	const error = new Error(mensaje);
	error.statusCode = statusCode;
	return error;
}

/**
 * Convierte la violación de llave foránea de PostgreSQL en un 409 entendible; deja pasar cualquier otro error.
 * @param {Error & { code?: string }} error
 * @param {string} mensajeEnUso
 * @returns {Error}
 */
function traducirErrorEliminacion(error, mensajeEnUso) {
	return CODIGOS_REGISTRO_EN_USO.has(error?.code)
		? crearErrorEliminacion(mensajeEnUso, 409)
		: error;
}

/**
 * Crea un controlador DELETE /:id con validación del ID y manejo uniforme de errores.
 * @param {(id: number) => Promise<any>} eliminar
 * @param {string} mensajeExito
 */
function crearControladorEliminacion(eliminar, mensajeExito) {
	return async function eliminarRegistro(req, res) {
		const id = Number(req.params.id);
		if (!Number.isInteger(id) || id <= 0) {
			return res.status(400).json({
				success: false,
				error: "ID inválido",
				message: "El ID del registro no es válido",
			});
		}

		try {
			await eliminar(id);
			return res.json({ success: true, message: mensajeExito });
		} catch (error) {
			const statusCode = error.statusCode || 500;
			return res.status(statusCode).json({
				success: false,
				error: statusCode === 500 ? "Error interno del servidor" : "No se puede eliminar",
				message: statusCode === 500 ? "No se pudo eliminar el registro" : error.message,
			});
		}
	};
}

module.exports = {
	crearErrorEliminacion,
	traducirErrorEliminacion,
	crearControladorEliminacion,
};
