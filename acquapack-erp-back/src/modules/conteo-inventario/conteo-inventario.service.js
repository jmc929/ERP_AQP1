const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");
const { pool } = require("../../config/db");
const { logger } = require("../../common/logger");

const RUTA_PLANTILLA_IMPORTACION = path.join(
	__dirname,
	"templates",
	"plantilla_importacion_conteo_fisico.xlsx"
);

const ENCABEZADOS_IGNORADOS = new Set([
	"nombre",
	"nombres",
	"producto",
	"productos",
	"nombre producto",
	"nombre del producto",
	"nombre_producto",
	"descripcion",
	"descripción",
	"item",
	"items",
	"referencia",
	"articulo",
	"artículo",
	"name",
	"product",
]);

function crearErrorHttp(mensaje, statusCode = 400) {
	const error = new Error(mensaje);
	error.statusCode = statusCode;
	return error;
}

function normalizarTexto(valor) {
	if (valor === null || valor === undefined) return "";
	if (typeof valor === "object") {
		if (Array.isArray(valor.richText)) {
			return valor.richText.map((part) => part?.text || "").join("").trim();
		}
		if (valor.result !== undefined && valor.result !== null) {
			return String(valor.result).trim();
		}
		if (valor.text !== undefined && valor.text !== null) {
			return String(valor.text).trim();
		}
	}
	return String(valor).replace(/\s+/g, " ").trim();
}

function normalizarClave(texto) {
	return normalizarTexto(texto)
		.toLowerCase()
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "");
}

function parsearCsvPrimeraColumna(contenido) {
	const sinBom = contenido.replace(/^\uFEFF/, "");
	const lineas = sinBom.split(/\r?\n/);
	const filas = [];

	for (const linea of lineas) {
		const trimmed = linea.trim();
		if (!trimmed) continue;

		let valor = trimmed;
		if (trimmed.startsWith('"')) {
			const cierre = trimmed.indexOf('"', 1);
			if (cierre > 0) {
				valor = trimmed.slice(1, cierre).replace(/""/g, '"');
			}
		} else {
			const idxComa = trimmed.indexOf(",");
			const idxPuntoComa = trimmed.indexOf(";");
			const idxTab = trimmed.indexOf("\t");
			const indices = [idxComa, idxPuntoComa, idxTab].filter((i) => i >= 0);
			if (indices.length > 0) {
				valor = trimmed.slice(0, Math.min(...indices));
			}
		}

		const limpio = normalizarTexto(valor);
		if (limpio) {
			filas.push(limpio);
		}
	}

	return filas;
}

function limpiarYFiltrarNombres(filasCrudas) {
	const filas = Array.isArray(filasCrudas) ? [...filasCrudas] : [];
	if (filas.length > 0 && ENCABEZADOS_IGNORADOS.has(normalizarClave(filas[0]))) {
		filas.shift();
	}

	const vistos = new Set();
	const nombres = [];
	let duplicadosEnArchivo = 0;

	for (const fila of filas) {
		const nombre = normalizarTexto(fila).slice(0, 300);
		if (!nombre) continue;

		const clave = normalizarClave(nombre);
		if (vistos.has(clave)) {
			duplicadosEnArchivo++;
			continue;
		}
		vistos.add(clave);
		nombres.push(nombre);
	}

	return { nombres, duplicadosEnArchivo };
}

function parsearCantidadPositiva(valor) {
	const numero = typeof valor === "string" ? Number(valor.replace(",", ".").trim()) : Number(valor);
	if (!Number.isFinite(numero) || numero <= 0) {
		throw crearErrorHttp("La cantidad debe ser un número mayor a 0", 400);
	}
	return Math.round(numero * 100) / 100;
}

function formatearFechaColombia(fecha) {
	if (!fecha) return "";
	const date = fecha instanceof Date ? fecha : new Date(fecha);
	if (Number.isNaN(date.getTime())) return "";
	return new Intl.DateTimeFormat("es-CO", {
		timeZone: "America/Bogota",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hourCycle: "h23",
	}).format(date);
}

class ConteoInventarioService {
	async obtenerConfig() {
		const result = await pool.query(`
			SELECT id, permitir_correccion_operarios, permitir_agregar_operarios, updated_at
			FROM public.tbl_conteo_config
			WHERE id = 1
		`);

		if (result.rows.length === 0) {
			return {
				id: 1,
				permitir_correccion_operarios: false,
				permitir_agregar_operarios: false,
				updated_at: null,
			};
		}

		return {
			id: result.rows[0].id,
			permitir_correccion_operarios: Boolean(result.rows[0].permitir_correccion_operarios),
			permitir_agregar_operarios: Boolean(result.rows[0].permitir_agregar_operarios),
			updated_at: result.rows[0].updated_at,
		};
	}

