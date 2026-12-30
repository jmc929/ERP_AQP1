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

function esEncabezadoCodigo(texto) {
	const clave = normalizarClave(texto);
	if (!clave) return false;
	return (
		clave === "codigo" ||
		clave === "cod" ||
		clave === "sku" ||
		clave.startsWith("codigo ") ||
		clave.startsWith("codigo_") ||
		clave.startsWith("cod.") ||
		clave.startsWith("cod ")
	);
}

function esEncabezadoNombre(texto) {
	const clave = normalizarClave(texto);
	if (!clave) return false;
	return (
		ENCABEZADOS_IGNORADOS.has(clave) ||
		clave.startsWith("nombre ") ||
		clave.startsWith("descripcion ")
	);
}

function parsearLineaCsv(linea, delimitador) {
	const celdas = [];
	let actual = "";
	let enComillas = false;

	for (let i = 0; i < linea.length; i++) {
		const ch = linea[i];
		if (ch === '"') {
			if (enComillas && linea[i + 1] === '"') {
				actual += '"';
				i++;
			} else {
				enComillas = !enComillas;
			}
		} else if (ch === delimitador && !enComillas) {
			celdas.push(normalizarTexto(actual));
			actual = "";
		} else {
			actual += ch;
		}
	}
	celdas.push(normalizarTexto(actual));
	return celdas;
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

function extraerFilasDesdeMatriz(matrizFilas, { permitirDosColumnasSinHeader = true } = {}) {
	if (!Array.isArray(matrizFilas) || matrizFilas.length === 0) return [];

	const primera = matrizFilas[0];
	const idxHeaderCodigo = primera.findIndex((c) => esEncabezadoCodigo(c));
	const idxHeaderNombre = primera.findIndex(
		(c, idx) => idx !== idxHeaderCodigo && esEncabezadoNombre(c)
	);

	// Caso 1: Tiene encabezados de Código y Nombre (ej. plantilla Siigo o plantilla de 2 columnas)
	if (idxHeaderCodigo >= 0 && idxHeaderNombre >= 0) {
		return matrizFilas.slice(1).map((celdas) => ({
			codigo: celdas[idxHeaderCodigo] || null,
			nombre: celdas[idxHeaderNombre] || "",
		}));
	}

	// Caso 2: Tiene encabezado solo de Nombre (1 columna)
	if (idxHeaderNombre >= 0 && idxHeaderCodigo === -1) {
		return matrizFilas.slice(1).map((celdas) => ({
			codigo: null,
			nombre: celdas[idxHeaderNombre] || celdas.find((c) => c !== "") || "",
		}));
	}

	// Caso 3: Tiene encabezado solo de Código en una columna y otra columna con texto
	if (idxHeaderCodigo >= 0) {
		const idxOtra = idxHeaderCodigo === 0 ? 1 : 0;
		return matrizFilas.slice(1).map((celdas) => {
			const posibleNombre = celdas[idxOtra] || "";
			const posibleCodigo = celdas[idxHeaderCodigo] || "";
			if (posibleNombre) {
				return { codigo: posibleCodigo || null, nombre: posibleNombre };
			}
			return { codigo: null, nombre: posibleCodigo };
		});
	}

	// Caso 4: Sin encabezados reconocidos -> si la primera fila tiene 2+ celdas (Código | Nombre)
	const primeraConTexto = primera.filter((c) => c !== "");
	if (permitirDosColumnasSinHeader && primeraConTexto.length >= 2 && primera[0] && primera[1]) {
		return matrizFilas.map((celdas) => {
			const col0 = celdas[0] || "";
			const col1 = celdas[1] || "";
			if (col0 && col1) {
				return { codigo: col0, nombre: col1 };
			}
			return { codigo: null, nombre: col1 || col0 };
		});
	}

	// Caso 5: Lista de una sola columna sin encabezado (solo nombres)
	return matrizFilas.map((celdas) => ({
		codigo: null,
		nombre: celdas.find((c) => c !== "") || "",
	}));
}

function limpiarYFiltrarProductos(filasCrudas) {
	const entradas = Array.isArray(filasCrudas) ? [...filasCrudas] : [];
	if (
		entradas.length > 0 &&
		typeof entradas[0] === "string" &&
		esEncabezadoNombre(entradas[0])
	) {
		entradas.shift();
	}

	const codigosVistos = new Set();
	const nombresConCodigoVistos = new Set();
	const nombresSinCodigoVistos = new Set();
	const productos = [];
	let duplicadosEnArchivo = 0;

	for (const item of entradas) {
		const rawCodigo = typeof item === "object" && item !== null ? item.codigo : null;
		const rawNombre = typeof item === "object" && item !== null ? item.nombre : item;

		const codigo = normalizarTexto(rawCodigo).slice(0, 100) || null;
		const nombre = normalizarTexto(rawNombre).slice(0, 300);
		if (!nombre) continue;

		const claveNombre = normalizarClave(nombre);
		if (!claveNombre) continue;

		if (codigo) {
			const claveCodigo = normalizarClave(codigo);
			if (codigosVistos.has(claveCodigo)) {
				duplicadosEnArchivo++;
				continue;
			}
			codigosVistos.add(claveCodigo);
			nombresConCodigoVistos.add(claveNombre);
			productos.push({ codigo, nombre });
		} else {
			if (
				nombresSinCodigoVistos.has(claveNombre) ||
				nombresConCodigoVistos.has(claveNombre)
			) {
				duplicadosEnArchivo++;
				continue;
			}
			nombresSinCodigoVistos.add(claveNombre);
			productos.push({ codigo: null, nombre });
		}
	}

	return {
		productos,
		nombres: productos.map((p) => p.nombre),
		duplicadosEnArchivo,
	};
}

function limpiarYFiltrarNombres(filasCrudas) {
	const { nombres, duplicadosEnArchivo } = limpiarYFiltrarProductos(filasCrudas);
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

	async agregarProducto({ nombre, codigo = null } = {}) {
		const nombreLimpio = normalizarTexto(nombre).slice(0, 300);
		if (!nombreLimpio) {
			throw crearErrorHttp("Debe ingresar el nombre del producto", 400);
		}

		const claveNueva = normalizarClave(nombreLimpio);
		if (!claveNueva) {
			throw crearErrorHttp("El nombre del producto no es válido", 400);
		}

		const codigoLimpio = normalizarTexto(codigo).slice(0, 100) || null;
		const claveCodigoNueva = codigoLimpio ? normalizarClave(codigoLimpio) : "";

		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			const existentesResult = await client.query(
				"SELECT id_conteo_producto, codigo, nombre FROM public.tbl_conteo_productos"
			);

			if (claveCodigoNueva) {
				const duplicadoCodigo = existentesResult.rows.find(
					(row) => row.codigo && normalizarClave(row.codigo) === claveCodigoNueva
				);
				if (duplicadoCodigo) {
					throw crearErrorHttp(
						`El código "${duplicadoCodigo.codigo}" ya existe en la lista para "${duplicadoCodigo.nombre}"`,
						409
					);
				}
			}

			const duplicadoNombre = existentesResult.rows.find((row) => {
				if (normalizarClave(row.nombre) !== claveNueva) return false;
				if (!claveCodigoNueva) return true;
				return !row.codigo || normalizarClave(row.codigo) === claveCodigoNueva;
			});
			if (duplicadoNombre) {
				throw crearErrorHttp(
					`El producto ya existe en la lista como "${duplicadoNombre.nombre}"`,
					409
				);
			}

			const insertResult = await client.query(
				`
				INSERT INTO public.tbl_conteo_productos (codigo, nombre)
				VALUES ($1, $2)
				RETURNING id_conteo_producto, codigo, nombre, fecha_carga
				`,
				[codigoLimpio, nombreLimpio]
			);

			await client.query("COMMIT");

			const nuevo = insertResult.rows[0];
			logger.info(
				{
					id_conteo_producto: nuevo.id_conteo_producto,
					codigo: nuevo.codigo || null,
					nombre: nuevo.nombre,
				},
				"Producto individual agregado a lista de conteo"
			);

			return {
				id_conteo_producto: nuevo.id_conteo_producto,
				codigo: nuevo.codigo || null,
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

	async extraerProductosDesdeArchivo(buffer, originalName = "") {
		if (!buffer || buffer.length === 0) {
			throw crearErrorHttp("El archivo está vacío", 400);
		}

		const ext = String(originalName).toLowerCase().trim();
		let filasExtraidas = [];

		if (ext.endsWith(".csv") || ext.endsWith(".txt")) {
			const textoCsv = buffer.toString("utf8").replace(/^\uFEFF/, "");
			const lineasNoVacias = textoCsv
				.split(/\r?\n/)
				.map((l) => l.trim())
				.filter(Boolean);

			if (lineasNoVacias.length > 0) {
				const primeraLinea = lineasNoVacias[0];
				const delimitador = primeraLinea.includes("\t")
					? "\t"
					: primeraLinea.includes(";")
						? ";"
						: ",";
				const primeraCeldas = parsearLineaCsv(primeraLinea, delimitador);
				const tieneHeadersCodigoYNombre =
					primeraCeldas.some((c) => esEncabezadoCodigo(c)) &&
					primeraCeldas.some((c) => esEncabezadoNombre(c));

				if (tieneHeadersCodigoYNombre) {
					const matrizCsv = lineasNoVacias.map((l) => parsearLineaCsv(l, delimitador));
					filasExtraidas = extraerFilasDesdeMatriz(matrizCsv, {
						permitirDosColumnasSinHeader: false,
					});
				} else {
					filasExtraidas = parsearCsvPrimeraColumna(textoCsv);
				}
			}
		} else if (ext.endsWith(".xlsx")) {
			const workbook = new ExcelJS.Workbook();
			try {
				await workbook.xlsx.load(buffer);
			} catch (error) {
				logger.warn({ err: error }, "Error al leer archivo Excel");
				throw crearErrorHttp(
					"No se pudo leer el archivo .xlsx. Verifica que sea un Excel válido.",
					400
				);
			}

			const worksheet = workbook.getWorksheet("Datos") || workbook.worksheets[0];
			if (!worksheet) {
				throw crearErrorHttp("El archivo Excel no contiene hojas", 400);
			}

			const matrizFilas = [];
			worksheet.eachRow({ includeEmpty: false }, (row) => {
				const valores = Array.isArray(row.values) ? row.values.slice(1) : [];
				const celdas = valores.map((val) => normalizarTexto(val));
				if (celdas.some((c) => c !== "")) {
					matrizFilas.push(celdas);
				}
			});

			filasExtraidas = extraerFilasDesdeMatriz(matrizFilas, {
				permitirDosColumnasSinHeader: true,
			});
		} else {
			throw crearErrorHttp("Formato no soportado. Sube un archivo .xlsx o .csv", 400);
		}

		const { productos, nombres, duplicadosEnArchivo } = limpiarYFiltrarProductos(filasExtraidas);
		if (productos.length === 0) {
			throw crearErrorHttp("No se encontraron productos válidos en el archivo", 400);
		}

		return { productos, nombres, duplicadosEnArchivo };
	}

	async extraerNombresDesdeArchivo(buffer, originalName = "") {
		return this.extraerProductosDesdeArchivo(buffer, originalName);
	}

	async importarProductos(items, { reemplazar = false } = {}) {
		if (!Array.isArray(items) || items.length === 0) {
			throw crearErrorHttp("Debe proporcionar al menos un producto para importar", 400);
		}

		const client = await pool.connect();
		try {
			await client.query("BEGIN");

			if (reemplazar) {
				await client.query("DELETE FROM public.tbl_conteo_productos");
			}

			const existentesResult = await client.query(
				"SELECT id_conteo_producto, codigo, nombre FROM public.tbl_conteo_productos ORDER BY id_conteo_producto ASC"
			);

			const existentesPorCodigo = new Map();
			const existentesSinCodigoPorNombre = new Map();
			const existentesTodosPorNombre = new Set();

			for (const row of existentesResult.rows) {
				const claveNombre = normalizarClave(row.nombre);
				if (claveNombre) {
					existentesTodosPorNombre.add(claveNombre);
				}
				const codLimpio = normalizarTexto(row.codigo);
				if (codLimpio) {
					existentesPorCodigo.set(normalizarClave(codLimpio), row);
				} else if (claveNombre) {
					if (!existentesSinCodigoPorNombre.has(claveNombre)) {
						existentesSinCodigoPorNombre.set(claveNombre, []);
					}
					existentesSinCodigoPorNombre.get(claveNombre).push(row);
				}
			}

			const porInsertarCodigos = [];
			const porInsertarNombres = [];
			const porActualizarCodigo = [];
			let omitidosExistentes = 0;

			for (const rawItem of items) {
				const rawCodigo =
					typeof rawItem === "object" && rawItem !== null ? rawItem.codigo : null;
				const rawNombre =
					typeof rawItem === "object" && rawItem !== null ? rawItem.nombre : rawItem;

				const codigo = normalizarTexto(rawCodigo).slice(0, 100) || null;
				const nombre = normalizarTexto(rawNombre).slice(0, 300);
				if (!nombre) continue;

				const claveNombre = normalizarClave(nombre);
				if (!claveNombre) continue;

				if (codigo) {
					const claveCodigo = normalizarClave(codigo);
					if (existentesPorCodigo.has(claveCodigo)) {
						omitidosExistentes++;
						continue;
					}

					const colaSinCodigo = existentesSinCodigoPorNombre.get(claveNombre);
					if (colaSinCodigo && colaSinCodigo.length > 0) {
						const filaExistente = colaSinCodigo.shift();
						porActualizarCodigo.push({
							id_conteo_producto: filaExistente.id_conteo_producto,
							codigo,
						});
						existentesPorCodigo.set(claveCodigo, { ...filaExistente, codigo });
						continue;
					}

					existentesPorCodigo.set(claveCodigo, { codigo, nombre });
					existentesTodosPorNombre.add(claveNombre);
					porInsertarCodigos.push(codigo);
					porInsertarNombres.push(nombre);
				} else {
					if (existentesTodosPorNombre.has(claveNombre)) {
						omitidosExistentes++;
						continue;
					}
					existentesTodosPorNombre.add(claveNombre);
					porInsertarCodigos.push(null);
					porInsertarNombres.push(nombre);
				}
			}

			if (porActualizarCodigo.length > 0) {
				await client.query(
					`
					UPDATE public.tbl_conteo_productos AS p
					SET codigo = u.codigo
					FROM UNNEST($1::int[], $2::text[]) AS u(id_conteo_producto, codigo)
					WHERE p.id_conteo_producto = u.id_conteo_producto
					`,
					[
						porActualizarCodigo.map((r) => r.id_conteo_producto),
						porActualizarCodigo.map((r) => r.codigo),
					]
				);
			}

			if (porInsertarNombres.length > 0) {
				await client.query(
					`
					INSERT INTO public.tbl_conteo_productos (codigo, nombre)
					SELECT * FROM UNNEST($1::text[], $2::text[])
					`,
					[porInsertarCodigos, porInsertarNombres]
				);
			}

			const totalResult = await client.query(
				"SELECT COUNT(*)::int AS total FROM public.tbl_conteo_productos"
			);

			await client.query("COMMIT");

			logger.info(
				{
					insertados: porInsertarNombres.length,
					codigosActualizados: porActualizarCodigo.length,
					omitidosExistentes,
					reemplazar,
					totalEnCatalogo: totalResult.rows[0].total,
				},
				"Productos de conteo importados"
			);

			return {
				insertados: porInsertarNombres.length,
				codigosActualizados: porActualizarCodigo.length,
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
		const limiteValido = Math.min(Math.max(Number.parseInt(limite, 10) || 50, 1), 500);

		const params = [];
		let whereClause = "";
		if (texto) {
			params.push(`%${texto}%`);
			whereClause = `WHERE (p.nombre ILIKE $1 OR COALESCE(p.codigo, '') ILIKE $1)`;
		}
		params.push(limiteValido);

		const query = `
			SELECT
				p.id_conteo_producto,
				p.codigo,
				p.nombre,
				COALESCE(SUM(m.cantidad), 0)::float8 AS total_contado
			FROM public.tbl_conteo_productos p
			LEFT JOIN public.tbl_conteo_movimientos m
				ON m.id_conteo_producto = p.id_conteo_producto
			${whereClause}
			GROUP BY p.id_conteo_producto, p.codigo, p.nombre
			ORDER BY p.nombre ASC, p.codigo ASC NULLS LAST
			LIMIT $${params.length}
		`;

		const result = await pool.query(query, params);
		return result.rows.map((row) => ({
			id_conteo_producto: row.id_conteo_producto,
			codigo: row.codigo || null,
			nombre: row.nombre,
			total_contado: Number(row.total_contado) || 0,
		}));
	}

	async registrarConteo({ id_conteo_producto, id_usuario, cantidad, observacion = null }) {
		const idProducto = Number.parseInt(id_conteo_producto, 10);
		const idUsuario = Number.parseInt(id_usuario, 10);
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
				SELECT id_conteo_producto, codigo, nombre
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
					codigo: productoResult.rows[0].codigo || null,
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
		const idProducto = Number.parseInt(id_conteo_producto, 10);
		const idUsuario = Number.parseInt(id_usuario, 10);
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
				SELECT id_conteo_producto, codigo, nombre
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
					codigo: productoResult.rows[0].codigo || null,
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
			whereProducto =
				"WHERE (p.nombre ILIKE $1 OR COALESCE(p.codigo, '') ILIKE $1)";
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
					p.codigo,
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
				GROUP BY p.id_conteo_producto, p.codigo, p.nombre
				${havingClause}
				ORDER BY p.nombre ASC, p.codigo ASC NULLS LAST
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
					p.codigo AS producto_codigo,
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
				GROUP BY u.id_usuarios, u.nombre, u.apellido, u.documento, p.id_conteo_producto, p.codigo, p.nombre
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
			const idProd = Number.parseInt(id_conteo_producto, 10);
			if (Number.isInteger(idProd) && idProd > 0) {
				params.push(idProd);
				conditions.push(`m.id_conteo_producto = $${params.length}`);
			}
		}

		if (id_usuario) {
			const idUser = Number.parseInt(id_usuario, 10);
			if (Number.isInteger(idUser) && idUser > 0) {
				params.push(idUser);
				conditions.push(`m.id_usuario = $${params.length}`);
			}
		}

		if (tipo === "CONTEO" || tipo === "CORRECCION") {
			params.push(tipo);
			conditions.push(`m.tipo = $${params.length}`);
		}

		const limiteValido = Math.min(Math.max(Number.parseInt(limite, 10) || 200, 1), 5000);
		params.push(limiteValido);

		const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

		const result = await pool.query(
			`
			SELECT
				m.id_conteo_movimiento,
				m.id_conteo_producto,
				p.codigo AS producto_codigo,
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
		sheet.columns = [
			{ header: "Código", key: "codigo", width: 22 },
			{ header: "Nombre", key: "nombre", width: 45 },
		];
		sheet.getRow(1).font = { bold: true };
		sheet.addRow({ codigo: "18AI04INS", nombre: 'INSERTO 1 1/2"' });
		sheet.addRow({ codigo: "12PVC110", nombre: 'CODO PVC PRESION 1/2"' });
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
			{ header: "Código", key: "codigo", width: 20 },
			{ header: "Producto", key: "nombre", width: 45 },
			{ header: "Total Contado", key: "total_contado", width: 16 },
			{ header: "Sumas (Conteo)", key: "total_sumado", width: 16 },
			{ header: "Restas (Corrección)", key: "total_restado", width: 18 },
			{ header: "Registros", key: "cantidad_movimientos", width: 12 },
		];
		hojaProductos.getRow(1).font = { bold: true };
		for (const prod of resumen.productos) {
			hojaProductos.addRow({
				...prod,
				codigo: prod.codigo || "",
			});
		}
		const filaTotal = hojaProductos.addRow({
			codigo: "",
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
			{ header: "Código", key: "producto_codigo", width: 20 },
			{ header: "Producto", key: "producto_nombre", width: 42 },
			{ header: "Sumas", key: "total_sumado", width: 14 },
			{ header: "Restas", key: "total_restado", width: 14 },
			{ header: "Total Neto", key: "total_neto", width: 14 },
			{ header: "Registros", key: "cantidad_movimientos", width: 12 },
		];
		hojaUsuarios.getRow(1).font = { bold: true };
		for (const item of resumen.detalle_por_usuario) {
			hojaUsuarios.addRow({
				...item,
				producto_codigo: item.producto_codigo || "",
			});
		}

		// Hoja 3: Historial de Movimientos
		const hojaMovimientos = workbook.addWorksheet("Historial Movimientos");
		hojaMovimientos.columns = [
			{ header: "Fecha y Hora (CO)", key: "fecha", width: 22 },
			{ header: "Usuario", key: "usuario_nombre", width: 28 },
			{ header: "Código", key: "producto_codigo", width: 20 },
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
				producto_codigo: mov.producto_codigo || "",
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
				p.codigo,
				p.nombre,
				COALESCE(SUM(m.cantidad), 0)::float8 AS total_contado
			FROM public.tbl_conteo_productos p
			LEFT JOIN public.tbl_conteo_movimientos m
				ON m.id_conteo_producto = p.id_conteo_producto
			GROUP BY p.id_conteo_producto, p.codigo, p.nombre
			ORDER BY p.nombre ASC, p.id_conteo_producto ASC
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

		const todosProductosErp = [];
		const erpPorCodigo = new Map();
		const erpSinCodigoPorNombre = new Map();

		for (const row of productosRes.rows) {
			const codigoLimpio = normalizarTexto(row.codigo) || null;
			const nombreLimpio = normalizarTexto(row.nombre);
			const claveNombre = normalizarClave(nombreLimpio);
			const claveCodigo = codigoLimpio ? normalizarClave(codigoLimpio) : "";
			if (!claveNombre && !claveCodigo) continue;

			const cantidad = Math.round((Number(row.total_contado) || 0) * 100) / 100;

			if (claveCodigo) {
				if (erpPorCodigo.has(claveCodigo)) {
					const existente = erpPorCodigo.get(claveCodigo);
					existente.total_contado =
						Math.round((existente.total_contado + cantidad) * 100) / 100;
				} else {
					const item = {
						codigo: codigoLimpio,
						nombre: nombreLimpio,
						total_contado: cantidad,
						emparejado: false,
					};
					erpPorCodigo.set(claveCodigo, item);
					todosProductosErp.push(item);
				}
			} else if (claveNombre) {
				if (erpSinCodigoPorNombre.has(claveNombre)) {
					const existente = erpSinCodigoPorNombre.get(claveNombre);
					existente.total_contado =
						Math.round((existente.total_contado + cantidad) * 100) / 100;
				} else {
					const item = {
						codigo: null,
						nombre: nombreLimpio,
						total_contado: cantidad,
						emparejado: false,
					};
					erpSinCodigoPorNombre.set(claveNombre, item);
					todosProductosErp.push(item);
				}
			}
		}

		const filasPlantilla = [];
		const codigosPorClaveNombre = new Map();
		const totalFilas = hojaDatos.rowCount;

		for (let rowNumber = 2; rowNumber <= totalFilas; rowNumber++) {
			const row = hojaDatos.getRow(rowNumber);
			const codigo = normalizarTexto(row.getCell(1).value);
			const nombre = normalizarTexto(row.getCell(2).value);
			if (!codigo && !nombre) continue;

			const claveCodigo = codigo ? normalizarClave(codigo) : "";
			const claveNombre = normalizarClave(nombre);
			filasPlantilla.push({ rowNumber, codigo, nombre, claveCodigo, claveNombre });

			if (claveNombre) {
				if (!codigosPorClaveNombre.has(claveNombre)) {
					codigosPorClaveNombre.set(claveNombre, []);
				}
				codigosPorClaveNombre.get(claveNombre).push(codigo || `Fila ${rowNumber}`);
			}
		}

		const hayDuplicados = Array.from(codigosPorClaveNombre.values()).some(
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

		const clavesNombreAsignadas = new Set();
		for (const item of filasPlantilla) {
			const row = hojaDatos.getRow(item.rowNumber);
			row.getCell(3).value = null;
			row.getCell(4).value = null;

			const codigosGemelos = item.claveNombre
				? codigosPorClaveNombre.get(item.claveNombre) || []
				: [];
			const esDuplicado = codigosGemelos.length > 1;
			const esPrimeraAparicionNombre =
				!item.claveNombre || !clavesNombreAsignadas.has(item.claveNombre);

			if (item.claveNombre && esPrimeraAparicionNombre) {
				clavesNombreAsignadas.add(item.claveNombre);
			}

			let existencias = 0;
			let emparejadoPorCodigo = false;

			if (item.claveCodigo && erpPorCodigo.has(item.claveCodigo)) {
				const prodPorCodigo = erpPorCodigo.get(item.claveCodigo);
				prodPorCodigo.emparejado = true;
				emparejadoPorCodigo = true;
				existencias = Math.max(0, prodPorCodigo.total_contado);
			} else if (
				item.claveNombre &&
				erpSinCodigoPorNombre.has(item.claveNombre)
			) {
				const prodPorNombre = erpSinCodigoPorNombre.get(item.claveNombre);
				prodPorNombre.emparejado = true;
				existencias = esPrimeraAparicionNombre
					? Math.max(0, prodPorNombre.total_contado)
					: 0;
			}

			const cellExistencias = row.getCell(5);
			cellExistencias.value = Math.round(existencias * 100) / 100;
			cellExistencias.numFmt = "0.00";

			const cellNota = row.getCell(6);
			if (esDuplicado) {
				const codigoPrimario = codigosGemelos[0] || item.codigo;
				if (emparejadoPorCodigo) {
					cellNota.value = `DUPLICADO (${codigosGemelos.join(" / ")}) - revisar código`;
				} else {
					cellNota.value = esPrimeraAparicionNombre
						? `DUPLICADO (${codigosGemelos.join(" / ")}) - conteo asignado aquí, revisar`
						: `DUPLICADO (mismo nombre que ${codigoPrimario}) - dejado en 0, revisar`;
				}
				cellNota.font = {
					name: "Calibri",
					size: 11,
					color: { argb: "FFB91C1C" },
				};
			} else {
				cellNota.value = null;
			}
		}

		const noEmparejados = todosProductosErp
			.filter((p) => !p.emparejado)
			.sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

		let nextRowNum =
			(filasPlantilla.length > 0
				? filasPlantilla[filasPlantilla.length - 1].rowNumber
				: 1) + 1;

		for (const prodNuevo of noEmparejados) {
			const row = hojaDatos.getRow(nextRowNum++);
			row.getCell(1).value = prodNuevo.codigo || null;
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
	limpiarYFiltrarProductos,
	parsearCsvPrimeraColumna,
	parsearCantidadPositiva,
};
