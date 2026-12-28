-- Agregar columna opcional codigo a tbl_conteo_productos para importar, mostrar y buscar tanto por nombre como por código
-- Migración aditiva: no elimina ni modifica productos ni conteos existentes

ALTER TABLE "public"."tbl_conteo_productos"
ADD COLUMN IF NOT EXISTS "codigo" VARCHAR(100);

CREATE INDEX IF NOT EXISTS "idx_conteo_productos_codigo"
    ON "public"."tbl_conteo_productos"("codigo");
