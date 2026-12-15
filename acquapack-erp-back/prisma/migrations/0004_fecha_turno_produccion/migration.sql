-- Agrega fecha operativa del turno (fecha_turno) a la tabla produccion.
-- Día operativo en hora Colombia (America/Bogota) con 15 minutos de gabela:
--   - Diurno:   06:15 a 18:14 del día D        -> fecha_turno = D
--   - Nocturno: 18:15 del día D a 06:14 de D+1 -> fecha_turno = D
-- Fórmula equivalente: DATE(hora_colombia - INTERVAL '6 hours 15 minutes')

ALTER TABLE "public"."produccion"
    ADD COLUMN IF NOT EXISTS "fecha_turno" DATE;

CREATE INDEX IF NOT EXISTS "idx_produccion_fecha_turno"
    ON "public"."produccion"("fecha_turno");

-- Backfill idempotente para registros históricos (asumiendo fecha_hora almacenada en UTC por Docker/pg)
UPDATE "public"."produccion"
SET "fecha_turno" = DATE(
    (("fecha_hora" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Bogota')
    - INTERVAL '6 hours 15 minutes'
)
WHERE "fecha_turno" IS NULL
  AND "fecha_hora" IS NOT NULL;
