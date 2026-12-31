const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Map([
	["application/pdf", ".pdf"],
	["image/jpeg", ".jpg"],
	["image/jpg", ".jpg"],
	["image/png", ".png"],
	["image/webp", ".webp"],
]);

const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png", ".webp"]);

function getDocumentosBaseDir() {
	if (process.env.DOCUMENTOS_DIR) {
		return path.resolve(process.env.DOCUMENTOS_DIR);
	}
	if (fs.existsSync("/app/documentos")) {
		return "/app/documentos";
	}
	return path.resolve(__dirname, "../../../../documentos");
}

function isAllowedFile(file) {
	if (!file) return false;
	const mime = String(file.mimetype || "").toLowerCase();
	const ext = path.extname(String(file.originalname || "")).toLowerCase();
	if (ALLOWED_MIME_TYPES.has(mime)) {
		return true;
	}
	if (mime === "application/octet-stream" && ALLOWED_EXTENSIONS.has(ext)) {
		return true;
	}
	return false;
}

function isAllowedPdfFile(file) {
	if (!file) return false;
	const mime = String(file.mimetype || "").toLowerCase();
	const ext = path.extname(String(file.originalname || "")).toLowerCase();
	return mime === "application/pdf" || (mime === "application/octet-stream" && ext === ".pdf");
}

function hasPdfSignature(buffer) {
	if (!Buffer.isBuffer(buffer) || buffer.length < 5) return false;
	return buffer.subarray(0, 5).toString("ascii") === "%PDF-";
}

function getSafeExtension(originalname, mimetype) {
	const mime = String(mimetype || "").toLowerCase();
	if (ALLOWED_MIME_TYPES.has(mime)) {
		return ALLOWED_MIME_TYPES.get(mime);
	}
	const ext = path.extname(String(originalname || "")).toLowerCase();
	if (ALLOWED_EXTENSIONS.has(ext)) {
		return ext === ".jpeg" ? ".jpg" : ext;
	}
	return ".pdf";
}

function resolverRutaArchivoSegura(rutaRelativa) {
	if (!rutaRelativa || typeof rutaRelativa !== "string") {
		throw new Error("Ruta de archivo inválida");
	}
	const baseDir = getDocumentosBaseDir();
	const resolved = path.resolve(baseDir, rutaRelativa);
	const relative = path.relative(baseDir, resolved);
	if (relative.startsWith("..") || path.isAbsolute(relative)) {
		throw new Error("Acceso a ruta de archivo no permitido");
	}
	return resolved;
}

async function guardarArchivoUsuario({ idUsuario, buffer, originalname, mimetype }) {
	const baseDir = getDocumentosBaseDir();
	const ext = getSafeExtension(originalname, mimetype);
	const filename = `${crypto.randomUUID()}${ext}`;
	const relPath = path.posix.join("usuarios", String(idUsuario), filename);
	const absPath = resolverRutaArchivoSegura(relPath);

	await fsp.mkdir(path.dirname(absPath), { recursive: true });
	await fsp.writeFile(absPath, buffer);

	return {
		ruta_archivo: relPath,
		nombre_original: String(originalname || filename).slice(0, 255),
		mime_type: String(mimetype || "application/octet-stream").slice(0, 120),
		tamano_bytes: buffer.length,
	};
}

async function guardarArchivoAusentismo({ idUsuario, buffer, originalname }) {
	const filename = `${crypto.randomUUID()}.pdf`;
	const relPath = path.posix.join("ausentismos", String(idUsuario), filename);
	const absPath = resolverRutaArchivoSegura(relPath);

	await fsp.mkdir(path.dirname(absPath), { recursive: true });
	await fsp.writeFile(absPath, buffer);

	return {
		ruta_archivo: relPath,
		nombre_original: String(originalname || filename).slice(0, 255),
		mime_type: "application/pdf",
		tamano_bytes: buffer.length,
	};
}

async function eliminarArchivoSiExiste(rutaRelativa) {
	if (!rutaRelativa) return;
	try {
		const absPath = resolverRutaArchivoSegura(rutaRelativa);
		await fsp.unlink(absPath);
	} catch (err) {
		if (err && err.code !== "ENOENT") {
			throw err;
		}
	}
}

module.exports = {
	MAX_FILE_SIZE_BYTES,
	ALLOWED_MIME_TYPES,
	getDocumentosBaseDir,
	isAllowedFile,
	isAllowedPdfFile,
	hasPdfSignature,
	getSafeExtension,
	resolverRutaArchivoSegura,
	guardarArchivoUsuario,
	guardarArchivoAusentismo,
	eliminarArchivoSiExiste,
};
