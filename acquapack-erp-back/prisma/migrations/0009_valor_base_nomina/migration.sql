-- Agregar columna valor_base a nomina para trabajadores con salario fijo/base (con o sin horas extras)
-- Migración aditiva: las nóminas existentes conservan valor_base = 0 sin alterar totales históricos

ALTER TABLE "public"."nomina"
ADD COLUMN IF NOT EXISTS "valor_base" DECIMAL(12, 2) NOT NULL DEFAULT 0;
