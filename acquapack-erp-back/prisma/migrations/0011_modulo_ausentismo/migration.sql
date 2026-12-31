-- Módulo de Ausentismo (Gestión Humana)
-- 1. Crea tbl_motivos_ausentismo (catálogo configurable de motivos) y siembra los 4 motivos base
-- 2. Crea tbl_ausentismos (registros autogestionables por trabajador con rango de fechas y observaciones opcionales)
-- 3. Crea tbl_ausentismo_documentos (múltiples archivos PDF opcionales por registro de ausentismo)
-- 4. Actualiza tbl_permisos con las 3 pantallas de Ausentismo y siembra tbl_rol_permisos:
--    - Registrar Ausentismo: activo para TODOS los roles existentes
--    - Ver Ausentismos y Configuración de Ausentismos: activos SOLO para Super Administrador (asignables desde Niveles de Acceso)

CREATE TABLE IF NOT EXISTS "public"."tbl_motivos_ausentismo" (
    "id_motivo_ausentismo" SERIAL NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_motivos_ausentismo_pkey" PRIMARY KEY ("id_motivo_ausentismo"),
    CONSTRAINT "uq_motivo_ausentismo_nombre" UNIQUE ("nombre")
);

CREATE TABLE IF NOT EXISTS "public"."tbl_ausentismos" (
    "id_ausentismo" SERIAL NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "id_motivo_ausentismo" INTEGER NOT NULL,
    "fecha_desde" DATE NOT NULL,
    "fecha_hasta" DATE NOT NULL,
    "observaciones" TEXT,
    "fecha_registro" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_ausentismos_pkey" PRIMARY KEY ("id_ausentismo"),
    CONSTRAINT "chk_ausentismo_fechas" CHECK ("fecha_hasta" >= "fecha_desde")
);

CREATE INDEX IF NOT EXISTS "idx_ausentismos_usuario"
    ON "public"."tbl_ausentismos"("id_usuario");

CREATE INDEX IF NOT EXISTS "idx_ausentismos_motivo"
    ON "public"."tbl_ausentismos"("id_motivo_ausentismo");

CREATE INDEX IF NOT EXISTS "idx_ausentismos_fechas"
    ON "public"."tbl_ausentismos"("fecha_desde", "fecha_hasta");

CREATE INDEX IF NOT EXISTS "idx_ausentismos_fecha_registro"
    ON "public"."tbl_ausentismos"("fecha_registro" DESC);

CREATE TABLE IF NOT EXISTS "public"."tbl_ausentismo_documentos" (
    "id_documento_ausentismo" SERIAL NOT NULL,
    "id_ausentismo" INTEGER NOT NULL,
    "nombre_original" VARCHAR(255) NOT NULL,
    "ruta_archivo" TEXT NOT NULL,
    "mime_type" VARCHAR(120) NOT NULL DEFAULT 'application/pdf',
    "tamano_bytes" INTEGER NOT NULL DEFAULT 0,
    "fecha_subida" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_ausentismo_documentos_pkey" PRIMARY KEY ("id_documento_ausentismo")
);

CREATE INDEX IF NOT EXISTS "idx_ausentismo_doc_ausentismo"
    ON "public"."tbl_ausentismo_documentos"("id_ausentismo");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_ausentismo_usuario'
          AND conrelid = 'public.tbl_ausentismos'::regclass
    ) THEN
        ALTER TABLE "public"."tbl_ausentismos"
            ADD CONSTRAINT "fk_ausentismo_usuario"
            FOREIGN KEY ("id_usuario")
            REFERENCES "public"."usuarios"("id_usuarios")
            ON DELETE RESTRICT ON UPDATE NO ACTION;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_ausentismo_motivo'
          AND conrelid = 'public.tbl_ausentismos'::regclass
    ) THEN
        ALTER TABLE "public"."tbl_ausentismos"
            ADD CONSTRAINT "fk_ausentismo_motivo"
            FOREIGN KEY ("id_motivo_ausentismo")
            REFERENCES "public"."tbl_motivos_ausentismo"("id_motivo_ausentismo")
            ON DELETE RESTRICT ON UPDATE NO ACTION;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_ausentismo_doc_ausentismo'
          AND conrelid = 'public.tbl_ausentismo_documentos'::regclass
    ) THEN
        ALTER TABLE "public"."tbl_ausentismo_documentos"
            ADD CONSTRAINT "fk_ausentismo_doc_ausentismo"
            FOREIGN KEY ("id_ausentismo")
            REFERENCES "public"."tbl_ausentismos"("id_ausentismo")
            ON DELETE CASCADE ON UPDATE NO ACTION;
    END IF;
