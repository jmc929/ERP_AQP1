-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "arl" (
    "id_arl" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "arl_pkey" PRIMARY KEY ("id_arl")
);

-- CreateTable
CREATE TABLE "bodegas" (
    "id_bodega" SERIAL NOT NULL,
    "nombre" VARCHAR(200),
    "id_estado" INTEGER,

    CONSTRAINT "bodegas_pkey" PRIMARY KEY ("id_bodega")
);

-- CreateTable
CREATE TABLE "caja_compensacion" (
    "id_caja_compensacion" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "caja_compensacion_pkey" PRIMARY KEY ("id_caja_compensacion")
);

-- CreateTable
CREATE TABLE "cajas" (
    "id_caja" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "descripcion" TEXT,
    "saldo_actual" DECIMAL(15,2) NOT NULL DEFAULT 0.00,
    "id_estado" INTEGER NOT NULL,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cajas_pkey" PRIMARY KEY ("id_caja")
);

-- CreateTable
CREATE TABLE "ciudad" (
    "id_ciudad" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "ciudad_pkey" PRIMARY KEY ("id_ciudad")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id_cliente" SERIAL NOT NULL,
    "id_tipo_entidad" INTEGER,
    "id_tipo_identificacion" INTEGER,
    "identificacion" VARCHAR(70),
    "dv" INTEGER,
    "telefono" VARCHAR(70),
    "razon_social" VARCHAR(300),
    "nombre_comercial" VARCHAR(300),
    "id_ciudad" INTEGER,
    "direccion" VARCHAR(300),
    "nombre_contacto" VARCHAR(300),
    "apellido_contacto" VARCHAR(300),
    "correo_electronico" VARCHAR(300),
    "id_tipo_regimen_iva" INTEGER,
    "id_responsabilidad_fiscal" INTEGER,
    "id_estado" INTEGER DEFAULT 1,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id_cliente")
);

-- CreateTable
CREATE TABLE "detalle_deducciones" (
    "id_detalle_deducciones" SERIAL NOT NULL,
    "id_nomina" INTEGER NOT NULL,
    "id_tipo_deduccion" INTEGER NOT NULL,
    "valor_deduccion" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "observaciones" TEXT,

    CONSTRAINT "detalle_deducciones_pkey" PRIMARY KEY ("id_detalle_deducciones")
);

-- CreateTable
CREATE TABLE "detalle_dotacion" (
    "detalle_dotacion" SERIAL NOT NULL,
    "id_entregas_dotacion" INTEGER,
    "id_tipo_prendas" INTEGER,
    "cantidad" INTEGER,
    "talla_entregada" VARCHAR(50),

    CONSTRAINT "detalle_dotacion_pkey" PRIMARY KEY ("detalle_dotacion")
);

-- CreateTable
CREATE TABLE "detalle_factura" (
    "id_detalle_factura" SERIAL NOT NULL,
    "id_factura" INTEGER,
    "id_producto" INTEGER,
    "cantidad" DECIMAL(12,2),
    "precio_unitario" DECIMAL(12,2),
    "descuento" DECIMAL(12,2),
    "subtotal" DECIMAL(12,2),
    "id_iva" INTEGER,
    "iva_valor" DECIMAL(12,2),
    "id_retefuente" INTEGER,
    "retefuente_valor" DECIMAL(12,2),
    "valor_total" DECIMAL(12,2),
    "porcentaje_descuento" DECIMAL(5,2) DEFAULT 0,
    "costo_unitario_con_impuesto" DECIMAL(12,2),

    CONSTRAINT "detalle_factura_pkey" PRIMARY KEY ("id_detalle_factura")
);

-- CreateTable
CREATE TABLE "detalle_nomina" (
    "id_detalle_nomina" SERIAL NOT NULL,
    "id_nomina" INTEGER NOT NULL,
    "id_tipo_hora" INTEGER NOT NULL,
    "valor_hora" DECIMAL(12,2) NOT NULL,
    "cantidad_horas" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,

    CONSTRAINT "detalle_nomina_pkey" PRIMARY KEY ("id_detalle_nomina")
);

