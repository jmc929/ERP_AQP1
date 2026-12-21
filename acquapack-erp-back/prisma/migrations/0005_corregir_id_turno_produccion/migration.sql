-- Corrige id_turno histórico en produccion según hora Colombia (America/Bogota) con 15 minutos de gabela:
--   - Diurno:   06:15 a 18:14 -> id_turno = Diurno
--   - Nocturno: 18:15 a 06:14 -> id_turno = Nocturno

WITH turnos AS (
    SELECT
        MAX("id_turno") FILTER (WHERE LOWER("nombre") LIKE '%diurno%')   AS id_diurno,
        MAX("id_turno") FILTER (WHERE LOWER("nombre") LIKE '%nocturno%') AS id_nocturno
    FROM "public"."turno"
)
UPDATE "public"."produccion" p
SET "id_turno" = CASE
    WHEN (
        EXTRACT(HOUR FROM ((p."fecha_hora" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Bogota')) * 60 +
        EXTRACT(MINUTE FROM ((p."fecha_hora" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Bogota'))
    ) BETWEEN 375 AND 1094 THEN t.id_diurno
    ELSE t.id_nocturno
END
FROM turnos t
WHERE p."fecha_hora" IS NOT NULL
  AND t.id_diurno IS NOT NULL
  AND t.id_nocturno IS NOT NULL;
