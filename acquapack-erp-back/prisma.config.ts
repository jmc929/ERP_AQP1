import path from "path";
import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

// Cargar .env.local primero y luego .env (sin sobrescribir variables ya definidas por Docker/SO)
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config();

const dbUser = process.env.DB_USER || "postgres";
const dbPassword = process.env.DB_PASSWORD || "1478";
const dbHost = process.env.DB_HOST || "localhost";
const dbPort = process.env.DB_PORT || "5432";
const dbName = process.env.DB_NAME || "ERP_ACQ";

const databaseUrl =
  process.env.DATABASE_URL ||
  `postgresql://${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPassword)}@${dbHost}:${dbPort}/${dbName}?schema=public`;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: databaseUrl,
  },
});