	async actualizarConfig({ permitir_correccion_operarios, permitir_agregar_operarios } = {}) {
		const tieneCorreccion = permitir_correccion_operarios !== undefined;
		const tieneAgregar = permitir_agregar_operarios !== undefined;

		if (!tieneCorreccion && !tieneAgregar) {
			throw crearErrorHttp("Debe enviar al menos una opción de configuración para actualizar", 400);
		}
		if (tieneCorreccion && typeof permitir_correccion_operarios !== "boolean") {
			throw crearErrorHttp("El campo permitir_correccion_operarios debe ser booleano", 400);
		}
		if (tieneAgregar && typeof permitir_agregar_operarios !== "boolean") {
			throw crearErrorHttp("El campo permitir_agregar_operarios debe ser booleano", 400);
		}

		const paramCorreccion = tieneCorreccion ? permitir_correccion_operarios : null;
		const paramAgregar = tieneAgregar ? permitir_agregar_operarios : null;

		const result = await pool.query(
			`
			INSERT INTO public.tbl_conteo_config (
				id,
				permitir_correccion_operarios,
				permitir_agregar_operarios,
				updated_at
			)
			VALUES (
				1,
				COALESCE($1::boolean, false),
				COALESCE($2::boolean, false),
				CURRENT_TIMESTAMP
			)
			ON CONFLICT (id)
			DO UPDATE SET
				permitir_correccion_operarios = COALESCE($1::boolean, public.tbl_conteo_config.permitir_correccion_operarios),
				permitir_agregar_operarios = COALESCE($2::boolean, public.tbl_conteo_config.permitir_agregar_operarios),
				updated_at = CURRENT_TIMESTAMP
			RETURNING id, permitir_correccion_operarios, permitir_agregar_operarios, updated_at
			`,
			[paramCorreccion, paramAgregar]
		);

		logger.info(
			{
				permitir_correccion_operarios: Boolean(result.rows[0].permitir_correccion_operarios),
				permitir_agregar_operarios: Boolean(result.rows[0].permitir_agregar_operarios),
			},
			"Configuración de conteo de inventario actualizada"
		);

		return {
			id: result.rows[0].id,
			permitir_correccion_operarios: Boolean(result.rows[0].permitir_correccion_operarios),
			permitir_agregar_operarios: Boolean(result.rows[0].permitir_agregar_operarios),
			updated_at: result.rows[0].updated_at,
		};
	}

