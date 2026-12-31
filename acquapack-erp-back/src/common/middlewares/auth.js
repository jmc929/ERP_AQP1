const { env } = require("../../config/env");
const { verifyToken } = require("../security/jwt");
const nivelesAccesoService = require("../../modules/niveles-acceso/niveles-acceso.service");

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
 * y no cuenta con privilegios de Super Administrador ni otro rol administrativo.
 * @param {Object|undefined} user
 * @returns {boolean}
 */
function isOperarioRestringido(user) {
	if (isSuperAdmin(user)) {
		return false;
	}
	const roles = Array.isArray(user?.roles) ? user.roles : [];
	if (roles.length === 0) {
		return false;
	}
	return roles.every((rol) => OPERARIO_ROLE_IDS.has(Number(rol?.id_rol)));
}

/**
 * Resuelve y adjunta en `req` el conjunto de códigos de permisos efectivos del usuario autenticado.
 * Se memoriza por request (`req._permisosInfo`) para evitar consultas repetidas en middlewares encadenados.
 * @param {Object} req
 * @returns {Promise<{ es_super_admin: boolean, permisosSet: Set<string>, permisos: string[], roles: Array<Object> }>}
 */
async function resolveRequestPermissions(req) {
	if (req._permisosInfo) {
		return req._permisosInfo;
	}
	const info = await nivelesAccesoService.obtenerPermisosEfectivosUsuario(req.user);
	const permisosSet = new Set(info.permisos || []);
	req._permisosInfo = {
		es_super_admin: Boolean(info.es_super_admin),
		permisos: info.permisos || [],
		permisosSet,
		roles: info.roles || req.user?.roles || [],
	};
	return req._permisosInfo;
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
 * Middleware RBAC dinámico que exige un código de permiso específico (o rol Super Administrador).
 * @param {string} codigoPermiso
 * @param {{ message?: string }} [options]
 */
function requirePermission(codigoPermiso, options = {}) {
	return requireAnyPermission([codigoPermiso], options);
}

/**
 * Middleware RBAC dinámico que exige al menos uno de los códigos de permiso indicados (o rol Super Administrador).
 * @param {string[]} codigosPermisos
 * @param {{ message?: string }} [options]
 */
function requireAnyPermission(codigosPermisos, options = {}) {
	const listaRequeridos = Array.isArray(codigosPermisos) ? codigosPermisos : [codigosPermisos];

	return async function permissionMiddleware(req, res, next) {
		if (!req.user) {
			return res.status(401).json({
				success: false,
				error: "No autorizado",
				message: "Usuario no autenticado",
			});
		}

		try {
			// Los roles se resuelven en BD (no desde el JWT) para que retirar un rol surta efecto sin esperar a que expire el token
			const info = await resolveRequestPermissions(req);
			if (info.es_super_admin) {
				return next();
			}

			const autorizado = listaRequeridos.some((codigo) => info.permisosSet.has(codigo));
			if (!autorizado) {
				return res.status(403).json({
					success: false,
					error: "Acceso denegado",
					message:
						options.message ||
						"No tiene permisos para acceder a este módulo o realizar esta acción",
					permisos_requeridos: listaRequeridos,
				});
			}

			return next();
		} catch (_err) {
			return res.status(500).json({
				success: false,
				error: "Error interno del servidor",
				message: "No se pudieron verificar los permisos del usuario",
			});
		}
	};
}

/**
 * Middleware RBAC heredado que bloquea el acceso a módulos administrativos a usuarios exclusivos de planta.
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
 * El rol se resuelve en BD (no desde el JWT) y no depende de ningún permiso configurable en Niveles de Acceso.
 */
async function requireSuperAdmin(req, res, next) {
	if (!req.user) {
		return res.status(401).json({
			success: false,
			error: "No autorizado",
			message: "Usuario no autenticado",
		});
	}

	try {
		const info = await resolveRequestPermissions(req);
		if (!info.es_super_admin) {
			return res.status(403).json({
				success: false,
				error: "Acceso denegado",
				message: "Esta acción requiere rol de Super Administrador",
			});
		}
		return next();
	} catch (_err) {
		return res.status(500).json({
			success: false,
			error: "Error interno del servidor",
			message: "No se pudieron verificar los permisos del usuario",
		});
	}
}

/**
 * Regla fija del sistema: toda petición DELETE exige Super Administrador, sin importar los permisos del rol.
 */
function soloSuperAdminElimina(req, res, next) {
	if (req.method !== "DELETE") {
		return next();
	}
	return requireSuperAdmin(req, res, next);
}

module.exports = {
	OPERARIO_ROLE_IDS,
	isSuperAdmin,
	isOperarioRestringido,
	resolveRequestPermissions,
	requireAuth,
	requirePermission,
	requireAnyPermission,
	denyOperarioOnly,
	requireSuperAdmin,
	soloSuperAdminElimina,
};