-- CreateTable
CREATE TABLE "detalle_salida" (
    "id_detalle_salida" SERIAL NOT NULL,
    "id_salida" INTEGER,
    "id_producto" INTEGER,
    "cantidad" DECIMAL(12,2),
    "precio_unitario" DECIMAL(12,2),
    "descuento" DECIMAL(12,2),
    "subtotal" DECIMAL(12,2),
    "id_iva" INTEGER,
    "iva_valor" DECIMAL(12,2),
    "id_retefuente" INTEGER,
    "retefuente_valor" DECIMAL(12,2),
    "valor_total" DECIMAL(12,2),
    "precio_unitario_con_impuesto" DECIMAL(18,2) DEFAULT 0,

    CONSTRAINT "detalle_salida_pkey" PRIMARY KEY ("id_detalle_salida")
);

-- CreateTable
CREATE TABLE "entregas_dotaciones" (
    "id_entregas_dotaciones" SERIAL NOT NULL,
    "id_usuarios" INTEGER,
    "fecha_entrega" DATE,
    "foto_acta" TEXT,

    CONSTRAINT "entregas_dotaciones_pkey" PRIMARY KEY ("id_entregas_dotaciones")
);

-- CreateTable
CREATE TABLE "eps" (
    "id_eps" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "eps_pkey" PRIMARY KEY ("id_eps")
);

-- CreateTable
CREATE TABLE "estado" (
    "id_estado" SERIAL NOT NULL,
    "nombre" VARCHAR(120),
    "modulo" VARCHAR(200),
    "color" VARCHAR(150),
    "descripcion" TEXT,

    CONSTRAINT "estado_pkey" PRIMARY KEY ("id_estado")
);

-- CreateTable
CREATE TABLE "estado_civil" (
    "id_estado_civil" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "estado_civil_pkey" PRIMARY KEY ("id_estado_civil")
);

-- CreateTable
CREATE TABLE "facturas" (
    "id_facturas" SERIAL NOT NULL,
    "id_usuarios" INTEGER,
    "fecha_creacion" DATE,
    "id_proveedor" INTEGER,
    "numero_factura_proveedor" VARCHAR(50),
    "total_subtotal" DECIMAL(12,2),
    "total_descuento" DECIMAL(12,2),
    "total_iva" DECIMAL(12,2),
    "total_retencion" DECIMAL(12,2),
    "total_factura" DECIMAL(12,2),
    "id_estado" INTEGER,
    "observaciones" TEXT,

    CONSTRAINT "facturas_pkey" PRIMARY KEY ("id_facturas")
);

-- CreateTable
CREATE TABLE "familia_producto" (
    "id_familia_producto" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "familia_producto_pkey" PRIMARY KEY ("id_familia_producto")
);

-- CreateTable
CREATE TABLE "fondo_pensiones" (
    "id_fondo_pensiones" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "fondo_pensiones_pkey" PRIMARY KEY ("id_fondo_pensiones")
);

-- CreateTable
CREATE TABLE "grupos_productos" (
    "id_grupos_productos" SERIAL NOT NULL,
    "nombre" VARCHAR(200),

    CONSTRAINT "grupos_productos_pkey" PRIMARY KEY ("id_grupos_productos")
);

-- CreateTable
CREATE TABLE "inventario" (
    "id_inventario" SERIAL NOT NULL,
    "id_bodega" INTEGER,
    "id_producto" INTEGER,
    "id_proveedor" INTEGER,
    "fecha_ingreso" DATE,
    "id_factura" INTEGER,
    "cantidad_lote" DECIMAL(12,2),
    "costo_producto" DECIMAL(12,2),
    "id_traslado" INTEGER,

    CONSTRAINT "inventario_pkey" PRIMARY KEY ("id_inventario")
);

-- CreateTable
CREATE TABLE "ivas" (
    "id_iva" SERIAL NOT NULL,
    "nombre" VARCHAR(200),
    "valor" DECIMAL(12,2),

    CONSTRAINT "ivas_pkey" PRIMARY KEY ("id_iva")
);

-- CreateTable
CREATE TABLE "maquinas" (
    "id_maquina" SERIAL NOT NULL,
    "id_tipo_maquina" INTEGER,
    "nombre" VARCHAR(255),
    "observaciones" TEXT,

    CONSTRAINT "maquinas_pkey" PRIMARY KEY ("id_maquina")
);

-- CreateTable
CREATE TABLE "medida" (
    "id_medida" SERIAL NOT NULL,
    "nombre" VARCHAR(100),

    CONSTRAINT "medida_pkey" PRIMARY KEY ("id_medida")
);

