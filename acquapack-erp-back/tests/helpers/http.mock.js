const http = require("node:http");

/**
 * Crea un objeto req simulado para pruebas unitarias de controladores y middlewares.
 */
function createMockReq(overrides = {}) {
	return {
		body: {},
		params: {},
		query: {},
		headers: {},
		...overrides,
	};
}

/**
 * Crea un objeto res simulado con seguimiento de statusCode y payload JSON.
 */
function createMockRes() {
	const res = {
		statusCode: 200,
		body: undefined,
		headers: {},
		headersSent: false,
		setHeader(name, value) {
			this.headers[String(name).toLowerCase()] = value;
			return this;
		},
		getHeader(name) {
			return this.headers[String(name).toLowerCase()];
		},
		status(code) {
			this.statusCode = code;
			return this;
		},
		json(payload) {
			this.body = payload;
			this.headersSent = true;
			return this;
		},
		send(payload) {
			this.body = payload;
			this.headersSent = true;
			return this;
		},
	};
	return res;
}

/**
 * Levanta la app de Express en un puerto efímero local (puerto 0) para
 * pruebas de contrato HTTP sin dependencias externas.
 */
async function createHttpTestClient(app) {
	const server = http.createServer(app);

	await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
	const { port } = server.address();
	const baseUrl = `http://127.0.0.1:${port}`;

	async function request(method, routePath, { body, headers = {} } = {}) {
		const fetchOptions = {
			method,
			headers: { ...headers },
		};

		if (body !== undefined) {
			fetchOptions.headers["Content-Type"] = "application/json";
			fetchOptions.body = JSON.stringify(body);
		}

		const response = await fetch(`${baseUrl}${routePath}`, fetchOptions);
		const text = await response.text();
		let json = null;
		try {
			json = JSON.parse(text);
		} catch {
			json = null;
		}

		return {
			status: response.status,
			headers: response.headers,
			text,
			body: json,
		};
	}

	async function close() {
		await new Promise((resolve, reject) => {
			server.close((err) => (err ? reject(err) : resolve()));
		});
	}

	return { baseUrl, request, close };
}

module.exports = {
	createMockReq,
	createMockRes,
	createHttpTestClient,
};
