-- Agregar permiso dinámico para que los operarios puedan añadir productos faltantes a la lista de conteo
-- No modifica ni elimina productos ni movimientos existentes

ALTER TABLE "public"."tbl_conteo_config"
ADD COLUMN IF NOT EXISTS "permitir_agregar_operarios" BOOLEAN NOT NULL DEFAULT false;