-- CreateTable
CREATE TABLE "movimiento_caja" (
    "id_movimiento_caja" SERIAL NOT NULL,
    "id_caja" INTEGER NOT NULL,
    "id_tipo_movimiento" INTEGER NOT NULL,
    "monto" DECIMAL(15,2) NOT NULL,
    "descripcion" TEXT,
    "fecha_hora" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "id_usuario" INTEGER NOT NULL,
    "observaciones" TEXT,
    "id_estado" INTEGER NOT NULL,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimiento_caja_pkey" PRIMARY KEY ("id_movimiento_caja")
);

-- CreateTable
CREATE TABLE "movimientos_kardex" (
    "id_movimientos" SERIAL NOT NULL,
    "id_bodega" INTEGER,
    "id_producto" INTEGER,
    "tipo_movimiento" VARCHAR(70),
    "tipo_flujo" VARCHAR(50),
    "cantidad" DECIMAL(12,2),
    "costo_unitario" DECIMAL(12,2),
    "costo_total_movimiento" DECIMAL(12,2),
    "fecha " TIMESTAMP(6),

    CONSTRAINT "movimientos_kardex_pkey" PRIMARY KEY ("id_movimientos")
);

-- CreateTable
CREATE TABLE "nomina" (
    "id_nomina" SERIAL NOT NULL,
    "id_usuario_trabajador" INTEGER NOT NULL,
    "total_bruto_nomina" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "periodo_inicio" DATE NOT NULL,
    "periodo_fin" DATE NOT NULL,
    "fecha_nomina" DATE NOT NULL,
    "id_estado" INTEGER DEFAULT 1,
    "id_usuario_creador" INTEGER,
    "total_deducciones" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total_pagar" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "observaciones" TEXT,
    "fecha_creacion" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "valor_auxilio_transporte" DECIMAL(12,2) DEFAULT 0,
    "dias_trabajados" INTEGER,

    CONSTRAINT "nomina_pkey" PRIMARY KEY ("id_nomina")
);

-- CreateTable
CREATE TABLE "notas" (
    "id_notas" SERIAL NOT NULL,
    "titulo" VARCHAR(255) NOT NULL,
    "nota" TEXT NOT NULL,
    "id_usuario" INTEGER NOT NULL,
    "fecha_creacion" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "fecha_actualizacion" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "id_usuario_creador" INTEGER,

    CONSTRAINT "notas_pkey" PRIMARY KEY ("id_notas")
);

-- CreateTable
CREATE TABLE "produccion" (
    "id_produccion" SERIAL NOT NULL,
    "id_producto" INTEGER,
    "id_maquina" INTEGER,
    "id_usuario" INTEGER,
    "id_turno" INTEGER,
    "fecha_hora" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "produccion_pkey" PRIMARY KEY ("id_produccion")
);

-- CreateTable
CREATE TABLE "produccion_medida" (
    "id_produccion_medida" SERIAL NOT NULL,
    "id_produccion" INTEGER,
    "id_medida" INTEGER,
    "cantidad" DECIMAL(12,2),

    CONSTRAINT "produccion_medida_pkey" PRIMARY KEY ("id_produccion_medida")
);

-- CreateTable
CREATE TABLE "producto" (
    "id_producto" SERIAL NOT NULL,
    "codigo" TEXT,
    "id_grupos_producto" INTEGER,
    "nombre" TEXT,
    "id_familia" INTEGER,
    "existencia" BOOLEAN,
    "codigo_barras" TEXT,
    "cantidad_total" DECIMAL(12,2),
    "cantidad_minima" DECIMAL(12,2),
    "cantidad_maxima" DECIMAL(12,2),
    "id_estado" INTEGER,
    "id_medida" INTEGER,

    CONSTRAINT "producto_pkey" PRIMARY KEY ("id_producto")
);

-- CreateTable
CREATE TABLE "producto_x_proveedor" (
    "id_producto_x_proveedor" SERIAL NOT NULL,
    "id_producto" INTEGER,
    "id_proveedor" INTEGER,
    "costo" DECIMAL(12,2),

    CONSTRAINT "producto_x_proveedor_pkey" PRIMARY KEY ("id_producto_x_proveedor")
);

