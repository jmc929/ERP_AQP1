-- Módulo provisional de Conteo de Inventario de Fin de Año (aislado del inventario principal del ERP)

CREATE TABLE IF NOT EXISTS "public"."tbl_conteo_config" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "permitir_correccion_operarios" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tbl_conteo_config_pkey" PRIMARY KEY ("id")
);

INSERT INTO "public"."tbl_conteo_config" ("id", "permitir_correccion_operarios")
VALUES (1, false)
ON CONFLICT ("id") DO NOTHING;

CREATE TABLE IF NOT EXISTS "public"."tbl_conteo_productos" (
    "id_conteo_producto" SERIAL NOT NULL,
    "nombre" VARCHAR(300) NOT NULL,
    "fecha_carga" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tbl_conteo_productos_pkey" PRIMARY KEY ("id_conteo_producto")
);

CREATE INDEX IF NOT EXISTS "idx_conteo_productos_nombre"
    ON "public"."tbl_conteo_productos"("nombre");

CREATE TABLE IF NOT EXISTS "public"."tbl_conteo_movimientos" (
    "id_conteo_movimiento" SERIAL NOT NULL,
    "id_conteo_producto" INTEGER NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "tipo" VARCHAR(20) NOT NULL,
    "cantidad" DECIMAL(12, 2) NOT NULL,
    "observacion" TEXT,
    "fecha_hora" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tbl_conteo_movimientos_pkey" PRIMARY KEY ("id_conteo_movimiento"),
    CONSTRAINT "chk_conteo_mov_tipo" CHECK ("tipo" IN ('CONTEO', 'CORRECCION')),
    CONSTRAINT "fk_conteo_mov_producto" FOREIGN KEY ("id_conteo_producto")
        REFERENCES "public"."tbl_conteo_productos"("id_conteo_producto")
        ON DELETE CASCADE ON UPDATE NO ACTION,
    CONSTRAINT "fk_conteo_mov_usuario" FOREIGN KEY ("id_usuario")
        REFERENCES "public"."usuarios"("id_usuarios")
        ON DELETE NO ACTION ON UPDATE NO ACTION
);

CREATE INDEX IF NOT EXISTS "idx_conteo_mov_producto"
    ON "public"."tbl_conteo_movimientos"("id_conteo_producto");

CREATE INDEX IF NOT EXISTS "idx_conteo_mov_usuario"
    ON "public"."tbl_conteo_movimientos"("id_usuario");

CREATE INDEX IF NOT EXISTS "idx_conteo_mov_fecha"
    ON "public"."tbl_conteo_movimientos"("fecha_hora");
