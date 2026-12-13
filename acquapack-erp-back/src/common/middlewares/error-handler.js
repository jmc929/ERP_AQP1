const { ZodError } = require("zod");
const { logger } = require("../logger");

function errorHandler(err, _req, res, _next) {
	if (err instanceof ZodError) {
		return res.status(400).json({ error: "ValidationError", issues: err.issues });
	}

	if (err && (err.name === "MulterError" || err.message === "Solo se permiten archivos PDF")) {
		return res.status(400).json({
			success: false,
			error: "Archivo inválido",
			message: err.code === "LIMIT_FILE_SIZE" ? "El archivo excede el tamaño máximo permitido (5MB)" : err.message,
		});
	}

	logger.error({ err }, "Unhandled error");
	return res.status(500).json({ error: "InternalServerError" });
}

module.exports = { errorHandler };