-- CreateTable
CREATE TABLE "proveedor" (
    "id_proveedor" SERIAL NOT NULL,
    "id_tipo_entidad" INTEGER,
    "id_tipo_identificacion" INTEGER,
    "identificacion" VARCHAR(100),
    "dv" INTEGER,
    "telefono" VARCHAR(70),
    "razon_social" VARCHAR(300),
    "nombre_comercial" VARCHAR(300),
    "id_ciudad" INTEGER,
    "direccion" VARCHAR(300),
    "nombre_contacto" VARCHAR(300),
    "apellido_contacto" VARCHAR(300),
    "correo_electronico" VARCHAR(300),
    "id_tipo_regimen_iva" INTEGER,
    "id_responsabilidad_fiscal" INTEGER,
    "id_estado" INTEGER DEFAULT 1,

    CONSTRAINT "proveedor_pkey" PRIMARY KEY ("id_proveedor")
);

-- CreateTable
CREATE TABLE "responsabilidad_fiscal" (
    "id_responsabilidad_fiscal" SERIAL NOT NULL,
    "nombre" VARCHAR(150),
    "codigo" VARCHAR(20),

    CONSTRAINT "responsabilidad_fiscal_pkey" PRIMARY KEY ("id_responsabilidad_fiscal")
);

-- CreateTable
CREATE TABLE "retefuente" (
    "id_retefuente" SERIAL NOT NULL,
    "nombre" VARCHAR(150),
    "valor" DECIMAL(12,2),

    CONSTRAINT "retefuente_pkey" PRIMARY KEY ("id_retefuente")
);

-- CreateTable
CREATE TABLE "rol" (
    "id_rol" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "rol_pkey" PRIMARY KEY ("id_rol")
);

-- CreateTable
CREATE TABLE "salidas" (
    "id_salida" SERIAL NOT NULL,
    "id_usuario" INTEGER,
    "fecha_creacion" DATE,
    "id_cliente" INTEGER,
    "total_subtotal" DECIMAL(12,2),
    "total_descuento" DECIMAL(12,2),
    "total_iva" DECIMAL(12,2),
    "total_retencion" DECIMAL(12,2),
    "total_factura" DECIMAL(12,2),
    "observaciones" TEXT,

    CONSTRAINT "salidas_pkey" PRIMARY KEY ("id_salida")
);

-- CreateTable
CREATE TABLE "tallas_empleados" (
    "id_tallas_empleados" SERIAL NOT NULL,
    "id_usuarios" INTEGER,
    "id_tipo_prendas" INTEGER,
    "talla" VARCHAR(50),

    CONSTRAINT "tallas_empleados_pkey" PRIMARY KEY ("id_tallas_empleados")
);

-- CreateTable
CREATE TABLE "tareas" (
    "id_tareas" SERIAL NOT NULL,
    "id_usuarios" INTEGER,
    "descripcion" TEXT,
    "fecha_asignacion" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "id_estado" INTEGER DEFAULT 1,
    "id_usuario_creador" INTEGER,

    CONSTRAINT "tareas_pkey" PRIMARY KEY ("id_tareas")
);

-- CreateTable
CREATE TABLE "tipo_contrato" (
    "id_tipo_contrato" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "tipo_contrato_pkey" PRIMARY KEY ("id_tipo_contrato")
);

-- CreateTable
CREATE TABLE "tipo_deduccion" (
    "id_tipo_deduccion" SERIAL NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "descripcion" TEXT,
    "id_estado" INTEGER DEFAULT 1,

    CONSTRAINT "tipo_deduccion_pkey" PRIMARY KEY ("id_tipo_deduccion")
);

-- CreateTable
CREATE TABLE "tipo_entidad" (
    "id_tipo_entidad" SERIAL NOT NULL,
    "nombre" VARCHAR(120),

    CONSTRAINT "tipo_entidad_pkey" PRIMARY KEY ("id_tipo_entidad")
);

-- CreateTable
CREATE TABLE "tipo_hora" (
    "id_tipo_hora" SERIAL NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "horario" VARCHAR(200),
    "recargo" VARCHAR(200),
    "valor_hora" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "id_estado" INTEGER DEFAULT 1,

    CONSTRAINT "tipo_hora_pkey" PRIMARY KEY ("id_tipo_hora")
);

-- CreateTable
CREATE TABLE "tipo_identificacion" (
    "id_tipo_identificacion" SERIAL NOT NULL,
    "nombre" VARCHAR(150),

    CONSTRAINT "tipo_identificacion_pkey" PRIMARY KEY ("id_tipo_identificacion")
);

-- CreateTable
CREATE TABLE "tipo_maquina" (
    "id_tipo_maquina" SERIAL NOT NULL,
    "nombre" VARCHAR(255),
    "descripcion" TEXT,

    CONSTRAINT "tipo_maquina_pkey" PRIMARY KEY ("id_tipo_maquina")
);

