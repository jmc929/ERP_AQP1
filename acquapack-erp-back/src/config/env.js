const path = require("path");
const dotenv = require("dotenv");

const isTestEnv = process.env.NODE_ENV === "test";

// En pruebas unitarias evitamos cargar .env locales para garantizar aislamiento
if (!isTestEnv) {
	// Cargar primero .env.local para desarrollo local (no sobrescribe variables si ya existen en process.env)
	dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
	dotenv.config(); // Cargar .env por defecto
}

const NODE_ENV = process.env.NODE_ENV || "development";

function parseCorsOrigins(value) {
	if (!value) {
		if (NODE_ENV === "development" || NODE_ENV === "test") {
			return ["http://localhost:5173", "http://localhost:8080", "http://localhost:8081"];
		}
		// En producción nunca usar wildcard "*" junto con credentials: true
		return false;
	}
	const origins = value
		.split(",")
		.map((v) => v.trim())
		.filter((v) => v && v !== "*");
	return origins.length > 0 ? origins : false;
}

function requireEnv(name, testFallback) {
	const value = process.env[name];
	if (value && String(value).trim() !== "") {
		return value;
	}
	if (isTestEnv && testFallback !== undefined) {
		return testFallback;
	}
	throw new Error(`Variable de entorno crítica faltante: ${name}. Configúrala en .env o .env.local.`);
}

const jwtSecret = requireEnv("JWT_SECRET", "test-only-jwt-secret-not-for-production-32chars");
if (!isTestEnv && jwtSecret.length < 16) {
	throw new Error("La variable JWT_SECRET debe tener al menos 16 caracteres.");
}

const env = {
	NODE_ENV,
	PORT: Number(process.env.PORT || 4000),
	CORS_ORIGIN: parseCorsOrigins(process.env.CORS_ORIGIN),
	DB_HOST: requireEnv("DB_HOST", "localhost"),
	DB_PORT: Number(process.env.DB_PORT || 5432),
	DB_NAME: requireEnv("DB_NAME", "erp_test"),
	DB_USER: requireEnv("DB_USER", "postgres"),
	DB_PASSWORD: requireEnv("DB_PASSWORD", "test_password"),
	JWT_SECRET: jwtSecret,
	JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "8h",
};

module.exports = { env, parseCorsOrigins };

