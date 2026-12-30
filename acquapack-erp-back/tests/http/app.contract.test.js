const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

// Instalar mock de Prisma antes de importar Express app (que monta produccion)
const { installPrismaMock } = require("../helpers/prisma.mock");
installPrismaMock();

const app = require("../../src/app");
const { env } = require("../../src/config/env");
const { hashPassword } = require("../../src/common/security/password");
const { signToken } = require("../../src/common/security/jwt");
const { mockPoolQuery, mockPoolTransaction } = require("../helpers/db.mock");
const { createHttpTestClient } = require("../helpers/http.mock");

function buildBearerHeader({ id = 1, documento = "102030", roles = [{ id_rol: 1, nombre_rol: "Super Administrador" }] } = {}) {
	const token = signToken(
		{ sub: id, id_usuarios: id, documento, roles },
		{ secret: env.JWT_SECRET, expiresIn: "1h" }
	);
	return { Authorization: `Bearer ${token}` };
}

describe("Contrato HTTP de Express (src/app.js)", () => {
	let client;

	before(async () => {
		client = await createHttpTestClient(app);
	});

	after(async () => {
		await client.close();
	});

	it("GET /api/health responde 200 sin autenticación", async () => {
		// Arrange
		const endpoint = "/api/health";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 200);
		assert.equal(response.body.ok, true);
		assert.equal(response.body.service, "acquapack-erp-back");
		assert.ok(response.body.timestamp);
	});

	it("rechaza con 413 los cuerpos JSON que superan 1 MB", async () => {
		// Arrange
		const body = { documento: "x".repeat(1024 * 1024), password: "demo" };

		// Act
		const response = await client.request("POST", "/api/auth/login", { body });

		// Assert
		assert.equal(response.status, 413);
		assert.equal(response.body.error, "PayloadTooLarge");
	});

	it("GET /api/auth/test fue eliminado y responde 404", async () => {
		// Arrange
		const endpoint = "/api/auth/test";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 404);
	});

	it("GET /api/ruta-que-no-existe responde 404 mediante notFoundHandler", async () => {
		// Arrange
		const endpoint = "/api/ruta-que-no-existe";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 404);
		assert.deepEqual(response.body, {
			error: "Not Found",
			path: "/api/ruta-que-no-existe",
		});
	});

	it("rutas protegidas responden 401 sin token Bearer JWT", async () => {
		// Arrange
		const endpoint = "/api/usuarios";

		// Act
		const response = await client.request("GET", endpoint);

		// Assert
		assert.equal(response.status, 401);
		assert.equal(response.body.error, "No autorizado");
	});

	it("POST /api/auth/login valida campos requeridos con HTTP 400", async () => {
		// Arrange
		const payloadIncompleto = { documento: "102030" };

		// Act
		const response = await client.request("POST", "/api/auth/login", {
			body: payloadIncompleto,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.error, "Campos requeridos faltantes");
	});

	it("POST /api/auth/login autentica vía HTTP 200 emitiendo JWT válido para GET /api/auth/me", async (t) => {
		// Arrange
		const hashed = await hashPassword("demo");
		mockPoolQuery(t, async () => ({
			rows: [
				{
					id_usuarios: 1,
					documento: "102030",
					nombre: "Admin",
					apellido: "Test",
					correo_electronico: "admin@example.com",
					id_estado: 1,
					estado_nombre: "Activo",
					password: hashed,
					roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }],
				},
			],
		}));

		// Act
		const loginRes = await client.request("POST", "/api/auth/login", {
			body: { documento: "102030", password: "demo" },
		});
		const meRes = await client.request("GET", "/api/auth/me", {
			headers: { Authorization: `Bearer ${loginRes.body.token}` },
		});

		// Assert
		assert.equal(loginRes.status, 200);
		assert.equal(loginRes.body.success, true);
		assert.ok(loginRes.body.token);
		assert.equal(loginRes.body.usuario.documento, "102030");
		assert.equal(loginRes.body.usuario.password, undefined);
		assert.equal(meRes.status, 200);
		assert.equal(meRes.body.usuario.id_usuarios, 1);
	});

	it("RBAC bloquea con 403 a operario en módulos administrativos y permite rutas de planta", async (t) => {
		// Arrange
		const operarioHeaders = buildBearerHeader({
			id: 8,
			roles: [{ id_rol: 8, nombre_rol: "Operario" }],
		});
		mockPoolQuery(t, async () => ({ rows: [{ id_tipo_maquina: 1, nombre: "Extrusora" }] }));

		// Act
		const adminRouteRes = await client.request("GET", "/api/usuarios", {
			headers: operarioHeaders,
		});
		const informesRes = await client.request("GET", "/api/produccion/informes", {
			headers: operarioHeaders,
		});
		const tipoMaquinaRes = await client.request("GET", "/api/configuracion-produccion/tipo-maquina", {
			headers: operarioHeaders,
		});

		// Assert
		assert.equal(adminRouteRes.status, 403);
		assert.equal(informesRes.status, 403);
		assert.equal(tipoMaquinaRes.status, 200);
	});

	it("RBAC bloquea con 403 la edición de usuarios si no es Super Administrador", async () => {
		// Arrange
		const adminHeaders = buildBearerHeader({
			id: 2,
			roles: [{ id_rol: 2, nombre_rol: "Administrador" }],
		});

		// Act
		const response = await client.request("PUT", "/api/usuarios/7", {
			headers: adminHeaders,
			body: { nombre: "Modificado" },
		});

		// Assert
		assert.equal(response.status, 403);
		assert.match(response.body.message, /Super Administrador/);
	});

	it("un token con rol Super Administrador retirado en BD pierde el acceso total (403)", async (t) => {
		// Arrange
		const headers = buildBearerHeader(); // el JWT aún dice Super Administrador
		mockPoolQuery(t, async () => ({
			rows: [
				{
					__permisos_query: true,
					roles: [{ id_rol: 5, nombre_rol: "Auxiliar" }],
					codigos: [],
				},
			],
		}));

		// Act
		const response = await client.request("GET", "/api/niveles-acceso", { headers });

		// Assert
		assert.equal(response.status, 403);
	});

	it("un usuario con permiso de crear usuarios no puede crear un Super Administrador (403)", async (t) => {
		// Arrange
		const headers = buildBearerHeader({ id: 2, roles: [{ id_rol: 2, nombre_rol: "RRHH" }] });
		mockPoolQuery(t, async () => ({
			rows: [
				{
					__permisos_query: true,
					roles: [{ id_rol: 2, nombre_rol: "RRHH" }],
					codigos: ["gestion_humana.usuarios.crear"],
				},
			],
		}));
		const tx = mockPoolTransaction(t, async (sql) =>
			sql.includes("FROM public.rol WHERE id_rol = ANY")
				? { rows: [{ nombre: "Super Administrador" }] }
				: { rows: [] }
		);

		// Act
		const response = await client.request("POST", "/api/usuarios", {
			headers,
			body: { documento: "555", password: "x", roles: [1] },
		});

		// Assert
		assert.equal(response.status, 403);
		assert.equal(tx.client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(tx.client.calls.some((c) => c.sql.includes("INSERT INTO")), false);
	});

	it("POST /api/cajas/movimientos autenticado responde 400 cuando faltan campos obligatorios", async () => {
		// Arrange
		const headers = buildBearerHeader();
		const payload = { id_caja: 1, monto: 0 };

		// Act
		const response = await client.request("POST", "/api/cajas/movimientos", {
			headers,
			body: payload,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.error, "Campo requerido faltante");
	});

	it("POST /api/inventario/ajuste autenticado responde 400 si tipo de ajuste es inválido", async (t) => {
		// Arrange
		mockPoolTransaction(t);
		mockPoolQuery(t, async () => ({ rows: [] })); // resolución de permisos en BD
		const headers = buildBearerHeader();
		const payload = { tipo: "otro", id_bodega: 1, id_producto: 2, cantidad: 5 };

		// Act
		const response = await client.request("POST", "/api/inventario/ajuste", {
			headers,
			body: payload,
		});

		// Assert
		assert.equal(response.status, 400);
		assert.equal(response.body.success, false);
		assert.match(response.body.message, /tipo debe ser/);
	});

	it("GET y POST /api/configuracion-usuarios/tipo-documento-usuario gestionan catálogo dinámico", async (t) => {
		// Arrange
		const headers = buildBearerHeader();
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("WHERE codigo = $1")) return { rows: [] };
			return {
				rows: [
					{
						id_tipo_documento: 55,
						codigo: "certificado_alturas",
						nombre: "Certificado Alturas",
						etapa: "VIGENCIA",
						obligatorio: true,
						permite_multiples: true,
						requiere_fecha: true,
						vigencia_meses: 12,
						prioridad_alerta: "alta",
						activo: true,
						orden: 100,
					},
				],
			};
		});

		// Act
		const listRes = await client.request("GET", "/api/configuracion-usuarios/tipo-documento-usuario", {
			headers,
		});
		const createRes = await client.request("POST", "/api/configuracion-usuarios/tipo-documento-usuario", {
			headers,
			body: { nombre: "Certificado Alturas", etapa: "VIGENCIA", vigencia_meses: 12 },
		});

		// Assert
		assert.equal(listRes.status, 200);
		assert.equal(listRes.body.success, true);
		assert.equal(listRes.body.tiposDocumento.length, 1);
		assert.equal(createRes.status, 201);
		assert.equal(createRes.body.tipoDocumento.codigo, "certificado_alturas");
	});

	it("POST /api/usuarios/:id/documentos sube PDF vía multipart y GET /:docId/archivo lo descarga autenticado", async (t) => {
		// Arrange
		const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "acq-http-docs-"));
		const prevDir = process.env.DOCUMENTOS_DIR;
		process.env.DOCUMENTOS_DIR = tmpDir;

		try {
			const headers = buildBearerHeader({ id: 1 });
			let savedRow = null;

			mockPoolTransaction(t, async (sql, params) => {
				if (sql.includes("SELECT id_usuarios FROM public.usuarios")) return { rows: [{ id_usuarios: 7 }] };
				if (sql.includes("FROM public.tbl_tipo_documento_usuario")) {
					return {
						rows: [
							{
								id_tipo_documento: 2,
								nombre: "Cesantías",
								permite_multiples: true,
								vigencia_meses: 12,
								activo: true,
							},
						],
					};
				}
				if (sql.includes("INSERT INTO public.tbl_usuario_documentos")) {
					savedRow = {
						id_documento: 301,
						id_usuarios: params[0],
						id_tipo_documento: params[1],
						nombre_original: params[2],
						ruta_archivo: params[3],
						mime_type: params[4],
						tamano_bytes: params[5],
						fecha_documento: params[6],
						fecha_vencimiento: params[7],
						periodo: params[8],
					};
					return { rows: [savedRow] };
				}
				return { rows: [] };
			});

			mockPoolQuery(t, async () => ({ rows: savedRow ? [savedRow] : [] }));

			const pdfBytes = "%PDF-1.4 contenido de prueba acquapack";
			const form = new FormData();
			form.append("id_tipo_documento", "2");
			form.append("fecha_documento", "2026-02-14");
			form.append("periodo", "2026");
			form.append("archivo", new Blob([pdfBytes], { type: "application/pdf" }), "cesantias_2026.pdf");

			// Act
			const uploadRes = await fetch(`${client.baseUrl}/api/usuarios/7/documentos`, {
				method: "POST",
				headers,
				body: form,
			});
			const uploadJson = await uploadRes.json();

			const downloadRes = await fetch(`${client.baseUrl}/api/usuarios/7/documentos/301/archivo?download=1`, {
				headers,
			});
			const downloadedText = await downloadRes.text();

			// Assert
			assert.equal(uploadRes.status, 201);
			assert.equal(uploadJson.success, true);
			assert.equal(uploadJson.documento.fecha_vencimiento, "2027-02-14");

			assert.equal(downloadRes.status, 200);
			assert.equal(downloadRes.headers.get("content-type"), "application/pdf");
			assert.match(downloadRes.headers.get("content-disposition") || "", /attachment; filename="cesantias_2026\.pdf"/);
			assert.equal(downloadedText, pdfBytes);
		} finally {
			if (prevDir === undefined) delete process.env.DOCUMENTOS_DIR;
			else process.env.DOCUMENTOS_DIR = prevDir;
			fs.rmSync(tmpDir, { recursive: true, force: true });
		}
	});

	it("POST /api/usuarios/:id/documentos rechaza con HTTP 400 archivos no permitidos (ej. HTML/ejecutable)", async () => {
		// Arrange
		const headers = buildBearerHeader({ id: 1 });
		const form = new FormData();
		form.append("id_tipo_documento", "1");
		form.append("archivo", new Blob(["<script>alert(1)</script>"], { type: "text/html" }), "exploit.html");

		// Act
		const res = await fetch(`${client.baseUrl}/api/usuarios/7/documentos`, {
			method: "POST",
			headers,
			body: form,
		});
		const json = await res.json();

		// Assert
		assert.equal(res.status, 400);
		assert.equal(json.success, false);
		assert.match(json.message, /Solo se permiten archivos PDF o imágenes/);
	});

	it("Niveles de Acceso: requirePermission aplica interruptores dinámicos de BD (403 si apagado, 200 si encendido)", async (t) => {
		// Arrange: usuario con rol personalizado que solo tiene activo "cajas.ver" (sin "gestion_humana.nomina.ver")
		const rolPersonalizadoHeaders = buildBearerHeader({
			id: 42,
			roles: [{ id_rol: 15, nombre_rol: "Tesorero" }],
		});

		mockPoolQuery(t, async (sql) => {
			if (sql.includes("__permisos_query")) {
				return {
					rows: [
						{
							__permisos_query: true,
							roles: [{ id_rol: 15, nombre_rol: "Tesorero" }],
							codigos: ["cajas", "cajas.ver"],
						},
					],
				};
			}
			if (sql.includes("FROM public.cajas")) {
				return { rows: [{ id_caja: 1, nombre: "Caja Principal", saldo_actual: "500000" }] };
			}
			return { rows: [] };
		});

		// Act
		const misPermisosRes = await client.request("GET", "/api/niveles-acceso/mis-permisos", {
			headers: rolPersonalizadoHeaders,
		});
		const cajasRes = await client.request("GET", "/api/cajas", {
			headers: rolPersonalizadoHeaders,
		});
		const nominaBloqueadaRes = await client.request("GET", "/api/nomina", {
			headers: rolPersonalizadoHeaders,
		});
		const matrizBloqueadaRes = await client.request("GET", "/api/niveles-acceso", {
			headers: rolPersonalizadoHeaders,
		});

		// Assert
		assert.equal(misPermisosRes.status, 200);
		assert.deepEqual(misPermisosRes.body.permisos, ["cajas", "cajas.ver"]);
		assert.equal(cajasRes.status, 200);
		assert.equal(nominaBloqueadaRes.status, 403);
		assert.equal(matrizBloqueadaRes.status, 403);
	});

	it("GET /api/niveles-acceso devuelve árbol de 64 permisos y roles detallados a Super Administrador", async (t) => {
		// Arrange
		const superHeaders = buildBearerHeader({ id: 1 });
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("FROM public.rol")) {
				return { rows: [{ id_rol: 1, nombre: "Super Administrador" }] };
			}
			return { rows: [] };
		});

		// Act
		const res = await client.request("GET", "/api/niveles-acceso", {
			headers: superHeaders,
		});

		// Assert
		assert.equal(res.status, 200);
		assert.equal(res.body.success, true);
		assert.equal(res.body.total_permisos_catalogo, 64);
		assert.equal(res.body.arbol.length, 10);
		assert.equal(res.body.roles.length, 1);
		assert.equal(res.body.roles[0].es_super_admin, true);
	});
});
