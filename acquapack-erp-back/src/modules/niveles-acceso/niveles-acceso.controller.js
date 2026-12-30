const nivelesAccesoService = require("./niveles-acceso.service");
const { isSuperAdmin } = require("../../common/middlewares/auth");
const { logger } = require("../../common/logger");

function manejarError(res, error, fallbackMessage) {
	const statusCode = error?.statusCode || 500;
	if (statusCode >= 500) {
		logger.error({ err: error }, fallbackMessage);
	}
	return res.status(statusCode).json({
		success: false,
		error: statusCode >= 500 ? "Error interno del servidor" : error.message,
		message: error?.message || fallbackMessage,
	});
}

/**
 * GET /api/niveles-acceso/mis-permisos
 * Devuelve los roles y códigos de permisos efectivos del usuario autenticado.
 */
async function obtenerMisPermisos(req, res) {
	try {
		const info = await nivelesAccesoService.obtenerPermisosEfectivosUsuario(req.user);
		return res.json({
			success: true,
			id_usuarios: req.user?.id_usuarios,
			es_super_admin: info.es_super_admin,
			roles: info.roles,
			permisos: info.permisos,
		});
	} catch (error) {
		return manejarError(res, error, "Error al obtener los permisos del usuario");
	}
}

/**
 * GET /api/niveles-acceso
 * Devuelve el catálogo jerárquico de permisos, todos los roles con sus interruptores y los usuarios por rol.
 */
async function obtenerMatrizNivelesAcceso(_req, res) {
	try {
		const [catalogoData, rolesData] = await Promise.all([
			nivelesAccesoService.obtenerCatalogoPermisos(),
			nivelesAccesoService.obtenerRolesDetallados(),
		]);

		return res.json({
			success: true,
			catalogo: catalogoData.catalogo,
			arbol: catalogoData.arbol,
			total_permisos_catalogo: catalogoData.total,
			roles: rolesData.roles,
			usuarios_directorio: rolesData.usuarios_directorio,
		});
	} catch (error) {
		return manejarError(res, error, "Error al cargar los niveles de acceso");
	}
}

/**
 * PUT /api/niveles-acceso/roles/:idRol/permisos
 * Actualiza los interruptores de permisos activos para un rol.
 */
async function actualizarPermisosRol(req, res) {
	try {
		const { idRol } = req.params;
		const { permisos } = req.body || {};

		const resultado = await nivelesAccesoService.actualizarPermisosRol(idRol, permisos);

		return res.json({
			success: true,
			message: `Permisos del rol "${resultado.nombre}" actualizados exitosamente`,
			rol: resultado,
		});
	} catch (error) {
		return manejarError(res, error, "Error al actualizar los permisos del rol");
	}
}

/**
 * POST /api/niveles-acceso/roles/:idRol/usuarios
 * Asigna un usuario al rol seleccionado.
 */
async function asignarUsuarioARol(req, res) {
	try {
		const { idRol } = req.params;
		const { id_usuarios } = req.body || {};
		const ejecutorEsSuper = isSuperAdmin(req.user) || Boolean(req._permisosInfo?.es_super_admin);

		const resultado = await nivelesAccesoService.asignarUsuarioARol(
			idRol,
			id_usuarios,
			ejecutorEsSuper
		);

		return res.status(resultado.ya_asignado ? 200 : 201).json({
			success: true,
			message: resultado.ya_asignado
				? "El usuario ya pertenecía a este rol"
				: `Usuario asignado al rol "${resultado.rol.nombre}" exitosamente`,
			...resultado,
		});
	} catch (error) {
		return manejarError(res, error, "Error al asignar usuario al rol");
	}
}

/**
 * DELETE /api/niveles-acceso/roles/:idRol/usuarios/:idUsuario
 * Quita un usuario del rol seleccionado.
 */
async function quitarUsuarioDeRol(req, res) {
	try {
		const { idRol, idUsuario } = req.params;
		const idEjecutor = req.user?.id_usuarios ?? req.user?.id ?? null;
		const ejecutorEsSuper = isSuperAdmin(req.user) || Boolean(req._permisosInfo?.es_super_admin);

		await nivelesAccesoService.quitarUsuarioDeRol(
			idRol,
			idUsuario,
			idEjecutor,
			ejecutorEsSuper
		);

		return res.json({
			success: true,
			message: "Usuario retirado del rol exitosamente",
		});
	} catch (error) {
		return manejarError(res, error, "Error al retirar usuario del rol");
	}
}

module.exports = {
	obtenerMisPermisos,
	obtenerMatrizNivelesAcceso,
	actualizarPermisosRol,
	asignarUsuarioARol,
	quitarUsuarioDeRol,
};
