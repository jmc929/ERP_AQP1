-- Sincroniza el esquema de la base de datos con prisma/schema.prisma
-- (tablas y columnas agregadas despues de cloud_backup.sql).
-- Diseñada de forma idempotente para ejecutarse sin errores tanto en bases de datos
-- restauradas desde cloud_backup.sql como en bases de datos existentes donde parte
-- de estos objetos ya hayan sido creados manualmente o por init-db/.

-- 1. Tabla detalle_tuberia
CREATE TABLE IF NOT EXISTS "detalle_tuberia" (
    "id_detalle_tuberia" SERIAL NOT NULL,
    "diametro_manguera" TEXT,
    "pn_manguera" TEXT,
    "calibre_manguera" TEXT,
    "presion_manguera" TEXT,
    "id_producto_tuberia" INTEGER,

    CONSTRAINT "detalle_tuberia_pkey" PRIMARY KEY ("id_detalle_tuberia")
);

-- Alinea tipos con schema.prisma en caso de haberse creado como VARCHAR(255) por init-db/02-detalle-tuberia.sql
ALTER TABLE "detalle_tuberia"
    ALTER COLUMN "diametro_manguera" TYPE TEXT,
    ALTER COLUMN "pn_manguera" TYPE TEXT,
    ALTER COLUMN "calibre_manguera" TYPE TEXT,
    ALTER COLUMN "presion_manguera" TYPE TEXT;

CREATE INDEX IF NOT EXISTS "fki_m" ON "detalle_tuberia"("id_producto_tuberia");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'tuberia'
          AND conrelid = 'detalle_tuberia'::regclass
    ) THEN
        ALTER TABLE "detalle_tuberia"
            ADD CONSTRAINT "tuberia"
            FOREIGN KEY ("id_producto_tuberia")
            REFERENCES "producto"("id_producto")
            ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
END $$;

-- 2. Tabla tbl_paises
CREATE TABLE IF NOT EXISTS "tbl_paises" (
    "id_pais" SERIAL NOT NULL,
    "nombre_pais" VARCHAR(150),

    CONSTRAINT "tbl_paises_pkey" PRIMARY KEY ("id_pais")
);

-- 3. Tabla tbl_representantes_legales
CREATE TABLE IF NOT EXISTS "tbl_representantes_legales" (
    "id_representante_legal" SERIAL NOT NULL,
    "nombre_completo_representante" VARCHAR(300),
    "id_tipo_documento" INTEGER,
    "numero_documento" VARCHAR(70),
    "id_pais" INTEGER,
    "persona_politicamente_pep" BOOLEAN,

    CONSTRAINT "tbl_representantes_legales_pkey" PRIMARY KEY ("id_representante_legal")
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_representante_tipo_documento'
          AND conrelid = 'tbl_representantes_legales'::regclass
    ) THEN
        ALTER TABLE "tbl_representantes_legales"
            ADD CONSTRAINT "fk_representante_tipo_documento"
            FOREIGN KEY ("id_tipo_documento")
            REFERENCES "tipo_identificacion"("id_tipo_identificacion")
            ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_representante_pais'
          AND conrelid = 'tbl_representantes_legales'::regclass
    ) THEN
        ALTER TABLE "tbl_representantes_legales"
            ADD CONSTRAINT "fk_representante_pais"
            FOREIGN KEY ("id_pais")
            REFERENCES "tbl_paises"("id_pais")
            ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
END $$;

-- 4. Columnas nuevas y FK en clientes
ALTER TABLE "clientes"
    ADD COLUMN IF NOT EXISTS "telefono_contacto" VARCHAR(70),
    ADD COLUMN IF NOT EXISTS "correo_electronico_contacto" VARCHAR(300),
    ADD COLUMN IF NOT EXISTS "id_representante_legal" INTEGER,
    ADD COLUMN IF NOT EXISTS "fecha_diligenciamiento" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_clientes_representante_legal'
          AND conrelid = 'clientes'::regclass
    ) THEN
        ALTER TABLE "clientes"
            ADD CONSTRAINT "fk_clientes_representante_legal"
            FOREIGN KEY ("id_representante_legal")
            REFERENCES "tbl_representantes_legales"("id_representante_legal")
            ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
END $$;

-- 5. Tabla tbl_paros
CREATE TABLE IF NOT EXISTS "tbl_paros" (
    "id_paro" SERIAL NOT NULL,
    "id_maquina" INTEGER NOT NULL,
    "motivo" TEXT,
    "fecha_paro" DATE NOT NULL,
    "hora_paro" TIME(6) NOT NULL,
    "hora_fin_paro" TIME(6),

    CONSTRAINT "tbl_paros_pkey" PRIMARY KEY ("id_paro")
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_paro_maquina'
          AND conrelid = 'tbl_paros'::regclass
    ) THEN
        ALTER TABLE "tbl_paros"
            ADD CONSTRAINT "fk_paro_maquina"
            FOREIGN KEY ("id_maquina")
            REFERENCES "maquinas"("id_maquina")
            ON DELETE NO ACTION ON UPDATE NO ACTION;
    END IF;
END $$;
