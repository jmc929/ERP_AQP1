const crypto = require("node:crypto");
const { promisify } = require("node:util");

const scryptAsync = promisify(crypto.scrypt);

const HASH_PREFIX = "scrypt";
const DEFAULT_COST = 16384; // N (2^14)
const DEFAULT_BLOCK_SIZE = 8; // r
const DEFAULT_PARALLELIZATION = 1; // p
const SALT_BYTES = 16;
const KEY_LENGTH = 32; // 256 bits -> 64 hex chars; total string ~114 chars (< varchar(200))

/**
 * Determina si una contraseña almacenada ya utiliza el formato hash scrypt.
 * @param {unknown} stored
 * @returns {boolean}
 */
function isPasswordHashed(stored) {
	return typeof stored === "string" && stored.startsWith(`${HASH_PREFIX}$`);
}

/**
 * Genera un hash seguro usando scrypt con salt aleatorio.
 * Formato: scrypt$<N>$<r>$<p>$<saltHex>$<hashHex>
 * @param {string} plainPassword
 * @returns {Promise<string>}
 */
async function hashPassword(plainPassword) {
	if (typeof plainPassword !== "string" || plainPassword.length === 0) {
		throw new Error("La contraseña debe ser un texto no vacío");
	}

	const salt = crypto.randomBytes(SALT_BYTES);
	const derivedKey = await scryptAsync(plainPassword, salt, KEY_LENGTH, {
		N: DEFAULT_COST,
		r: DEFAULT_BLOCK_SIZE,
		p: DEFAULT_PARALLELIZATION,
	});

	return [
		HASH_PREFIX,
		DEFAULT_COST,
		DEFAULT_BLOCK_SIZE,
		DEFAULT_PARALLELIZATION,
		salt.toString("hex"),
		Buffer.from(derivedKey).toString("hex"),
	].join("$");
}

/**
 * Compara dos cadenas en tiempo constante (sin filtrar longitud).
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function constantTimeStringEqual(a, b) {
	const digestA = crypto.createHash("sha256").update(String(a), "utf8").digest();
	const digestB = crypto.createHash("sha256").update(String(b), "utf8").digest();
	return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Verifica una contraseña en texto plano contra el valor almacenado en BD.
 * Soporta hashes scrypt y contraseñas heredadas en texto plano (marcando needsRehash=true
 * para migración transparente al iniciar sesión).
 *
 * @param {string} plainPassword
 * @param {string} storedPassword
 * @returns {Promise<{ valid: boolean, needsRehash: boolean }>}
 */
async function verifyPassword(plainPassword, storedPassword) {
	if (typeof plainPassword !== "string" || typeof storedPassword !== "string" || !storedPassword) {
		return { valid: false, needsRehash: false };
	}

	if (!isPasswordHashed(storedPassword)) {
		const valid = constantTimeStringEqual(plainPassword, storedPassword);
		return { valid, needsRehash: valid };
	}

	const parts = storedPassword.split("$");
	if (parts.length !== 6) {
		return { valid: false, needsRehash: false };
	}

	const [, nStr, rStr, pStr, saltHex, hashHex] = parts;
	const N = Number(nStr);
	const r = Number(rStr);
	const p = Number(pStr);

	if (!Number.isInteger(N) || !Number.isInteger(r) || !Number.isInteger(p) || N <= 0 || r <= 0 || p <= 0) {
		return { valid: false, needsRehash: false };
	}

	const salt = Buffer.from(saltHex, "hex");
	const expectedHash = Buffer.from(hashHex, "hex");
	if (salt.length === 0 || expectedHash.length === 0) {
		return { valid: false, needsRehash: false };
	}

	const derivedKey = Buffer.from(
		await scryptAsync(plainPassword, salt, expectedHash.length, { N, r, p })
	);

	if (derivedKey.length !== expectedHash.length) {
		return { valid: false, needsRehash: false };
	}

	const valid = crypto.timingSafeEqual(derivedKey, expectedHash);
	const needsRehash =
		valid &&
		(N !== DEFAULT_COST || r !== DEFAULT_BLOCK_SIZE || p !== DEFAULT_PARALLELIZATION || expectedHash.length !== KEY_LENGTH);

	return { valid, needsRehash };
}

module.exports = {
	isPasswordHashed,
	hashPassword,
	verifyPassword,
};
