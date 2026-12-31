const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
	PERMISOS_CATALOGO,
	TODOS_LOS_CODIGOS_PERMISOS,
	normalizarCodigosPermisos,
	construirArbolPermisos,
} = require("../../../src/modules/niveles-acceso/permisos.catalogo");
const nivelesAccesoService = require("../../../src/modules/niveles-acceso/niveles-acceso.service");
const { mockPoolQuery, mockPoolTransaction } = require("../../helpers/db.mock");

describe("Catálogo jerárquico de Niveles de Acceso", () => {
	it("construirArbolPermisos organiza los 67 permisos en 10 módulos raíz con hasta 3 niveles", () => {
		// Arrange
		const catalogo = PERMISOS_CATALOGO;

		// Act
		const arbol = construirArbolPermisos(catalogo);

		// Assert
		assert.equal(catalogo.length, 67);
		assert.equal(arbol.length, 10);
		const gh = arbol.find((m) => m.codigo === "gestion_humana");
		assert.ok(gh);
		const subUsuarios = gh.children.find((s) => s.codigo === "gestion_humana.usuarios");
		assert.ok(subUsuarios);
		assert.equal(subUsuarios.children.length, 5);
		const subAusentismo = gh.children.find((s) => s.codigo === "gestion_humana.ausentismo");
		assert.ok(subAusentismo);
		assert.equal(subAusentismo.children.length, 3);
		assert.ok(
			gh.children.some((s) => s.codigo === "gestion_humana.niveles_acceso")
		);
	});

	it("normalizarCodigosPermisos activa ancestros automáticamente y limpia contenedores padres sin hojas activas", () => {
		// Arrange
		const entrada = [
			"gestion_humana.usuarios.ver", // hoja nivel 3 sin haber enviado nivel 2 ni nivel 1
			"gestion_humana.nomina", // contenedor nivel 2 sin ninguna hoja nivel 3 activa
			"codigo.inexistente",
		];

		// Act
		const normalizados = normalizarCodigosPermisos(entrada);

		// Assert
		assert.deepEqual(normalizados, [
			"gestion_humana",
			"gestion_humana.usuarios",
			"gestion_humana.usuarios.ver",
		]);
	});
});

