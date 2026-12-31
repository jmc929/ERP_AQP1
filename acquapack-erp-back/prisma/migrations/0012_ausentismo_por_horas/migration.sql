-- Soporte de ausentismos con hora exacta (permisos por horas, turno nocturno o días + horas)
-- Migración aditiva sobre public.tbl_ausentismos; todos los registros previos quedan con incluye_horas = false

ALTER TABLE "public"."tbl_ausentismos"
    ADD COLUMN IF NOT EXISTS "incluye_horas" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "public"."tbl_ausentismos"
    ADD COLUMN IF NOT EXISTS "hora_desde" TIME(0);

ALTER TABLE "public"."tbl_ausentismos"
    ADD COLUMN IF NOT EXISTS "hora_hasta" TIME(0);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'chk_ausentismo_horas'
          AND conrelid = 'public.tbl_ausentismos'::regclass
    ) THEN
        ALTER TABLE "public"."tbl_ausentismos"
            ADD CONSTRAINT "chk_ausentismo_horas"
            CHECK (
                (
                    "incluye_horas" = false
                    AND "hora_desde" IS NULL
                    AND "hora_hasta" IS NULL
                )
                OR (
                    "incluye_horas" = true
                    AND "hora_desde" IS NOT NULL
                    AND "hora_hasta" IS NOT NULL
                    AND ("fecha_hasta" + "hora_hasta") > ("fecha_desde" + "hora_desde")
                )
            );
    END IF;
END $$;
