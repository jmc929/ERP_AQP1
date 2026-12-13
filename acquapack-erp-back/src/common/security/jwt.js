const crypto = require("node:crypto");

const DEFAULT_EXPIRES_IN_SECONDS = 8 * 60 * 60; // 8 horas

function base64UrlEncode(input) {
	const buffer = Buffer.isBuffer(input) ? input : Buffer.from(String(input), "utf8");
	return buffer
		.toString("base64")
		.replace(/=/g, "")
		.replace(/\+/g, "-")
		.replace(/\//g, "_");
}

function base64UrlDecode(str) {
	if (typeof str !== "string" || str.length === 0 || !/^[A-Za-z0-9_-]+$/.test(str)) {
		throw new Error("Token inválido");
	}
	const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
	return Buffer.from(padded, "base64");
}

/**
 * Convierte una duración (ej. "8h", "30m", "7d", "3600" o número) a segundos.
 * @param {string|number|undefined} value
 * @returns {number}
 */
function parseDurationToSeconds(value) {
	if (value === undefined || value === null || value === "") {
		return DEFAULT_EXPIRES_IN_SECONDS;
	}
	if (typeof value === "number" && Number.isFinite(value) && value > 0) {
		return Math.floor(value);
	}
	const str = String(value).trim().toLowerCase();
	if (/^\d+$/.test(str)) {
		const num = Number(str);
		if (num > 0) return num;
	}
	const match = str.match(/^(\d+)(s|m|h|d)$/);
	if (!match) {
		return DEFAULT_EXPIRES_IN_SECONDS;
	}
	const amount = Number(match[1]);
	const unit = match[2];
	const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
	return amount > 0 ? amount * multipliers[unit] : DEFAULT_EXPIRES_IN_SECONDS;
}

/**
 * Firma un JWT estándar RFC 7519 con algoritmo HS256 usando node:crypto.
 * @param {Object} payload
 * @param {{ secret: string, expiresIn?: string|number, nowSeconds?: number }} options
 * @returns {string}
 */
function signToken(payload, { secret, expiresIn, nowSeconds } = {}) {
	if (typeof secret !== "string" || secret.length < 16) {
		throw new Error("JWT_SECRET inválido o no configurado");
	}

	const iat = nowSeconds !== undefined ? Math.floor(nowSeconds) : Math.floor(Date.now() / 1000);
	const ttl = parseDurationToSeconds(expiresIn);
	const exp = iat + ttl;

	const headerPart = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
	const payloadPart = base64UrlEncode(JSON.stringify({ ...payload, iat, exp }));
	const signingInput = `${headerPart}.${payloadPart}`;

	const signature = crypto.createHmac("sha256", secret).update(signingInput).digest();
	const signaturePart = base64UrlEncode(signature);

	return `${signingInput}.${signaturePart}`;
}

/**
 * Verifica firma HS256 y expiración de un JWT.
 * @param {string} token
 * @param {string} secret
 * @param {{ nowSeconds?: number }} options
 * @returns {Object} payload decodificado
 */
function verifyToken(token, secret, { nowSeconds } = {}) {
	if (typeof token !== "string" || typeof secret !== "string" || secret.length < 16) {
		throw new Error("Token inválido");
	}

	const parts = token.split(".");
	if (parts.length !== 3) {
		throw new Error("Token inválido");
	}

	const [headerPart, payloadPart, signaturePart] = parts;

	let header;
	let payload;
	try {
		header = JSON.parse(base64UrlDecode(headerPart).toString("utf8"));
		payload = JSON.parse(base64UrlDecode(payloadPart).toString("utf8"));
	} catch {
		throw new Error("Token inválido");
	}

	if (!header || header.alg !== "HS256" || !payload || typeof payload !== "object") {
		throw new Error("Token inválido");
	}

	const signingInput = `${headerPart}.${payloadPart}`;
	const expectedSig = crypto.createHmac("sha256", secret).update(signingInput).digest();
	const providedSig = base64UrlDecode(signaturePart);

	if (providedSig.length !== expectedSig.length || !crypto.timingSafeEqual(providedSig, expectedSig)) {
		throw new Error("Token inválido");
	}

	const now = nowSeconds !== undefined ? Math.floor(nowSeconds) : Math.floor(Date.now() / 1000);
	if (typeof payload.exp !== "number" || now >= payload.exp) {
		throw new Error("Token expirado");
	}

	return payload;
}

module.exports = {
	signToken,
	verifyToken,
	parseDurationToSeconds,
};