-- CreateTable
CREATE TABLE "tipo_movimiento" (
    "id_tipo_movimiento" SERIAL NOT NULL,
    "nombre" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tipo_movimiento_pkey" PRIMARY KEY ("id_tipo_movimiento")
);

-- CreateTable
CREATE TABLE "tipo_prendas" (
    "id_tipo_prendas" SERIAL NOT NULL,
    "nombre" VARCHAR(100),

    CONSTRAINT "tipo_prendas_pkey" PRIMARY KEY ("id_tipo_prendas")
);

-- CreateTable
CREATE TABLE "tipo_regimen_iva" (
    "id_regimen_iva" SERIAL NOT NULL,
    "nombre" VARCHAR(200),

    CONSTRAINT "tipo_regimen_iva_pkey" PRIMARY KEY ("id_regimen_iva")
);

-- CreateTable
CREATE TABLE "traslados" (
    "id_traslado" SERIAL NOT NULL,
    "fecha_traslado" DATE DEFAULT CURRENT_DATE,
    "id_usuario" INTEGER,
    "bodega_origen_id" INTEGER,
    "bodega_destino_id" INTEGER,
    "observacion" TEXT,

    CONSTRAINT "traslados_pkey" PRIMARY KEY ("id_traslado")
);

-- CreateTable
CREATE TABLE "turno" (
    "id_turno" SERIAL NOT NULL,
    "nombre" VARCHAR(255),
    "horario" VARCHAR(255),

    CONSTRAINT "turno_pkey" PRIMARY KEY ("id_turno")
);

-- CreateTable
CREATE TABLE "usuarios" (
    "id_usuarios" SERIAL NOT NULL,
    "id_tipo_identificacion" INTEGER,
    "documento" VARCHAR(150),
    "nombre" VARCHAR(200),
    "apellido" VARCHAR(200),
    "dia_ingreso" DATE,
    "id_tipo_contrato" INTEGER,
    "id_estado_civil" INTEGER,
    "id_arl" INTEGER,
    "arl_fecha_ingreso" DATE,
    "id_eps" INTEGER,
    "eps_fecha_ingreso" DATE,
    "id_caja_compensacion" INTEGER,
    "id_fondo_pensiones" INTEGER,
    "induccion_sst" BOOLEAN,
    "induccion_puesto_trabajo" BOOLEAN,
    "afiliacion_a_beneficiarios" BOOLEAN,
    "nombre_contacto" VARCHAR(300),
    "telefono_contacto" VARCHAR(200),
    "direccion" VARCHAR,
    "celular" VARCHAR(200),
    "correo_electronico" VARCHAR(250),
    "firma_reglamento_interno_trabajo" BOOLEAN,
    "firma_elementos_proteccion" BOOLEAN,
    "firma_contrato" BOOLEAN,
    "fecha_nacimiento" DATE,
    "password" VARCHAR(200),
    "id_estado" INTEGER,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id_usuarios")
);

-- CreateTable
CREATE TABLE "usuarios_x_rol" (
    "id_usuarios_x_rol" SERIAL NOT NULL,
    "id_usuarios" INTEGER,
    "id_rol" INTEGER,

    CONSTRAINT "usuarios_x_rol_pkey" PRIMARY KEY ("id_usuarios_x_rol")
);

-- CreateTable
CREATE TABLE "vacaciones" (
    "id_vacaciones" SERIAL NOT NULL,
    "id_usuarios" INTEGER,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE NOT NULL,

    CONSTRAINT "vacaciones_pkey" PRIMARY KEY ("id_vacaciones")
);

