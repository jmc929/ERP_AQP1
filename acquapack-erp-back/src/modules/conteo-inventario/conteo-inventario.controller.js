const conteoService = require("./conteo-inventario.service");
const { isOperarioRestringido, resolveRequestPermissions } = require("../../common/middlewares/auth");
const { logger } = require("../../common/logger");

function responderError(res, error, fallbackMessage) {
	const statusCode = error?.statusCode || 500;
	if (statusCode >= 500) {
		logger.error({ err: error }, fallbackMessage);
	}
	return res.status(statusCode).json({
		success: false,
		error: statusCode >= 500 ? fallbackMessage : error.message,
		message: error?.message || fallbackMessage,
	});
}

async function obtenerConfig(req, res) {
	try {
		const config = await conteoService.obtenerConfig();
		return res.json({
			success: true,
			config,
		});
	} catch (error) {
		return responderError(res, error, "Error al obtener configuración del conteo");
	}
}

async function actualizarConfig(req, res) {
	try {
		const body = req.body || {};
		const payload = {};

		if (body.permitir_correccion_operarios !== undefined) {
			payload.permitir_correccion_operarios = Boolean(body.permitir_correccion_operarios);
		}
		if (body.permitir_agregar_operarios !== undefined) {
			payload.permitir_agregar_operarios = Boolean(body.permitir_agregar_operarios);
		}

		const config = await conteoService.actualizarConfig(payload);

		let message = "Configuración actualizada correctamente";
		if (
			payload.permitir_agregar_operarios !== undefined &&
			payload.permitir_correccion_operarios === undefined
		) {
			message = config.permitir_agregar_operarios
				? "Agregar productos a la lista habilitado para todos los usuarios"
				: "Agregar productos a la lista restringido solo a administradores";
		} else if (
			payload.permitir_correccion_operarios !== undefined &&
			payload.permitir_agregar_operarios === undefined
		) {
			message = config.permitir_correccion_operarios
				? "Corrección (restar) habilitada para todos los usuarios"
				: "Corrección (restar) restringida solo a administradores";
		}

		return res.json({
			success: true,
			config,
			message,
		});
	} catch (error) {
		return responderError(res, error, "Error al actualizar configuración del conteo");
	}
}

async function agregarProducto(req, res) {
	try {
		if (isOperarioRestringido(req.user)) {
			const config = await conteoService.obtenerConfig();
			if (!config.permitir_agregar_operarios) {
				return res.status(403).json({
					success: false,
					error: "Acceso denegado",
					message:
						"Agregar productos nuevos a la lista está habilitado solo para administradores en este momento",
				});
			}
		}

		const { nombre, codigo } = req.body || {};
		const producto = await conteoService.agregarProducto({ nombre, codigo });

		return res.status(201).json({
			success: true,
			producto,
			message: `Producto "${producto.nombre}" agregado a la lista sin afectar los conteos existentes.`,
		});
	} catch (error) {
		return responderError(res, error, "Error al agregar el producto a la lista");
	}
}

async function buscarProductos(req, res) {
	try {
		const { buscar = "", limite = 50 } = req.query;
		const productos = await conteoService.buscarProductos({ buscar, limite });
		return res.json({
			success: true,
			productos,
		});
	} catch (error) {
		return responderError(res, error, "Error al buscar productos del conteo");
	}
}

async function importarExcel(req, res) {
	try {
		if (!req.file || !req.file.buffer) {
			return res.status(400).json({
				success: false,
				error: "Debe adjuntar un archivo Excel (.xlsx) o CSV (.csv)",
			});
		}

		const reemplazar =
			req.body?.reemplazar === true ||
			req.body?.reemplazar === "true" ||
			req.body?.reemplazar === "1";

		// Reemplazar borra la lista y sus conteos: misma regla fija que cualquier eliminación
		if (reemplazar) {
			const { es_super_admin: esSuperAdmin } = await resolveRequestPermissions(req);
			if (!esSuperAdmin) {
				return res.status(403).json({
					success: false,
					error: "Solo un Super Administrador puede reemplazar la lista, porque borra los productos y conteos anteriores",
				});
			}
		}

		const { productos, duplicadosEnArchivo } =
			await conteoService.extraerProductosDesdeArchivo(
				req.file.buffer,
				req.file.originalname
			);

		const resultado = await conteoService.importarProductos(productos, { reemplazar });

		const partesMensaje = [];
		if (resultado.insertados > 0) {
			partesMensaje.push(`Se cargaron ${resultado.insertados} producto(s)`);
		}
		if (resultado.codigosActualizados > 0) {
			partesMensaje.push(
				`se vincularon ${resultado.codigosActualizados} código(s) a productos existentes`
			);
		}
		const message =
			partesMensaje.length > 0
				? `${partesMensaje.join(" y ")} correctamente.`
				: "No hubo productos nuevos para agregar.";

		return res.status(201).json({
			success: true,
			...resultado,
			duplicadosEnArchivo,
			message,
		});
	} catch (error) {
		return responderError(res, error, "Error al importar productos desde Excel");
	}
}

