const path = require("node:path");

const prismaConfigPath = require.resolve(path.resolve(__dirname, "../../src/config/prisma.js"));

const defaultPrismaStub = {
	tbl_paros: {
		create: async () => {
			throw new Error("prisma.tbl_paros.create no fue mockeado en este test");
		},
		findMany: async () => {
			throw new Error("prisma.tbl_paros.findMany no fue mockeado en este test");
		},
		count: async () => {
			throw new Error("prisma.tbl_paros.count no fue mockeado en este test");
		},
	},
};

/**
 * Instala un stub de Prisma en require.cache antes de importar módulos que
 * dependan de src/config/prisma.js (ej. produccion.service.js o app.js).
 * Permite ejecutar pruebas unitarias sin haber ejecutado `prisma generate`
 * ni tener PostgreSQL levantado.
 */
function installPrismaMock() {
	if (!require.cache[prismaConfigPath]) {
		require.cache[prismaConfigPath] = {
			id: prismaConfigPath,
			filename: prismaConfigPath,
			loaded: true,
			exports: { prisma: defaultPrismaStub },
		};
	}
	return require.cache[prismaConfigPath].exports.prisma;
}

module.exports = {
	installPrismaMock,
	prismaConfigPath,
};