	async agregarProducto({ nombre } = {}) {
		const nombreLimpio = normalizarTexto(nombre).slice(0, 300);
		if (!nombreLimpio) {
			throw crearErrorHttp("Debe ingresar el nombre del producto", 400);
		}

		const claveNueva = normalizarClave(nombreLimpio);
		if (!claveNueva) {
			throw crearErrorHttp("El nombre del producto no es válido", 400);
		}

		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			const existentesResult = await client.query(
				"SELECT id_conteo_producto, nombre FROM public.tbl_conteo_productos"
			);

			const duplicado = existentesResult.rows.find(
				(row) => normalizarClave(row.nombre) === claveNueva
			);
			if (duplicado) {
				throw crearErrorHttp(
					`El producto ya existe en la lista como "${duplicado.nombre}"`,
					409
				);
			}

			const insertResult = await client.query(
				`
				INSERT INTO public.tbl_conteo_productos (nombre)
				VALUES ($1)
				RETURNING id_conteo_producto, nombre, fecha_carga
				`,
				[nombreLimpio]
			);

			await client.query("COMMIT");

			const nuevo = insertResult.rows[0];
			logger.info(
				{ id_conteo_producto: nuevo.id_conteo_producto, nombre: nuevo.nombre },
				"Producto individual agregado a lista de conteo"
			);

			return {
				id_conteo_producto: nuevo.id_conteo_producto,
				nombre: nuevo.nombre,
				total_contado: 0,
				fecha_carga: nuevo.fecha_carga,
			};
		} catch (error) {
			await client.query("ROLLBACK");
			throw error;
		} finally {
			client.release();
		}
	}

	async extraerNombresDesdeArchivo(buffer, originalName = "") {
		if (!buffer || buffer.length === 0) {
			throw crearErrorHttp("El archivo está vacío", 400);
		}

		const ext = String(originalName).toLowerCase().trim();
		let filasCrudas = [];

		if (ext.endsWith(".csv") || ext.endsWith(".txt")) {
			filasCrudas = parsearCsvPrimeraColumna(buffer.toString("utf8"));
		} else if (ext.endsWith(".xlsx")) {
			const workbook = new ExcelJS.Workbook();
			try {
				await workbook.xlsx.load(buffer);
			} catch (error) {
				logger.warn({ err: error }, "Error al leer archivo Excel");
				throw crearErrorHttp("No se pudo leer el archivo .xlsx. Verifica que sea un Excel válido.", 400);
			}

			const worksheet = workbook.worksheets[0];
			if (!worksheet) {
				throw crearErrorHttp("El archivo Excel no contiene hojas", 400);
			}

			worksheet.eachRow({ includeEmpty: false }, (row) => {
				const valores = Array.isArray(row.values) ? row.values.slice(1) : [];
				const primeraCeldaConTexto = valores.find((val) => normalizarTexto(val) !== "");
				if (primeraCeldaConTexto !== undefined) {
					filasCrudas.push(normalizarTexto(primeraCeldaConTexto));
				}
			});
		} else {
			throw crearErrorHttp("Formato no soportado. Sube un archivo .xlsx o .csv", 400);
		}

		const { nombres, duplicadosEnArchivo } = limpiarYFiltrarNombres(filasCrudas);
		if (nombres.length === 0) {
			throw crearErrorHttp("No se encontraron nombres de productos válidos en el archivo", 400);
		}

		return { nombres, duplicadosEnArchivo };
	}

	async importarProductos(nombres, { reemplazar = false } = {}) {
		if (!Array.isArray(nombres) || nombres.length === 0) {
			throw crearErrorHttp("Debe proporcionar al menos un producto para importar", 400);
		}

		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			if (reemplazar) {
				await client.query("DELETE FROM public.tbl_conteo_productos");
			}

			const existentesResult = await client.query(
				"SELECT nombre FROM public.tbl_conteo_productos"
			);
			const existentesSet = new Set(
				existentesResult.rows.map((row) => normalizarClave(row.nombre))
			);

			const porInsertar = [];
			let omitidosExistentes = 0;

			for (const rawNombre of nombres) {
				const nombre = normalizarTexto(rawNombre).slice(0, 300);
				if (!nombre) continue;
				const clave = normalizarClave(nombre);
				if (existentesSet.has(clave)) {
					omitidosExistentes++;
					continue;
				}
				existentesSet.add(clave);
				porInsertar.push(nombre);
			}

			if (porInsertar.length > 0) {
				await client.query(
					`
					INSERT INTO public.tbl_conteo_productos (nombre)
					SELECT UNNEST($1::text[])
					`,
					[porInsertar]
				);
			}

			const totalResult = await client.query(
				"SELECT COUNT(*)::int AS total FROM public.tbl_conteo_productos"
			);

			await client.query("COMMIT");

			logger.info(
				{
					insertados: porInsertar.length,
					omitidosExistentes,
					reemplazar,
					totalEnCatalogo: totalResult.rows[0].total,
				},
				"Productos de conteo importados"
			);

			return {
				insertados: porInsertar.length,
				omitidosExistentes,
				totalEnCatalogo: totalResult.rows[0].total,
			};
		} catch (error) {
			await client.query("ROLLBACK");
			logger.error({ err: error }, "Error al importar productos de conteo");
			throw error;
		} finally {
			client.release();
		}
	}

	async buscarProductos({ buscar = "", limite = 50 } = {}) {
		const texto = normalizarTexto(buscar);
		const limiteValido = Math.min(Math.max(parseInt(limite, 10) || 50, 1), 500);

		const params = [];
		let whereClause = "";
		if (texto) {
			params.push(`%${texto}%`);
			whereClause = `WHERE p.nombre ILIKE $1`;
		}
		params.push(limiteValido);

		const query = `
			SELECT
				p.id_conteo_producto,
				p.nombre,
				COALESCE(SUM(m.cantidad), 0)::float8 AS total_contado
			FROM public.tbl_conteo_productos p
			LEFT JOIN public.tbl_conteo_movimientos m
				ON m.id_conteo_producto = p.id_conteo_producto
			${whereClause}
			GROUP BY p.id_conteo_producto, p.nombre
			ORDER BY p.nombre ASC
			LIMIT $${params.length}
		`;

		const result = await pool.query(query, params);
		return result.rows.map((row) => ({
			id_conteo_producto: row.id_conteo_producto,
			nombre: row.nombre,
			total_contado: Number(row.total_contado) || 0,
		}));
	}

	async registrarConteo({ id_conteo_producto, id_usuario, cantidad, observacion = null }) {
		const idProducto = parseInt(id_conteo_producto, 10);
		const idUsuario = parseInt(id_usuario, 10);
		if (!Number.isInteger(idProducto) || idProducto <= 0) {
			throw crearErrorHttp("Debe seleccionar un producto válido", 400);
		}
		if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
			throw crearErrorHttp("Usuario inválido", 400);
		}
		const cantidadValida = parsearCantidadPositiva(cantidad);
		const obsLimpia = observacion ? normalizarTexto(observacion).slice(0, 500) : null;

		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			const productoResult = await client.query(
				`
				SELECT id_conteo_producto, nombre
				FROM public.tbl_conteo_productos
				WHERE id_conteo_producto = $1
				FOR UPDATE
				`,
				[idProducto]
			);

			if (productoResult.rows.length === 0) {
				throw crearErrorHttp("El producto seleccionado no existe en la lista de conteo", 404);
			}

			const movResult = await client.query(
				`
				INSERT INTO public.tbl_conteo_movimientos (
					id_conteo_producto,
					id_usuario,
					tipo,
					cantidad,
					observacion
				)
				VALUES ($1, $2, 'CONTEO', $3, $4)
				RETURNING id_conteo_movimiento, id_conteo_producto, id_usuario, tipo, cantidad::float8 AS cantidad, observacion, fecha_hora
				`,
				[idProducto, idUsuario, cantidadValida, obsLimpia]
			);

			const totalResult = await client.query(
				`
				SELECT COALESCE(SUM(cantidad), 0)::float8 AS total_contado
				FROM public.tbl_conteo_movimientos
				WHERE id_conteo_producto = $1
				`,
				[idProducto]
			);

			await client.query("COMMIT");

			return {
				movimiento: movResult.rows[0],
				producto: {
					id_conteo_producto: productoResult.rows[0].id_conteo_producto,
					nombre: productoResult.rows[0].nombre,
					total_contado: Number(totalResult.rows[0].total_contado) || 0,
				},
			};
		} catch (error) {
			await client.query("ROLLBACK");
			throw error;
		} finally {
			client.release();
		}
	}

	async registrarCorreccion({ id_conteo_producto, id_usuario, cantidad, observacion = null }) {
		const idProducto = parseInt(id_conteo_producto, 10);
		const idUsuario = parseInt(id_usuario, 10);
		if (!Number.isInteger(idProducto) || idProducto <= 0) {
			throw crearErrorHttp("Debe seleccionar un producto válido", 400);
		}
		if (!Number.isInteger(idUsuario) || idUsuario <= 0) {
			throw crearErrorHttp("Usuario inválido", 400);
		}
		const cantidadARestar = parsearCantidadPositiva(cantidad);
		const obsLimpia = observacion ? normalizarTexto(observacion).slice(0, 500) : null;

		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			const productoResult = await client.query(
				`
				SELECT id_conteo_producto, nombre
				FROM public.tbl_conteo_productos
				WHERE id_conteo_producto = $1
				FOR UPDATE
				`,
				[idProducto]
			);

			if (productoResult.rows.length === 0) {
				throw crearErrorHttp("El producto seleccionado no existe en la lista de conteo", 404);
			}

			const totalActualResult = await client.query(
				`
				SELECT COALESCE(SUM(cantidad), 0)::float8 AS total_contado
				FROM public.tbl_conteo_movimientos
				WHERE id_conteo_producto = $1
				`,
				[idProducto]
			);

			const totalAnterior = Number(totalActualResult.rows[0].total_contado) || 0;
			const totalNuevo = Math.round((totalAnterior - cantidadARestar) * 100) / 100;

			if (totalNuevo < 0) {
				throw crearErrorHttp(
					`No se puede restar ${cantidadARestar} porque el producto solo tiene ${totalAnterior} acumulado`,
					400
				);
			}

			const movResult = await client.query(
				`
				INSERT INTO public.tbl_conteo_movimientos (
					id_conteo_producto,
					id_usuario,
					tipo,
					cantidad,
					observacion
				)
				VALUES ($1, $2, 'CORRECCION', $3, $4)
				RETURNING id_conteo_movimiento, id_conteo_producto, id_usuario, tipo, cantidad::float8 AS cantidad, observacion, fecha_hora
				`,
				[idProducto, idUsuario, -cantidadARestar, obsLimpia]
			);

			await client.query("COMMIT");

			return {
				movimiento: movResult.rows[0],
				producto: {
					id_conteo_producto: productoResult.rows[0].id_conteo_producto,
					nombre: productoResult.rows[0].nombre,
					total_anterior: totalAnterior,
					total_contado: totalNuevo,
				},
			};
		} catch (error) {
			await client.query("ROLLBACK");
			throw error;
		} finally {
			client.release();
		}
	}

	async obtenerResumen({ buscar = "", estado = "todos" } = {}) {
		const texto = normalizarTexto(buscar);
		const params = [];
		let whereProducto = "";
		if (texto) {
			params.push(`%${texto}%`);
			whereProducto = "WHERE p.nombre ILIKE $1";
		}

		let havingClause = "";
		if (estado === "contados") {
			havingClause = "HAVING COALESCE(SUM(m.cantidad), 0) > 0";
		} else if (estado === "sin_contar") {
			havingClause = "HAVING COALESCE(SUM(m.cantidad), 0) = 0";
		}

		const [productosRes, porUsuarioRes, detalleUsuarioRes, totalesRes] = await Promise.all([
			pool.query(
				`
				SELECT
					p.id_conteo_producto,
					p.nombre,
					COALESCE(SUM(CASE WHEN m.tipo = 'CONTEO' THEN m.cantidad ELSE 0 END), 0)::float8 AS total_sumado,
					COALESCE(SUM(CASE WHEN m.tipo = 'CORRECCION' THEN ABS(m.cantidad) ELSE 0 END), 0)::float8 AS total_restado,
					COALESCE(SUM(m.cantidad), 0)::float8 AS total_contado,
					COUNT(m.id_conteo_movimiento)::int AS cantidad_movimientos,
					COUNT(DISTINCT m.id_usuario)::int AS usuarios_participantes
				FROM public.tbl_conteo_productos p
				LEFT JOIN public.tbl_conteo_movimientos m
					ON m.id_conteo_producto = p.id_conteo_producto
				${whereProducto}
				GROUP BY p.id_conteo_producto, p.nombre
				${havingClause}
				ORDER BY p.nombre ASC
				`,
				params
			),
			pool.query(`
				SELECT
					u.id_usuarios,
					TRIM(CONCAT(COALESCE(u.nombre, ''), ' ', COALESCE(u.apellido, ''))) AS usuario_nombre,
					u.documento,
					COALESCE(SUM(CASE WHEN m.tipo = 'CONTEO' THEN m.cantidad ELSE 0 END), 0)::float8 AS total_sumado,
					COALESCE(SUM(CASE WHEN m.tipo = 'CORRECCION' THEN ABS(m.cantidad) ELSE 0 END), 0)::float8 AS total_restado,
					COALESCE(SUM(m.cantidad), 0)::float8 AS total_neto,
					COUNT(m.id_conteo_movimiento)::int AS cantidad_movimientos,
					COUNT(DISTINCT m.id_conteo_producto)::int AS productos_distintos
				FROM public.tbl_conteo_movimientos m
				INNER JOIN public.usuarios u
					ON u.id_usuarios = m.id_usuario
				GROUP BY u.id_usuarios, u.nombre, u.apellido, u.documento
				ORDER BY total_neto DESC, usuario_nombre ASC
			`),
			pool.query(`
				SELECT
					u.id_usuarios,
					TRIM(CONCAT(COALESCE(u.nombre, ''), ' ', COALESCE(u.apellido, ''))) AS usuario_nombre,
					u.documento,
					p.id_conteo_producto,
					p.nombre AS producto_nombre,
					COALESCE(SUM(CASE WHEN m.tipo = 'CONTEO' THEN m.cantidad ELSE 0 END), 0)::float8 AS total_sumado,
					COALESCE(SUM(CASE WHEN m.tipo = 'CORRECCION' THEN ABS(m.cantidad) ELSE 0 END), 0)::float8 AS total_restado,
					COALESCE(SUM(m.cantidad), 0)::float8 AS total_neto,
					COUNT(m.id_conteo_movimiento)::int AS cantidad_movimientos
				FROM public.tbl_conteo_movimientos m
				INNER JOIN public.usuarios u
					ON u.id_usuarios = m.id_usuario
				INNER JOIN public.tbl_conteo_productos p
					ON p.id_conteo_producto = m.id_conteo_producto
				GROUP BY u.id_usuarios, u.nombre, u.apellido, u.documento, p.id_conteo_producto, p.nombre
				ORDER BY usuario_nombre ASC, p.nombre ASC
			`),
			pool.query(`
				WITH totales_prod AS (
					SELECT
						p.id_conteo_producto,
						COALESCE(SUM(m.cantidad), 0)::float8 AS total_contado,
						COUNT(m.id_conteo_movimiento)::int AS movs
					FROM public.tbl_conteo_productos p
					LEFT JOIN public.tbl_conteo_movimientos m
						ON m.id_conteo_producto = p.id_conteo_producto
					GROUP BY p.id_conteo_producto
				)
				SELECT
					COUNT(*)::int AS total_productos,
					COUNT(*) FILTER (WHERE total_contado > 0)::int AS productos_contados,
					COUNT(*) FILTER (WHERE total_contado = 0)::int AS productos_sin_contar,
					COALESCE(SUM(total_contado), 0)::float8 AS total_unidades,
					COALESCE(SUM(movs), 0)::int AS total_movimientos
				FROM totales_prod
			`),
		]);

		const totalesRow = totalesRes.rows[0] || {};
		return {
			productos: productosRes.rows.map((r) => ({
				...r,
				total_sumado: Number(r.total_sumado) || 0,
				total_restado: Number(r.total_restado) || 0,
				total_contado: Number(r.total_contado) || 0,
			})),
			por_usuario: porUsuarioRes.rows.map((r) => ({
				...r,
				total_sumado: Number(r.total_sumado) || 0,
				total_restado: Number(r.total_restado) || 0,
				total_neto: Number(r.total_neto) || 0,
			})),
			detalle_por_usuario: detalleUsuarioRes.rows.map((r) => ({
				...r,
				total_sumado: Number(r.total_sumado) || 0,
				total_restado: Number(r.total_restado) || 0,
				total_neto: Number(r.total_neto) || 0,
			})),
			totales: {
				total_productos: Number(totalesRow.total_productos) || 0,
				productos_contados: Number(totalesRow.productos_contados) || 0,
				productos_sin_contar: Number(totalesRow.productos_sin_contar) || 0,
				total_unidades: Number(totalesRow.total_unidades) || 0,
				total_movimientos: Number(totalesRow.total_movimientos) || 0,
			},
		};
	}

	async obtenerMovimientos({ id_conteo_producto, id_usuario, tipo, limite = 200 } = {}) {
		const conditions = [];
		const params = [];

		if (id_conteo_producto) {
			const idProd = parseInt(id_conteo_producto, 10);
			if (Number.isInteger(idProd) && idProd > 0) {
				params.push(idProd);
				conditions.push(`m.id_conteo_producto = $${params.length}`);
			}
		}

		if (id_usuario) {
			const idUser = parseInt(id_usuario, 10);
			if (Number.isInteger(idUser) && idUser > 0) {
				params.push(idUser);
				conditions.push(`m.id_usuario = $${params.length}`);
			}
		}

		if (tipo === "CONTEO" || tipo === "CORRECCION") {
			params.push(tipo);
			conditions.push(`m.tipo = $${params.length}`);
		}

		const limiteValido = Math.min(Math.max(parseInt(limite, 10) || 200, 1), 5000);
		params.push(limiteValido);

		const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

		const result = await pool.query(
			`
			SELECT
				m.id_conteo_movimiento,
				m.id_conteo_producto,
				p.nombre AS producto_nombre,
				m.id_usuario,
				TRIM(CONCAT(COALESCE(u.nombre, ''), ' ', COALESCE(u.apellido, ''))) AS usuario_nombre,
				u.documento AS usuario_documento,
				m.tipo,
				m.cantidad::float8 AS cantidad,
				m.observacion,
				m.fecha_hora
			FROM public.tbl_conteo_movimientos m
			INNER JOIN public.tbl_conteo_productos p
				ON p.id_conteo_producto = m.id_conteo_producto
			INNER JOIN public.usuarios u
				ON u.id_usuarios = m.id_usuario
			${whereClause}
			ORDER BY m.fecha_hora DESC, m.id_conteo_movimiento DESC
			LIMIT $${params.length}
			`,
			params
		);

		return result.rows.map((row) => ({
			...row,
			cantidad: Number(row.cantidad) || 0,
		}));
	}

	async reiniciarConteo({ eliminarProductos = false } = {}) {
		const client = await pool.connect();
		try {
			await client.query("BEGIN");
			if (eliminarProductos) {
				await client.query("DELETE FROM public.tbl_conteo_productos");
			} else {
				await client.query("DELETE FROM public.tbl_conteo_movimientos");
			}
			await client.query("COMMIT");
			logger.info({ eliminarProductos }, "Conteo de inventario reiniciado");
			return { eliminarProductos };
		} catch (error) {
			await client.query("ROLLBACK");
			throw error;
		} finally {
			client.release();
		}
	}

	async generarPlantillaExcel() {
		const workbook = new ExcelJS.Workbook();
		const sheet = workbook.addWorksheet("Productos");
		sheet.columns = [{ header: "Nombre", key: "nombre", width: 45 }];
		sheet.getRow(1).font = { bold: true };
		sheet.addRow({ nombre: "Bolsa Polietileno 10x12" });
		sheet.addRow({ nombre: "Tubería PVC 1/2 pulgada" });
		return workbook.xlsx.writeBuffer();
	}

	async generarExcelResultados() {
		const [resumen, movimientos] = await Promise.all([
			this.obtenerResumen({ buscar: "", estado: "todos" }),
			this.obtenerMovimientos({ limite: 5000 }),
		]);

		const workbook = new ExcelJS.Workbook();
		workbook.creator = "Acquapack ERP";
		workbook.created = new Date();

		// Hoja 1: Inventario Final Consolidado
		const hojaProductos = workbook.addWorksheet("Inventario Final");
		hojaProductos.columns = [
			{ header: "Producto", key: "nombre", width: 45 },
			{ header: "Total Contado", key: "total_contado", width: 16 },
			{ header: "Sumas (Conteo)", key: "total_sumado", width: 16 },
			{ header: "Restas (Corrección)", key: "total_restado", width: 18 },
			{ header: "Registros", key: "cantidad_movimientos", width: 12 },
		];
		hojaProductos.getRow(1).font = { bold: true };
		for (const prod of resumen.productos) {
			hojaProductos.addRow(prod);
		}
		const filaTotal = hojaProductos.addRow({
			nombre: "TOTAL GENERAL",
			total_contado: resumen.totales.total_unidades,
			total_sumado: "",
			total_restado: "",
			cantidad_movimientos: resumen.totales.total_movimientos,
		});
		filaTotal.font = { bold: true };

		// Hoja 2: Conteo por Usuario (desglose por producto)
		const hojaUsuarios = workbook.addWorksheet("Conteo por Usuario");
		hojaUsuarios.columns = [
			{ header: "Usuario", key: "usuario_nombre", width: 30 },
			{ header: "Documento", key: "documento", width: 18 },
			{ header: "Producto", key: "producto_nombre", width: 42 },
			{ header: "Sumas", key: "total_sumado", width: 14 },
			{ header: "Restas", key: "total_restado", width: 14 },
			{ header: "Total Neto", key: "total_neto", width: 14 },
			{ header: "Registros", key: "cantidad_movimientos", width: 12 },
		];
		hojaUsuarios.getRow(1).font = { bold: true };
		for (const item of resumen.detalle_por_usuario) {
			hojaUsuarios.addRow(item);
		}

		// Hoja 3: Historial de Movimientos
		const hojaMovimientos = workbook.addWorksheet("Historial Movimientos");
		hojaMovimientos.columns = [
			{ header: "Fecha y Hora (CO)", key: "fecha", width: 22 },
			{ header: "Usuario", key: "usuario_nombre", width: 28 },
			{ header: "Producto", key: "producto_nombre", width: 42 },
			{ header: "Tipo", key: "tipo", width: 14 },
			{ header: "Cantidad", key: "cantidad", width: 14 },
			{ header: "Observación", key: "observacion", width: 35 },
		];
		hojaMovimientos.getRow(1).font = { bold: true };
		for (const mov of movimientos) {
			hojaMovimientos.addRow({
				fecha: formatearFechaColombia(mov.fecha_hora),
				usuario_nombre: mov.usuario_nombre,
				producto_nombre: mov.producto_nombre,
				tipo: mov.tipo,
				cantidad: mov.cantidad,
				observacion: mov.observacion || "",
			});
		}

		return workbook.xlsx.writeBuffer();
	}

	async generarExcelFormatoImportacion({ templateBuffer = null } = {}) {
		const productosRes = await pool.query(`
			SELECT
				p.id_conteo_producto,
				p.nombre,
				COALESCE(SUM(m.cantidad), 0)::float8 AS total_contado
			FROM public.tbl_conteo_productos p
			LEFT JOIN public.tbl_conteo_movimientos m
				ON m.id_conteo_producto = p.id_conteo_producto
			GROUP BY p.id_conteo_producto, p.nombre
			ORDER BY p.nombre ASC
		`);

		const workbook = new ExcelJS.Workbook();
		if (templateBuffer) {
			await workbook.xlsx.load(templateBuffer);
		} else {
			if (!fs.existsSync(RUTA_PLANTILLA_IMPORTACION)) {
				throw crearErrorHttp(
					"No se encontró la plantilla base de importación de conteo físico en el servidor",
					500
				);
			}
			await workbook.xlsx.readFile(RUTA_PLANTILLA_IMPORTACION);
		}

		const hojaDatos = workbook.getWorksheet("Datos") || workbook.worksheets[0];
		if (!hojaDatos) {
			throw crearErrorHttp("La plantilla de importación no contiene la hoja Datos", 500);
		}

		const erpPorClave = new Map();
		for (const row of productosRes.rows) {
			const nombreLimpio = normalizarTexto(row.nombre);
			const clave = normalizarClave(nombreLimpio);
			if (!clave) continue;

			const cantidad = Math.round((Number(row.total_contado) || 0) * 100) / 100;
			if (erpPorClave.has(clave)) {
				const existente = erpPorClave.get(clave);
				existente.total_contado =
					Math.round((existente.total_contado + cantidad) * 100) / 100;
			} else {
				erpPorClave.set(clave, {
					nombre: nombreLimpio,
					total_contado: cantidad,
					emparejado: false,
				});
			}
		}

		const filasPlantilla = [];
		const codigosPorClave = new Map();
		const totalFilas = hojaDatos.rowCount;

		for (let rowNumber = 2; rowNumber <= totalFilas; rowNumber++) {
			const row = hojaDatos.getRow(rowNumber);
			const codigo = normalizarTexto(row.getCell(1).value);
			const nombre = normalizarTexto(row.getCell(2).value);
			if (!codigo && !nombre) continue;

			const clave = normalizarClave(nombre);
			filasPlantilla.push({ rowNumber, codigo, nombre, clave });

			if (clave) {
				if (!codigosPorClave.has(clave)) {
					codigosPorClave.set(clave, []);
				}
				codigosPorClave.get(clave).push(codigo || `Fila ${rowNumber}`);
			}
		}

		const hayDuplicados = Array.from(codigosPorClave.values()).some(
			(codigos) => codigos.length > 1
		);
		if (hayDuplicados) {
			const celdaHeaderNota = hojaDatos.getRow(1).getCell(6);
			celdaHeaderNota.value = "Nota";
			celdaHeaderNota.font = {
				name: "Calibri",
				size: 11,
				bold: true,
				color: { argb: "FF000000" },
			};
			hojaDatos.getColumn(6).width = 48;
		}

		const clavesAsignadas = new Set();
		for (const item of filasPlantilla) {
			const row = hojaDatos.getRow(item.rowNumber);
			row.getCell(3).value = null;
			row.getCell(4).value = null;

			const prodErp = item.clave ? erpPorClave.get(item.clave) : undefined;
			if (prodErp) {
				prodErp.emparejado = true;
			}

			const codigosGemelos = item.clave ? codigosPorClave.get(item.clave) || [] : [];
			const esDuplicado = codigosGemelos.length > 1;
			const esPrimeraAparicion = !item.clave || !clavesAsignadas.has(item.clave);

			if (item.clave && esPrimeraAparicion) {
				clavesAsignadas.add(item.clave);
			}

			const existencias =
				esPrimeraAparicion && prodErp ? Math.max(0, prodErp.total_contado) : 0;

			const cellExistencias = row.getCell(5);
			cellExistencias.value = Math.round(existencias * 100) / 100;
			cellExistencias.numFmt = "0.00";

			const cellNota = row.getCell(6);
			if (esDuplicado) {
				const codigoPrimario = codigosGemelos[0] || item.codigo;
				cellNota.value = esPrimeraAparicion
					? `DUPLICADO (${codigosGemelos.join(" / ")}) - conteo asignado aquí, revisar`
					: `DUPLICADO (mismo nombre que ${codigoPrimario}) - dejado en 0, revisar`;
				cellNota.font = {
					name: "Calibri",
					size: 11,
					color: { argb: "FFB91C1C" },
				};
			} else {
				cellNota.value = null;
			}
		}

		const noEmparejados = Array.from(erpPorClave.values())
			.filter((p) => !p.emparejado)
			.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

		let nextRowNum =
			(filasPlantilla.length > 0
				? filasPlantilla[filasPlantilla.length - 1].rowNumber
				: 1) + 1;

		for (const prodNuevo of noEmparejados) {
			const row = hojaDatos.getRow(nextRowNum++);
			row.getCell(1).value = null;
			row.getCell(2).value = prodNuevo.nombre;
			row.getCell(3).value = null;
			row.getCell(4).value = null;

			const cellExistencias = row.getCell(5);
			cellExistencias.value =
				Math.round(Math.max(0, prodNuevo.total_contado) * 100) / 100;
			cellExistencias.numFmt = "0.00";

			row.getCell(6).value = null;
		}

		return workbook.xlsx.writeBuffer();
	}
}

module.exports = new ConteoInventarioService();
module.exports._internals = {
	limpiarYFiltrarNombres,
	parsearCsvPrimeraColumna,
	parsearCantidadPositiva,
};
