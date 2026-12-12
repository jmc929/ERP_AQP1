const { pool } = require("../../src/config/db");

/**
 * Crea un cliente simulado de pg.Pool con registro de queries y estado transaccional.
 * @param {(sql: string, params?: Array) => any} [queryHandler]
 */
function createMockClient(queryHandler) {
	const calls = [];
	const client = {
		calls,
		released: 0,
		async query(sql, params = []) {
			const normalizedSql = String(sql).trim();
			calls.push({ sql: normalizedSql, params });

			if (
				normalizedSql === "BEGIN" ||
				normalizedSql === "COMMIT" ||
				normalizedSql === "ROLLBACK"
			) {
				return { rows: [], rowCount: 0 };
			}

			if (typeof queryHandler === "function") {
				const result = await queryHandler(normalizedSql, params, calls);
				if (result !== undefined) {
					return result;
				}
			}

			return { rows: [], rowCount: 0 };
		},
		release() {
			client.released += 1;
		},
		hasTransactionCommand(cmd) {
			return calls.some((c) => c.sql === cmd);
		},
	};

	return client;
}

/**
 * Mockea pool.query de forma aislada por test usando el context `t` de node:test.
 * @param {import('node:test').TestContext} t
 * @param {(sql: string, params?: Array) => any} handler
 */
function mockPoolQuery(t, handler) {
	const calls = [];
	const fn = t.mock.method(pool, "query", async (sql, params = []) => {
		const normalizedSql = String(sql).trim();
		calls.push({ sql: normalizedSql, params });
		return handler(normalizedSql, params, calls);
	});
	return { calls, mock: fn };
}

/**
 * Mockea pool.connect para devolver un cliente simulado y rastrear transacciones.
 * @param {import('node:test').TestContext} t
 * @param {(sql: string, params?: Array) => any} queryHandler
 */
function mockPoolTransaction(t, queryHandler) {
	const client = createMockClient(queryHandler);
	const connectMock = t.mock.method(pool, "connect", async () => client);
	return { client, connectMock };
}

module.exports = {
	createMockClient,
	mockPoolQuery,
	mockPoolTransaction,
};