END $$;

-- Sembrar los 4 motivos iniciales
INSERT INTO "public"."tbl_motivos_ausentismo" ("nombre", "activo")
VALUES
    ('Accidente de trabajo', true),
    ('Enfermedad común', true),
    ('Permisos', true),
    ('Otros', true)
ON CONFLICT ("nombre") DO NOTHING;

-- Actualizar permiso contenedor y crear los 3 permisos hijos de Ausentismo
INSERT INTO "public"."tbl_permisos" ("codigo", "codigo_padre", "nivel", "nombre", "descripcion", "ruta", "orden", "activo")
VALUES
    ('gestion_humana.ausentismo', 'gestion_humana', 2, 'Ausentismo', 'Registro autogestionable de ausentismos, consulta histórica y configuración de motivos.', '/dashboard/gestion-humana/ausentismo', 140, true),
    ('gestion_humana.ausentismo.registrar', 'gestion_humana.ausentismo', 3, 'Registrar Ausentismo', 'Formulario autogestionable para reportar ausencias propias con fechas, motivo, observaciones y soportes PDF.', '/dashboard/ausentismo/registrar', 141, true),
    ('gestion_humana.ausentismo.ver', 'gestion_humana.ausentismo', 3, 'Ver Ausentismos', 'Consultar y filtrar registros de ausentismo del personal y descargar sus soportes PDF.', '/dashboard/ausentismo/ver', 142, true),
    ('gestion_humana.ausentismo.configuracion', 'gestion_humana.ausentismo', 3, 'Configuración de Ausentismos', 'Administrar el catálogo de motivos de ausentismo (agregar, editar y activar/desactivar).', '/dashboard/ausentismo/configuracion', 143, true)
ON CONFLICT ("codigo") DO UPDATE SET
    "codigo_padre" = EXCLUDED."codigo_padre",
    "nivel" = EXCLUDED."nivel",
    "nombre" = EXCLUDED."nombre",
    "descripcion" = EXCLUDED."descripcion",
    "ruta" = EXCLUDED."ruta",
    "orden" = EXCLUDED."orden",
    "activo" = EXCLUDED."activo";

-- A) Todos los roles existentes reciben acceso a Registrar Ausentismo (y sus nodos padre)
INSERT INTO "public"."tbl_rol_permisos" ("id_rol", "id_permiso")
SELECT r."id_rol", p."id_permiso"
FROM "public"."rol" r
JOIN "public"."tbl_permisos" p ON p."codigo" IN (
    'gestion_humana',
    'gestion_humana.ausentismo',
    'gestion_humana.ausentismo.registrar'
)
ON CONFLICT ("id_rol", "id_permiso") DO NOTHING;

-- B) Solo Super Administrador recibe Ver Ausentismos y Configuración de Ausentismos por defecto
INSERT INTO "public"."tbl_rol_permisos" ("id_rol", "id_permiso")
SELECT r."id_rol", p."id_permiso"
FROM "public"."rol" r
JOIN "public"."tbl_permisos" p ON p."codigo" IN (
    'gestion_humana.ausentismo.ver',
    'gestion_humana.ausentismo.configuracion'
)
WHERE (
    LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%super administrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%superadministrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) = 'super admin'
)
ON CONFLICT ("id_rol", "id_permiso") DO NOTHING;
