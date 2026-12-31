const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

const { installPrismaMock } = require("../helpers/prisma.mock");
installPrismaMock();

const app = require("../../src/app");
const { routes } = require("../../src/routes");
const { env } = require("../../src/config/env");
const { signToken } = require("../../src/common/security/jwt");
const {
	TODOS_LOS_CODIGOS_PERMISOS,
} = require("../../src/modules/niveles-acceso/permisos.catalogo");
const { mockPoolQuery } = require("../helpers/db.mock");
const { createHttpTestClient } = require("../helpers/http.mock");

const ROL_SUPER = { id_rol: 1, nombre_rol: "Super Administrador" };
const ROL_ADMIN = { id_rol: 2, nombre_rol: "Administrador" };

function headersConRol(rol) {
	const token = signToken(
		{ sub: 1, id_usuarios: 1, documento: "102030", roles: [rol] },
		{ secret: env.JWT_SECRET, expiresIn: "1h" }
	);
	return { Authorization: `Bearer ${token}` };
}

/** Simula en BD un rol con TODOS los interruptores encendidos y delega el resto de consultas. */
function mockBd(t, rol, handler = () => ({ rows: [] })) {
	return mockPoolQuery(t, async (sql, params) => {
		if (sql.includes("__permisos_query")) {
			return {
				rows: [
					{ __permisos_query: true, roles: [rol], codigos: [...TODOS_LOS_CODIGOS_PERMISOS] },
				],
			};
		}
		return handler(sql, params);
	});
}

/** Recorre los routers de Express y devuelve todas las rutas DELETE montadas. */
function listarRutasDelete(router, prefijo = "") {
	return router.stack.flatMap((layer) => {
		if (layer.route) {
			return layer.route.methods.delete ? [`${prefijo}${layer.route.path}`] : [];
		}
		if (!layer.handle?.stack) return [];
		const base = layer.regexp.source
			.replace("^\\/", "/")
			.replace("\\/?(?=\\/|$)", "")
			.replaceAll("\\/", "/");
		return listarRutasDelete(layer.handle, base === "/" ? prefijo : `${prefijo}${base}`);
	});
}

describe("Eliminación exclusiva de Super Administrador", () => {
	let client;

	before(async () => {
		client = await createHttpTestClient(app);
	});

	after(async () => {
		await client.close();
	});

	it("ninguna ruta DELETE acepta a otro rol aunque tenga todos los permisos encendidos", async (t) => {
		// Arrange
		const bd = mockBd(t, ROL_ADMIN);
		const rutas = listarRutasDelete(routes).filter((r) => !r.startsWith("/niveles-acceso"));

		// Act
		const estados = [];
		for (const ruta of rutas) {
			const url = `/api${ruta.replace(/:\w+/g, "5")}`;
			const res = await client.request("DELETE", url, { headers: headersConRol(ROL_ADMIN) });
			estados.push([ruta, res.status]);
		}

		// Assert
		assert.ok(rutas.includes("/configuracion-cajas/cajas/:id"), rutas.join(", "));
		assert.ok(rutas.length >= 30, `solo se encontraron ${rutas.length} rutas`);
		assert.deepEqual(estados.filter(([, status]) => status !== 403), []);
		assert.equal(bd.calls.some((c) => c.sql.startsWith("DELETE")), false);
	});

	it("un token que aún dice Super Administrador no elimina si el rol fue retirado en BD", async (t) => {
		// Arrange
		const bd = mockBd(t, ROL_ADMIN);

		// Act
		const res = await client.request("DELETE", "/api/bodegas/5", {
			headers: headersConRol(ROL_SUPER),
		});

		// Assert
		assert.equal(res.status, 403);
		assert.equal(bd.calls.some((c) => c.sql.startsWith("DELETE")), false);
	});

	const registros = [
		["/api/configuracion-cajas/cajas/5", "public.cajas"],
		["/api/bodegas/5", "public.bodegas"],
		["/api/productos/5", "public.producto "],
		["/api/clientes/5", "public.clientes"],
		["/api/proveedores/5", "public.proveedor "],
	];

	for (const [url, tabla] of registros) {
		it(`Super Administrador: DELETE ${url} responde 200, 404 y 409 según el caso`, async (t) => {
			// Arrange
			let resultado;
			const bd = mockBd(t, ROL_SUPER, (sql) =>
				sql.startsWith("DELETE") ? resultado() : { rows: [] }
			);
			const eliminar = () =>
				client.request("DELETE", url, { headers: headersConRol(ROL_SUPER) });

			// Act
			resultado = () => ({ rows: [{ id: 5 }] });
			const ok = await eliminar();
			resultado = () => ({ rows: [] });
			const noExiste = await eliminar();
			resultado = () => {
				throw Object.assign(new Error("violates foreign key constraint"), { code: "23503" });
			};
			const enUso = await eliminar();

			// Assert
			assert.equal(ok.status, 200);
			assert.equal(noExiste.status, 404);
			assert.equal(enUso.status, 409);
			assert.match(enUso.body.message, /No se puede eliminar/);
			assert.ok(bd.calls.some((c) => c.sql.startsWith(`DELETE FROM ${tabla}`) && c.params[0] === 5));
		});
	}

	it("no elimina una bodega con traslados y rechaza IDs inválidos", async (t) => {
		// Arrange
		const bd = mockBd(t, ROL_SUPER, (sql) =>
			sql.includes("public.traslados") ? { rows: [{ id_traslado: 1 }] } : { rows: [] }
		);
		const headers = headersConRol(ROL_SUPER);

		// Act
		const conTraslados = await client.request("DELETE", "/api/bodegas/5", { headers });
		const idInvalido = await client.request("DELETE", "/api/bodegas/5abc", { headers });

		// Assert
		assert.equal(conTraslados.status, 409);
		assert.equal(idInvalido.status, 400);
		assert.equal(bd.calls.some((c) => c.sql.startsWith("DELETE")), false);
	});

	it("importar Excel reemplazando la lista de conteo exige Super Administrador", async (t) => {
		// Arrange
		mockBd(t, ROL_ADMIN);
		const form = new FormData();
		form.append("reemplazar", "true");
		form.append("archivo", new Blob(["Nombre\nTubo 1\n"]), "lista.csv");

		// Act
		const res = await fetch(`${client.baseUrl}/api/conteo-inventario/importar-excel`, {
			method: "POST",
			headers: headersConRol(ROL_ADMIN),
			body: form,
		});

		// Assert
		assert.equal(res.status, 403);
	});
});