-- CreateTable
CREATE TABLE "valor_auxilio_transporte" (
    "id" SERIAL NOT NULL,
    "nombre" VARCHAR(150),
    "valor" DECIMAL(12,2) NOT NULL DEFAULT 0,

    CONSTRAINT "valor_auxilio_transporte_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_cajas_estado" ON "cajas"("id_estado");

-- CreateIndex
CREATE INDEX "idx_detalle_deducciones_id_nomina" ON "detalle_deducciones"("id_nomina");

-- CreateIndex
CREATE INDEX "idx_detalle_nomina_id_nomina" ON "detalle_nomina"("id_nomina");

-- CreateIndex
CREATE INDEX "idx_maquinas_tipo_maquina" ON "maquinas"("id_tipo_maquina");

-- CreateIndex
CREATE INDEX "idx_movimiento_caja_caja" ON "movimiento_caja"("id_caja");

-- CreateIndex
CREATE INDEX "idx_movimiento_caja_estado" ON "movimiento_caja"("id_estado");

-- CreateIndex
CREATE INDEX "idx_movimiento_caja_fecha" ON "movimiento_caja"("fecha_hora");

-- CreateIndex
CREATE INDEX "idx_movimiento_caja_tipo_movimiento" ON "movimiento_caja"("id_tipo_movimiento");

-- CreateIndex
CREATE INDEX "idx_movimiento_caja_usuario" ON "movimiento_caja"("id_usuario");

-- CreateIndex
CREATE INDEX "idx_nomina_fecha_nomina" ON "nomina"("fecha_nomina");

-- CreateIndex
CREATE INDEX "idx_nomina_id_usuario_trabajador" ON "nomina"("id_usuario_trabajador");

-- CreateIndex
CREATE INDEX "idx_nomina_periodo" ON "nomina"("periodo_inicio", "periodo_fin");

-- CreateIndex
CREATE INDEX "idx_notas_id_usuario" ON "notas"("id_usuario");

-- CreateIndex
CREATE INDEX "idx_notas_titulo" ON "notas"("titulo");

-- CreateIndex
CREATE INDEX "idx_produccion_fecha_hora" ON "produccion"("fecha_hora");

-- CreateIndex
CREATE INDEX "idx_produccion_maquina" ON "produccion"("id_maquina");

-- CreateIndex
CREATE INDEX "idx_produccion_producto" ON "produccion"("id_producto");

-- CreateIndex
CREATE INDEX "idx_produccion_turno" ON "produccion"("id_turno");

-- CreateIndex
CREATE INDEX "idx_produccion_usuario" ON "produccion"("id_usuario");

-- CreateIndex
CREATE INDEX "idx_produccion_medida_medida" ON "produccion_medida"("id_medida");

-- CreateIndex
CREATE INDEX "idx_produccion_medida_produccion" ON "produccion_medida"("id_produccion");

-- CreateIndex
CREATE UNIQUE INDEX "tipo_movimiento_nombre_key" ON "tipo_movimiento"("nombre");

-- AddForeignKey
ALTER TABLE "bodegas" ADD CONSTRAINT "id_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "cajas" ADD CONSTRAINT "fk_cajas_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "fk_clientes_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "id_ciudad" FOREIGN KEY ("id_ciudad") REFERENCES "ciudad"("id_ciudad") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "id_responsabilidad_fiscal" FOREIGN KEY ("id_responsabilidad_fiscal") REFERENCES "responsabilidad_fiscal"("id_responsabilidad_fiscal") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "id_tipo_entidad" FOREIGN KEY ("id_tipo_entidad") REFERENCES "tipo_entidad"("id_tipo_entidad") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "id_tipo_identificacion" FOREIGN KEY ("id_tipo_identificacion") REFERENCES "tipo_identificacion"("id_tipo_identificacion") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "id_tipo_regimen_iva" FOREIGN KEY ("id_tipo_regimen_iva") REFERENCES "tipo_regimen_iva"("id_regimen_iva") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_deducciones" ADD CONSTRAINT "fk_detalle_deducciones_nomina" FOREIGN KEY ("id_nomina") REFERENCES "nomina"("id_nomina") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_deducciones" ADD CONSTRAINT "fk_detalle_deducciones_tipo_deduccion" FOREIGN KEY ("id_tipo_deduccion") REFERENCES "tipo_deduccion"("id_tipo_deduccion") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_dotacion" ADD CONSTRAINT "id_entregas_dotacion" FOREIGN KEY ("id_entregas_dotacion") REFERENCES "entregas_dotaciones"("id_entregas_dotaciones") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_dotacion" ADD CONSTRAINT "id_tipo_prendas" FOREIGN KEY ("id_tipo_prendas") REFERENCES "tipo_prendas"("id_tipo_prendas") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_factura" ADD CONSTRAINT "id_factura" FOREIGN KEY ("id_factura") REFERENCES "facturas"("id_facturas") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_factura" ADD CONSTRAINT "id_iva" FOREIGN KEY ("id_iva") REFERENCES "ivas"("id_iva") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_factura" ADD CONSTRAINT "id_producto" FOREIGN KEY ("id_producto") REFERENCES "producto"("id_producto") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_factura" ADD CONSTRAINT "id_retefuente" FOREIGN KEY ("id_retefuente") REFERENCES "retefuente"("id_retefuente") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_nomina" ADD CONSTRAINT "fk_detalle_nomina_nomina" FOREIGN KEY ("id_nomina") REFERENCES "nomina"("id_nomina") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_nomina" ADD CONSTRAINT "fk_detalle_nomina_tipo_hora" FOREIGN KEY ("id_tipo_hora") REFERENCES "tipo_hora"("id_tipo_hora") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_salida" ADD CONSTRAINT "id_iva" FOREIGN KEY ("id_iva") REFERENCES "ivas"("id_iva") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_salida" ADD CONSTRAINT "id_producto" FOREIGN KEY ("id_producto") REFERENCES "producto"("id_producto") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_salida" ADD CONSTRAINT "id_retefuente" FOREIGN KEY ("id_retefuente") REFERENCES "retefuente"("id_retefuente") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "detalle_salida" ADD CONSTRAINT "id_salida" FOREIGN KEY ("id_salida") REFERENCES "salidas"("id_salida") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "entregas_dotaciones" ADD CONSTRAINT "id_usuarios" FOREIGN KEY ("id_usuarios") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "facturas" ADD CONSTRAINT "fk_facturas_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "facturas" ADD CONSTRAINT "id_proveedor" FOREIGN KEY ("id_proveedor") REFERENCES "proveedor"("id_proveedor") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "facturas" ADD CONSTRAINT "id_usuarios" FOREIGN KEY ("id_usuarios") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventario" ADD CONSTRAINT "fk_inventario_traslado" FOREIGN KEY ("id_traslado") REFERENCES "traslados"("id_traslado") ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventario" ADD CONSTRAINT "id_bodega" FOREIGN KEY ("id_bodega") REFERENCES "bodegas"("id_bodega") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventario" ADD CONSTRAINT "id_factura" FOREIGN KEY ("id_factura") REFERENCES "facturas"("id_facturas") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventario" ADD CONSTRAINT "id_producto" FOREIGN KEY ("id_producto") REFERENCES "producto"("id_producto") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "inventario" ADD CONSTRAINT "id_proveedor" FOREIGN KEY ("id_proveedor") REFERENCES "proveedor"("id_proveedor") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "maquinas" ADD CONSTRAINT "fk_maquinas_tipo_maquina" FOREIGN KEY ("id_tipo_maquina") REFERENCES "tipo_maquina"("id_tipo_maquina") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "fk_movimiento_caja_caja" FOREIGN KEY ("id_caja") REFERENCES "cajas"("id_caja") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "fk_movimiento_caja_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "fk_movimiento_caja_tipo_movimiento" FOREIGN KEY ("id_tipo_movimiento") REFERENCES "tipo_movimiento"("id_tipo_movimiento") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_caja" ADD CONSTRAINT "fk_movimiento_caja_usuario" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuarios") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_kardex" ADD CONSTRAINT "id_bodegas" FOREIGN KEY ("id_bodega") REFERENCES "bodegas"("id_bodega") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "movimientos_kardex" ADD CONSTRAINT "id_productos" FOREIGN KEY ("id_producto") REFERENCES "producto"("id_producto") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nomina" ADD CONSTRAINT "fk_nomina_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nomina" ADD CONSTRAINT "fk_nomina_usuario_creador" FOREIGN KEY ("id_usuario_creador") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "nomina" ADD CONSTRAINT "fk_nomina_usuario_trabajador" FOREIGN KEY ("id_usuario_trabajador") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notas" ADD CONSTRAINT "fk_notas_usuario" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuarios") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "notas" ADD CONSTRAINT "fk_notas_usuario_creador" FOREIGN KEY ("id_usuario_creador") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "produccion" ADD CONSTRAINT "fk_produccion_maquina" FOREIGN KEY ("id_maquina") REFERENCES "maquinas"("id_maquina") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "produccion" ADD CONSTRAINT "fk_produccion_producto" FOREIGN KEY ("id_producto") REFERENCES "producto"("id_producto") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "produccion" ADD CONSTRAINT "fk_produccion_turno" FOREIGN KEY ("id_turno") REFERENCES "turno"("id_turno") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "produccion" ADD CONSTRAINT "fk_produccion_usuario" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "produccion_medida" ADD CONSTRAINT "fk_produccion_medida_medida" FOREIGN KEY ("id_medida") REFERENCES "medida"("id_medida") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "produccion_medida" ADD CONSTRAINT "fk_produccion_medida_produccion" FOREIGN KEY ("id_produccion") REFERENCES "produccion"("id_produccion") ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "id_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "id_familia_productos" FOREIGN KEY ("id_familia") REFERENCES "familia_producto"("id_familia_producto") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "id_grupos_producto" FOREIGN KEY ("id_grupos_producto") REFERENCES "grupos_productos"("id_grupos_productos") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "producto" ADD CONSTRAINT "id_medida" FOREIGN KEY ("id_medida") REFERENCES "medida"("id_medida") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "producto_x_proveedor" ADD CONSTRAINT "id_producto" FOREIGN KEY ("id_producto") REFERENCES "producto"("id_producto") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "producto_x_proveedor" ADD CONSTRAINT "id_proveedor" FOREIGN KEY ("id_proveedor") REFERENCES "proveedor"("id_proveedor") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proveedor" ADD CONSTRAINT "fk_proveedor_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proveedor" ADD CONSTRAINT "id_ciudad" FOREIGN KEY ("id_ciudad") REFERENCES "ciudad"("id_ciudad") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proveedor" ADD CONSTRAINT "id_responsabilidad_fiscal" FOREIGN KEY ("id_responsabilidad_fiscal") REFERENCES "responsabilidad_fiscal"("id_responsabilidad_fiscal") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proveedor" ADD CONSTRAINT "id_tipo_entidad" FOREIGN KEY ("id_tipo_entidad") REFERENCES "tipo_entidad"("id_tipo_entidad") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proveedor" ADD CONSTRAINT "id_tipo_identificacion" FOREIGN KEY ("id_tipo_identificacion") REFERENCES "tipo_identificacion"("id_tipo_identificacion") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "proveedor" ADD CONSTRAINT "id_tipo_regimen_iva" FOREIGN KEY ("id_tipo_regimen_iva") REFERENCES "tipo_regimen_iva"("id_regimen_iva") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "salidas" ADD CONSTRAINT "id_cliente" FOREIGN KEY ("id_cliente") REFERENCES "clientes"("id_cliente") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "salidas" ADD CONSTRAINT "id_usuario" FOREIGN KEY ("id_usuario") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tallas_empleados" ADD CONSTRAINT "id_tipo_prendas" FOREIGN KEY ("id_tipo_prendas") REFERENCES "tipo_prendas"("id_tipo_prendas") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tallas_empleados" ADD CONSTRAINT "id_usuarios" FOREIGN KEY ("id_usuarios") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "fk_tareas_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "fk_tareas_usuario_creador" FOREIGN KEY ("id_usuario_creador") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tareas" ADD CONSTRAINT "id_usuarios" FOREIGN KEY ("id_usuarios") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tipo_deduccion" ADD CONSTRAINT "fk_tipo_deduccion_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "tipo_hora" ADD CONSTRAINT "fk_tipo_hora_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_arl" FOREIGN KEY ("id_arl") REFERENCES "arl"("id_arl") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_caja_compensacion" FOREIGN KEY ("id_caja_compensacion") REFERENCES "caja_compensacion"("id_caja_compensacion") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_eps" FOREIGN KEY ("id_eps") REFERENCES "eps"("id_eps") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_estado" FOREIGN KEY ("id_estado") REFERENCES "estado"("id_estado") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_estado_civil" FOREIGN KEY ("id_estado_civil") REFERENCES "estado_civil"("id_estado_civil") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_fondo_pensiones" FOREIGN KEY ("id_fondo_pensiones") REFERENCES "fondo_pensiones"("id_fondo_pensiones") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_tipo_contrato" FOREIGN KEY ("id_tipo_contrato") REFERENCES "tipo_contrato"("id_tipo_contrato") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios" ADD CONSTRAINT "id_tipo_identificacion" FOREIGN KEY ("id_tipo_identificacion") REFERENCES "tipo_identificacion"("id_tipo_identificacion") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios_x_rol" ADD CONSTRAINT "id_rol" FOREIGN KEY ("id_rol") REFERENCES "rol"("id_rol") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "usuarios_x_rol" ADD CONSTRAINT "id_usuarios" FOREIGN KEY ("id_usuarios") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE "vacaciones" ADD CONSTRAINT "id_usuarios" FOREIGN KEY ("id_usuarios") REFERENCES "usuarios"("id_usuarios") ON DELETE NO ACTION ON UPDATE NO ACTION;