async function registrarConteo(req, res) {
	try {
		const { id_conteo_producto, cantidad, observacion } = req.body || {};
		const idUsuario = req.user?.id_usuarios;

		const resultado = await conteoService.registrarConteo({
			id_conteo_producto,
			id_usuario: idUsuario,
			cantidad,
			observacion,
		});

		return res.status(201).json({
			success: true,
			...resultado,
			message: "Conteo registrado exitosamente",
		});
	} catch (error) {
		return responderError(res, error, "Error al registrar el conteo");
	}
}

async function registrarCorreccion(req, res) {
	try {
		if (isOperarioRestringido(req.user)) {
			const config = await conteoService.obtenerConfig();
			if (!config.permitir_correccion_operarios) {
				return res.status(403).json({
					success: false,
					error: "Acceso denegado",
					message: "La corrección (restar) está habilitada solo para administradores en este momento",
				});
			}
		}

		const { id_conteo_producto, cantidad, observacion } = req.body || {};
		const idUsuario = req.user?.id_usuarios;

		const resultado = await conteoService.registrarCorreccion({
			id_conteo_producto,
			id_usuario: idUsuario,
			cantidad,
			observacion,
		});

		return res.status(201).json({
			success: true,
			...resultado,
			message: "Corrección aplicada exitosamente",
		});
	} catch (error) {
		return responderError(res, error, "Error al aplicar la corrección");
	}
}

async function obtenerResumen(req, res) {
	try {
		const { buscar = "", estado = "todos" } = req.query;
		const resumen = await conteoService.obtenerResumen({ buscar, estado });
		return res.json({
			success: true,
			...resumen,
		});
	} catch (error) {
		return responderError(res, error, "Error al obtener resumen del conteo");
	}
}

async function obtenerMovimientos(req, res) {
	try {
		const { id_conteo_producto, id_usuario, tipo, limite } = req.query;
		const movimientos = await conteoService.obtenerMovimientos({
			id_conteo_producto,
			id_usuario,
			tipo,
			limite,
		});
		return res.json({
			success: true,
			movimientos,
		});
	} catch (error) {
		return responderError(res, error, "Error al obtener movimientos del conteo");
	}
}

async function reiniciarConteo(req, res) {
	try {
		const eliminarProductos =
			req.body?.eliminarProductos === true ||
			req.query?.eliminarProductos === "true";

		await conteoService.reiniciarConteo({ eliminarProductos });
		return res.json({
			success: true,
			message: eliminarProductos
				? "Se eliminaron todos los productos y movimientos del conteo"
				: "Se reiniciaron todos los conteos a 0 conservando la lista de productos",
		});
	} catch (error) {
		return responderError(res, error, "Error al reiniciar el conteo");
	}
}

async function descargarPlantillaExcel(req, res) {
	try {
		const buffer = await conteoService.generarPlantillaExcel();
		res.setHeader(
			"Content-Type",
			"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
		);
		res.setHeader(
			"Content-Disposition",
			'attachment; filename="plantilla_conteo_productos.xlsx"'
		);
		return res.send(Buffer.from(buffer));
	} catch (error) {
		return responderError(res, error, "Error al generar la plantilla Excel");
	}
}

async function exportarExcelResultados(req, res) {
	try {
		const buffer = await conteoService.generarExcelResultados();
		const fecha = new Date().toISOString().slice(0, 10);
		res.setHeader(
			"Content-Type",
			"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
		);
		res.setHeader(
			"Content-Disposition",
			`attachment; filename="inventario_fin_de_ano_${fecha}.xlsx"`
		);
		return res.send(Buffer.from(buffer));
	} catch (error) {
		return responderError(res, error, "Error al exportar resultados a Excel");
	}
}

async function exportarExcelFormatoImportacion(req, res) {
	try {
		const buffer = await conteoService.generarExcelFormatoImportacion();
		const fecha = new Date().toISOString().slice(0, 10);
		res.setHeader(
			"Content-Type",
			"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
		);
		res.setHeader(
			"Content-Disposition",
			`attachment; filename="Importacion_conteo_fisico_ACQUAPACK_${fecha}.xlsx"`
		);
		return res.send(Buffer.from(buffer));
	} catch (error) {
		return responderError(
			res,
			error,
			"Error al exportar Excel en formato de importación"
		);
	}
}

module.exports = {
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
};
