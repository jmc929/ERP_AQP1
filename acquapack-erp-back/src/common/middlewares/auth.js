const { env } = require("../../config/env");
const { verifyToken } = require("../security/jwt");

const OPERARIO_ROLE_IDS = new Set([8, 9, 10, 11]);

/**
 * Verifica si el usuario autenticado posee rol Super Administrador.
 * @param {Object|undefined} user
 * @returns {boolean}
 */
function isSuperAdmin(user) {
	const roles = Array.isArray(user?.roles) ? user.roles : [];
	return roles.some((rol) => {
		const nombre = String(rol?.nombre_rol || rol?.nombre || "").toLowerCase().trim();
		return (
			nombre.includes("super administrador") ||
			nombre.includes("superadministrador") ||
			nombre === "super admin"
		);
	});
}

/**
 * Verifica si el usuario tiene perfil restringido de operario de planta (roles 8, 9, 10, 11)
 * y no cuenta con privilegios de Super Administrador.
 * @param {Object|undefined} user
 * @returns {boolean}
 */
function isOperarioRestringido(user) {
	if (isSuperAdmin(user)) {
		return false;
	}
	const roles = Array.isArray(user?.roles) ? user.roles : [];
	return roles.some((rol) => OPERARIO_ROLE_IDS.has(Number(rol?.id_rol)));
}

/**
 * Middleware que exige un Bearer JWT válido y adjunta `req.user`.
 */
function requireAuth(req, res, next) {
	const authHeader = req.headers?.authorization || req.headers?.Authorization;
	if (!authHeader || typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
		return res.status(401).json({
			success: false,
			error: "No autorizado",
			message: "Token de autenticación requerido",
		});
	}

	const token = authHeader.slice(7).trim();
	if (!token) {
		return res.status(401).json({
			success: false,
			error: "No autorizado",
			message: "Token de autenticación requerido",
		});
	}

	try {
		const payload = verifyToken(token, env.JWT_SECRET);
		const userId = Number(payload.id_usuarios ?? payload.sub);
		if (!Number.isInteger(userId) || userId <= 0) {
			return res.status(401).json({
				success: false,
				error: "No autorizado",
				message: "Token inválido",
			});
		}

		req.user = {
			id: userId,
			id_usuarios: userId,
			documento: payload.documento,
			roles: Array.isArray(payload.roles) ? payload.roles : [],
		};

		return next();
	} catch (error) {
		return res.status(401).json({
			success: false,
			error: "No autorizado",
			message: error.message === "Token expirado" ? "Sesión expirada, inicie sesión nuevamente" : "Token inválido",
		});
	}
}

/**
 * Middleware RBAC que bloquea el acceso a módulos administrativos a usuarios operarios de planta.
 */
function denyOperarioOnly(req, res, next) {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			error: "No autorizado",
			message: "Usuario no autenticado",
		});
	}

	if (isOperarioRestringido(req.user)) {
		return res.status(403).json({
			success: false,
			error: "Acceso denegado",
			message: "No tiene permisos para acceder a este módulo",
		});
	}

	return next();
}

/**
 * Middleware RBAC que restringe el acceso únicamente a Super Administrador.
 */
function requireSuperAdmin(req, res, next) {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			error: "No autorizado",
			message: "Usuario no autenticado",
		});
	}

	if (!isSuperAdmin(req.user)) {
		return res.status(403).json({
			success: false,
			error: "Acceso denegado",
			message: "Esta acción requiere rol de Super Administrador",
		});
	}

	return next();
}

module.exports = {
	OPERARIO_ROLE_IDS,
	isSuperAdmin,
	isOperarioRestringido,
	requireAuth,
	denyOperarioOnly,
	requireSuperAdmin,
};
