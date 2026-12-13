import path from "path";
import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

// Cargar .env.local primero y luego .env (sin sobrescribir variables ya definidas por Docker/SO)
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config();

const dbUser = process.env.DB_USER;
const dbPassword = process.env.DB_PASSWORD;
const dbHost = process.env.DB_HOST;
const dbPort = process.env.DB_PORT || "5432";
const dbName = process.env.DB_NAME;

// Placeholder sin credenciales reales únicamente para `prisma generate` durante build sin BD
const buildOnlyPlaceholderUrl =
  "postgresql://placeholder:placeholder@localhost:5432/placeholder?schema=public";

const hasDbEnv = Boolean(dbUser && dbPassword && dbHost && dbName);
const databaseUrl =
  process.env.DATABASE_URL ||
  (hasDbEnv
    ? `postgresql://${encodeURIComponent(dbUser!)}:${encodeURIComponent(dbPassword!)}@${dbHost}:${dbPort}/${dbName}?schema=public`
    : buildOnlyPlaceholderUrl);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});