describe("NivelesAccesoService - resolución y administración por rol", () => {
	it("obtenerPermisosEfectivosUsuario otorga todos los permisos a Super Administrador según los roles en BD", async (t) => {
		// Arrange
		const { calls } = mockPoolQuery(t, async () => ({
			rows: [
				{
					__permisos_query: true,
					roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }],
					codigos: [],
				},
			],
		}));
		const superAdminUser = {
			id_usuarios: 1,
			roles: [{ id_rol: 1, nombre_rol: "Super Administrador" }],
		};

		// Act
		const resultado = await nivelesAccesoService.obtenerPermisosEfectivosUsuario(superAdminUser);

		// Assert
		assert.equal(resultado.es_super_admin, true);
		assert.equal(resultado.permisos.length, TODOS_LOS_CODIGOS_PERMISOS.length);
		assert.equal(calls.length, 1);
	});

	it("obtenerPermisosEfectivosUsuario respeta 0 permisos cuando todos los interruptores del rol están apagados en BD", async (t) => {
		// Arrange
		mockPoolQuery(t, async () => ({
			rows: [
				{
					__permisos_query: true,
					roles: [{ id_rol: 5, nombre_rol: "Auxiliar Temporal" }],
					codigos: [],
				},
			],
		}));

		// Act
		const resultado = await nivelesAccesoService.obtenerPermisosEfectivosUsuario({
			id_usuarios: 25,
			roles: [{ id_rol: 5, nombre_rol: "Auxiliar Temporal" }],
		});

		// Assert
		assert.equal(resultado.es_super_admin, false);
		assert.deepEqual(resultado.permisos, []);
	});

	it("obtenerRolesDetallados agrupa permisos y usuarios asignados a cada rol con sus otros roles", async (t) => {
		// Arrange
		mockPoolQuery(t, async (sql) => {
			if (sql.includes("INSERT INTO public.tbl_permisos")) {
				return { rows: [] };
			}
			if (sql.includes("FROM public.rol")) {
				return {
					rows: [
						{ id_rol: 2, nombre: "Contabilidad" },
						{ id_rol: 1, nombre: "Super Administrador" },
					],
				};
			}
			if (sql.includes("FROM public.tbl_rol_permisos")) {
				return {
					rows: [
						{ id_rol: 2, codigo: "inicio" },
						{ id_rol: 2, codigo: "cajas.ver" },
					],
				};
			}
			if (sql.includes("FROM public.usuarios u")) {
				return {
					rows: [
						{
							id_usuarios: 10,
							documento: "1010",
							nombre: "Marta",
							apellido: "López",
							correo_electronico: "marta@acquapack.com",
							id_estado: 1,
							estado_nombre: "Activo",
							fecha_egreso: null,
							roles: [
								{ id_rol: 2, nombre_rol: "Contabilidad" },
								{ id_rol: 4, nombre_rol: "Compras" },
							],
						},
					],
				};
			}
			return { rows: [] };
		});

		// Act
		const data = await nivelesAccesoService.obtenerRolesDetallados();

		// Assert
		assert.equal(data.roles.length, 2);
		assert.equal(data.roles[0].nombre, "Super Administrador");
		assert.equal(data.roles[0].es_super_admin, true);
		assert.equal(data.roles[0].total_permisos, TODOS_LOS_CODIGOS_PERMISOS.length);

		const rolContabilidad = data.roles[1];
		assert.equal(rolContabilidad.nombre, "Contabilidad");
		assert.deepEqual(rolContabilidad.permisos, ["inicio", "cajas", "cajas.ver"]);
		assert.equal(rolContabilidad.total_usuarios, 1);
		assert.equal(rolContabilidad.usuarios[0].nombre, "Marta");
		assert.deepEqual(rolContabilidad.usuarios[0].otros_roles, [
			{ id_rol: 4, nombre_rol: "Compras" },
		]);
	});

	it("actualizarPermisosRol bloquea desactivar permisos de Super Administrador y guarda en transacción para otros roles", async (t) => {
		// Arrange
		mockPoolQuery(t, async (sql, params) => {
			if (sql.includes("INSERT INTO public.tbl_permisos")) return { rows: [] };
			if (sql.includes("SELECT id_rol, nombre FROM public.rol")) {
				if (params[0] === 1) return { rows: [{ id_rol: 1, nombre: "Super Administrador" }] };
				if (params[0] === 3) return { rows: [{ id_rol: 3, nombre: "Supervisor Planta" }] };
			}
			return { rows: [] };
		});

		const tx = mockPoolTransaction(t, async () => ({ rows: [] }));

		// Act & Assert 1: Super Admin bloqueado
		await assert.rejects(
			() => nivelesAccesoService.actualizarPermisosRol(1, ["inicio"]),
			/Super Administrador tiene acceso total permanente/
		);

		// Act 2: Rol normal
		const actualizado = await nivelesAccesoService.actualizarPermisosRol(3, [
			"produccion.ver",
			"produccion.informes",
		]);

		// Assert 2
		assert.equal(tx.client.hasTransactionCommand("BEGIN"), true);
		assert.equal(tx.client.hasTransactionCommand("COMMIT"), true);
		assert.equal(tx.client.released, 1);
		assert.deepEqual(actualizado.permisos, [
			"produccion",
			"produccion.ver",
			"produccion.informes",
		]);
	});

	it("asignarUsuarioARol y quitarUsuarioDeRol protegen contra auto-remoción y escalamiento a Super Administrador", async (t) => {
		// Arrange
		mockPoolQuery(t, async (sql, params) => {
			if (sql.includes("SELECT id_rol, nombre FROM public.rol")) {
				if (params[0] === 1) return { rows: [{ id_rol: 1, nombre: "Super Administrador" }] };
				return { rows: [{ id_rol: 3, nombre: "Supervisor" }] };
			}
			if (sql.includes("FROM public.usuarios WHERE id_usuarios")) {
				return {
					rows: [{ id_usuarios: params[0], nombre: "Pedro", apellido: "Pérez", documento: "900" }],
				};
			}
			if (sql.includes("SELECT id_usuarios_x_rol FROM public.usuarios_x_rol")) {
				return { rows: [] };
			}
			if (sql.includes("INSERT INTO public.usuarios_x_rol")) {
				return { rows: [{ id_usuarios_x_rol: 99 }] };
			}
			return { rows: [] };
		});

		// Act & Assert 1: No-SuperAdmin no puede asignar a nadie al rol Super Administrador
		await assert.rejects(
			() => nivelesAccesoService.asignarUsuarioARol(1, 20, false),
			/Solo un Super Administrador puede asignar/
		);

		// Act & Assert 2: SuperAdmin no puede quitarse a sí mismo el rol Super Administrador
		await assert.rejects(
			() => nivelesAccesoService.quitarUsuarioDeRol(1, 7, 7, true),
			/No puedes quitarte a ti mismo/
		);

		// Act 3: Asignación válida a rol normal
		const asignacion = await nivelesAccesoService.asignarUsuarioARol(3, 20, false);
		assert.equal(asignacion.ya_asignado, false);
		assert.equal(asignacion.rol.nombre, "Supervisor");
	});
});
