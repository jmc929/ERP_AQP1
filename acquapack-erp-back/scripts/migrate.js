const { execFileSync } = require("child_process");
const path = require("path");
const { Client } = require("pg");
const { env } = require("../src/config/env");

const BASELINE_MIGRATION = "0001_baseline_cloud_backup";
const MAX_RETRIES = 30;
const RETRY_DELAY_MS = 2000;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function runPrisma(args) {
  const isWin = process.platform === "win32";
  const prismaBin = path.resolve(
    __dirname,
    "..",
    "node_modules",
    ".bin",
    isWin ? "prisma.cmd" : "prisma"
  );

  execFileSync(prismaBin, args, {
    cwd: path.resolve(__dirname, ".."),
    stdio: "inherit",
    env: process.env,
    shell: isWin,
  });
}

async function waitForDatabase() {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    const client = new Client({
      host: env.DB_HOST,
      port: env.DB_PORT,
      database: env.DB_NAME,
      user: env.DB_USER,
      password: env.DB_PASSWORD,
      connectionTimeoutMillis: 3000,
    });

    try {
      await client.connect();
      return client;
    } catch (err) {
      try {
        await client.end();
      } catch (_) {}

      if (attempt === MAX_RETRIES) {
        throw new Error(
          `No se pudo conectar a PostgreSQL (${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}) tras ${MAX_RETRIES} intentos: ${err.message}`
        );
      }
      console.log(
        `[migrate] Esperando a PostgreSQL (${env.DB_HOST}:${env.DB_PORT})... intento ${attempt}/${MAX_RETRIES}`
      );
      await sleep(RETRY_DELAY_MS);
    }
  }
}

async function main() {
  const client = await waitForDatabase();

  let needsBaseline = false;
  try {
    const { rows } = await client.query(`
      SELECT
        to_regclass('public._prisma_migrations') AS migrations_table,
        to_regclass('public.usuarios') AS usuarios_table
    `);

    const hasMigrationsTable = Boolean(rows[0]?.migrations_table);
    const hasExistingSchema = Boolean(rows[0]?.usuarios_table);

    needsBaseline = !hasMigrationsTable && hasExistingSchema;
  } finally {
    await client.end();
  }

  if (needsBaseline) {
    console.log(
      `[migrate] Base de datos existente sin tabla _prisma_migrations detectada. Marcando baseline '${BASELINE_MIGRATION}' como aplicada...`
    );
    runPrisma(["migrate", "resolve", "--applied", BASELINE_MIGRATION]);
  }

  console.log("[migrate] Aplicando migraciones pendientes con Prisma...");
  runPrisma(["migrate", "deploy"]);
  console.log("[migrate] Base de datos sincronizada con prisma/schema.prisma.");
}

main().catch((err) => {
  console.error("[migrate] Error al sincronizar la base de datos:", err.message || err);
  process.exit(1);
});
