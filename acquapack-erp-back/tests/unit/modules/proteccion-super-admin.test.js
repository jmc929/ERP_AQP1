const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const nivelesAccesoService = require("../../../src/modules/niveles-acceso/niveles-acceso.service");
const usuariosService = require("../../../src/modules/usuarios/usuarios.service");
const configuracionUsuariosService = require("../../../src/modules/configuracion-usuarios/configuracion-usuarios.service");
const { createMockClient, mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");

const NOMBRES = { 1: "Super Administrador", 3: "Supervisor" };

/** Simula roles por id y los roles que ya tiene el usuario modificado. */
function dbConRoles(rolesActuales = []) {
	return createMockClient(async (sql, params) => {
		if (sql.includes("ANY($1::int[])")) {
			return { rows: params[0].map((id) => ({ nombre: NOMBRES[id] })) };
		}
		return { rows: rolesActuales.map((id) => ({ nombre: NOMBRES[id] })) };
	});
}

describe("Protección de Super Administrador - usuarios", () => {
	it("rechaza que un no Super Administrador otorgue ese rol al crear o editar", async () => {
		for (const idUsuario of [null, 20]) {
			await assert.rejects(
				() => nivelesAccesoService.validarCambioUsuario(dbConRoles([3]), { idUsuario, roles: [3, 1] }),
				{ statusCode: 403 }
			);
		}
	});

	it("rechaza que un no Super Administrador modifique a uno existente, aun sin cambiar roles", async () => {
		await assert.rejects(
			() => nivelesAccesoService.validarCambioUsuario(dbConRoles([1]), { idUsuario: 7 }),
			{ statusCode: 403 }
		);
	});

	it("permite cambios normales y que un Super Administrador otorgue el rol", async () => {
		await nivelesAccesoService.validarCambioUsuario(dbConRoles([3]), { idUsuario: 20, roles: [3] });
		await nivelesAccesoService.validarCambioUsuario(dbConRoles([3]), {
			idUsuario: 20,
			roles: [1],
			ejecutorEsSuperAdmin: true,
			idEjecutor: 1,
		});
	});

	it("impide que un Super Administrador se quite su propio rol y le permite conservarlo", async () => {
		const base = { idUsuario: 1, ejecutorEsSuperAdmin: true, idEjecutor: 1 };
		for (const roles of [[], [3]]) {
			await assert.rejects(
				() => nivelesAccesoService.validarCambioUsuario(dbConRoles([1]), { ...base, roles }),
				{ statusCode: 400 }
			);
		}
		await nivelesAccesoService.validarCambioUsuario(dbConRoles([1]), { ...base, roles: [1, 3] });
	});

	it("actualizarUsuario revierte sin cambiar la contraseña de un Super Administrador", async (t) => {
		// Arrange
		const { client } = mockPoolTransaction(t, async (sql) => {
			if (sql.includes("SELECT id_usuarios FROM usuarios")) return { rows: [{ id_usuarios: 1 }] };
			if (sql.includes("FROM public.usuarios_x_rol")) return { rows: [{ nombre: NOMBRES[1] }] };
			return { rows: [] };
		});

		// Act & Assert
		await assert.rejects(() => usuariosService.actualizarUsuario(1, { password: "nueva" }), {
			statusCode: 403,
		});
		assert.equal(client.hasTransactionCommand("ROLLBACK"), true);
		assert.equal(client.calls.some((c) => c.sql.startsWith("UPDATE")), false);
	});

	it("actualizarEstadoUsuario no permite inactivar a un Super Administrador sin serlo", async (t) => {
		const { calls } = mockPoolQuery(t, async () => ({ rows: [{ nombre: NOMBRES[1] }] }));
		await assert.rejects(() => usuariosService.actualizarEstadoUsuario(1, 2), { statusCode: 403 });
		assert.equal(calls.some((c) => c.sql.startsWith("UPDATE")), false);
	});
});

describe("Protección de Super Administrador - catálogo de roles", () => {
	function mockRol(t, nombre) {
		return mockPoolQuery(t, async (sql) => {
			if (sql.includes("WHERE id_rol = $1") && sql.startsWith("SELECT")) {
				return { rows: [{ id_rol: 9, nombre }] };
			}
			if (sql.startsWith("UPDATE")) return { rows: [{ id_rol: 9, nombre: "ok" }] };
			return { rows: [] };
		});
	}

	it("rechaza crear o renombrar un rol a Super Administrador sin serlo", async (t) => {
		mockRol(t, "Supervisor");
		await assert.rejects(() => configuracionUsuariosService.crearRol({ nombre: " SUPER administrador 2" }), {
			statusCode: 403,
		});
		await assert.rejects(
			() => configuracionUsuariosService.actualizarRol(9, { nombre: "Super Administrador" }),
			{ statusCode: 403 }
		);
	});

	it("nadie puede renombrar ni eliminar el rol Super Administrador", async (t) => {
		mockRol(t, "Super Administrador");
		await assert.rejects(
			() =>
				configuracionUsuariosService.actualizarRol(9, { nombre: "Jefe" }, { ejecutorEsSuperAdmin: true }),
			{ statusCode: 400 }
		);
		await assert.rejects(() => configuracionUsuariosService.eliminarRol(9), { statusCode: 400 });
	});

	it("permite renombrar un rol normal", async (t) => {
		mockRol(t, "Supervisor");
		const rol = await configuracionUsuariosService.actualizarRol(9, { nombre: "Coordinador" });
		assert.equal(rol.id_rol, 9);
	});
});
