-- Sistema de Permisos Dinámicos por Rol (Niveles de Acceso)
-- 1. Crea tbl_permisos (catálogo jerárquico de módulos, submódulos y pantallas/acciones)
-- 2. Crea tbl_rol_permisos (asignación de interruptores activos por rol)
-- 3. Siembra los 64 permisos del catálogo y configura los roles existentes preservando el comportamiento actual

CREATE TABLE IF NOT EXISTS "public"."tbl_permisos" (
    "id_permiso" SERIAL NOT NULL,
    "codigo" VARCHAR(120) NOT NULL,
    "codigo_padre" VARCHAR(120),
    "nivel" INTEGER NOT NULL DEFAULT 1,
    "nombre" VARCHAR(160) NOT NULL,
    "descripcion" VARCHAR(300),
    "ruta" VARCHAR(200),
    "orden" INTEGER NOT NULL DEFAULT 0,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_permisos_pkey" PRIMARY KEY ("id_permiso"),
    CONSTRAINT "tbl_permisos_codigo_key" UNIQUE ("codigo")
);

CREATE INDEX IF NOT EXISTS "idx_permisos_codigo_padre"
    ON "public"."tbl_permisos"("codigo_padre");

CREATE INDEX IF NOT EXISTS "idx_permisos_orden"
    ON "public"."tbl_permisos"("orden");

CREATE TABLE IF NOT EXISTS "public"."tbl_rol_permisos" (
    "id_rol_permiso" SERIAL NOT NULL,
    "id_rol" INTEGER NOT NULL,
    "id_permiso" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_rol_permisos_pkey" PRIMARY KEY ("id_rol_permiso"),
    CONSTRAINT "uq_rol_permiso" UNIQUE ("id_rol", "id_permiso")
);

CREATE INDEX IF NOT EXISTS "idx_rol_permisos_rol"
    ON "public"."tbl_rol_permisos"("id_rol");

CREATE INDEX IF NOT EXISTS "idx_rol_permisos_permiso"
    ON "public"."tbl_rol_permisos"("id_permiso");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_rol_permisos_rol'
          AND conrelid = 'public.tbl_rol_permisos'::regclass
    ) THEN
        ALTER TABLE "public"."tbl_rol_permisos"
            ADD CONSTRAINT "fk_rol_permisos_rol"
            FOREIGN KEY ("id_rol")
            REFERENCES "public"."rol"("id_rol")
            ON DELETE CASCADE ON UPDATE NO ACTION;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_rol_permisos_permiso'
          AND conrelid = 'public.tbl_rol_permisos'::regclass
    ) THEN
        ALTER TABLE "public"."tbl_rol_permisos"
            ADD CONSTRAINT "fk_rol_permisos_permiso"
            FOREIGN KEY ("id_permiso")
            REFERENCES "public"."tbl_permisos"("id_permiso")
            ON DELETE CASCADE ON UPDATE NO ACTION;
    END IF;
END $$;

-- Sembrar / sincronizar el catálogo jerárquico de 64 permisos
INSERT INTO "public"."tbl_permisos" ("codigo", "codigo_padre", "nivel", "nombre", "descripcion", "ruta", "orden", "activo")
VALUES
    -- 1. Inicio
    ('inicio', NULL, 1, 'Inicio (Panel de Control)', 'Acceso al tablero principal con KPIs y gráficas de las áreas autorizadas al rol.', '/dashboard', 10, true),

    -- 2. Gestión Humana
    ('gestion_humana', NULL, 1, 'Gestión Humana', 'Módulo de talento humano, usuarios, expedientes, nómina y niveles de acceso.', NULL, 100, true),
    ('gestion_humana.usuarios', 'gestion_humana', 2, 'Usuarios', 'Administración de colaboradores, alertas y expedientes documentales.', '/dashboard/gestion-humana/usuarios', 110, true),
    ('gestion_humana.usuarios.crear', 'gestion_humana.usuarios', 3, 'Crear Usuarios', 'Registrar nuevos colaboradores y cargar documentos iniciales de ingreso.', '/dashboard/usuarios/crear-usuarios', 111, true),
    ('gestion_humana.usuarios.ver', 'gestion_humana.usuarios', 3, 'Ver Usuarios y Alertas', 'Consultar listado de empleados, fichas de detalle y alertas documentales.', '/dashboard/usuarios/ver-usuarios', 112, true),
    ('gestion_humana.usuarios.editar', 'gestion_humana.usuarios', 3, 'Editar Usuarios y Estado', 'Modificar información de empleados, roles asignados y cambiar estado activo/inactivo.', '/dashboard/usuarios/editar-usuarios', 113, true),
    ('gestion_humana.usuarios.expediente', 'gestion_humana.usuarios', 3, 'Expediente Documental', 'Consultar, subir, actualizar, descargar y eliminar soportes del expediente.', '/dashboard/usuarios/expediente', 114, true),
    ('gestion_humana.usuarios.configuracion', 'gestion_humana.usuarios', 3, 'Configuración de Usuarios', 'Administrar catálogos RRHH (ARL, EPS, contratos, roles y tipos de documento).', '/dashboard/usuarios/configuracion', 115, true),
    ('gestion_humana.nomina', 'gestion_humana', 2, 'Nómina', 'Liquidación quincenal/mensual, desprendibles PDF y configuración salarial.', '/dashboard/gestion-humana/nomina', 120, true),
    ('gestion_humana.nomina.hacer', 'gestion_humana.nomina', 3, 'Hacer Nómina', 'Liquidar nómina con salario base, horas/recargos, auxilio de transporte y deducciones.', '/dashboard/nomina/hacer-nomina', 121, true),
    ('gestion_humana.nomina.ver', 'gestion_humana.nomina', 3, 'Ver Nóminas y Enviar Email', 'Consultar historial por quincenas, generar PDF y enviar desprendibles por correo.', '/dashboard/nomina/ver-nominas', 122, true),
    ('gestion_humana.nomina.configuracion', 'gestion_humana.nomina', 3, 'Configuración de Nómina', 'Configurar tipos de hora, tipos de deducción y valor de auxilio de transporte.', '/dashboard/nomina/configuracion', 123, true),
    ('gestion_humana.niveles_acceso', 'gestion_humana', 2, 'Niveles de Acceso', 'Gestionar interruptores de permisos por rol y visualizar/asignar usuarios en cada rol.', '/dashboard/gestion-humana/niveles-de-acceso', 130, true),
    ('gestion_humana.ausentismo', 'gestion_humana', 2, 'Ausentismo', 'Control de incapacidades, permisos, licencias y ausencias (En construcción).', '/dashboard/gestion-humana/ausentismo', 140, true),
    ('gestion_humana.sst', 'gestion_humana', 2, 'SST', 'Seguridad y Salud en el Trabajo (En construcción).', '/dashboard/gestion-humana/sst', 150, true),
    ('gestion_humana.bienestar', 'gestion_humana', 2, 'Bienestar', 'Programas de bienestar laboral y clima organizacional (En construcción).', '/dashboard/gestion-humana/bienestar', 160, true),
    ('gestion_humana.contratacion', 'gestion_humana', 2, 'Contratación', 'Procesos de selección, vinculación e incorporación (En construcción).', '/dashboard/gestion-humana/contratacion', 170, true),

    -- 3. Producción
    ('produccion', NULL, 1, 'Producción', 'Operación en piso de planta, registro de paros, supervisión e informes.', NULL, 200, true),
    ('produccion.agregar', 'produccion', 2, 'Agregar Producción', 'Registro táctil de producción por máquina/turno e impresión de etiquetas.', '/dashboard/produccion/agregar', 210, true),
    ('produccion.paro_maquina', 'produccion', 2, 'Agregar Paro de Máquina', 'Reporte operativo de tiempos muertos y paros de máquina.', '/dashboard/produccion/paro-maquina', 220, true),
    ('produccion.ver', 'produccion', 2, 'Ver Producción', 'Consulta filtrada de registros de producción, totales y jornadas.', '/dashboard/produccion/ver', 230, true),
    ('produccion.informes', 'produccion', 2, 'Informes de Producción', 'Informes consolidados por referencia y exportación a CSV.', '/dashboard/produccion/informes', 240, true),
    ('produccion.ver_paros', 'produccion', 2, 'Ver Paros', 'Consulta histórica y filtrado de paros de máquina.', '/dashboard/produccion/ver-paros', 250, true),
    ('produccion.corregir', 'produccion', 2, 'Corregir Producción', 'Edición y ajuste administrativo de registros de producción.', '/dashboard/produccion/corregir', 260, true),
    ('produccion.configuracion', 'produccion', 2, 'Configuración de Producción', 'Administración del catálogo de tipos de máquina y máquinas.', '/dashboard/produccion/configuracion', 270, true),

    -- 4. Inventario y Productos
    ('inventario', NULL, 1, 'Inventario y Productos', 'Catálogo de productos, bodegas, kardex, traslados, costos y conteo físico.', NULL, 300, true),
    ('inventario.productos', 'inventario', 2, 'Productos', 'Gestión integral del catálogo de productos y etiquetas de códigos de barras.', '/dashboard/inventario/productos', 310, true),
    ('inventario.productos.catalogo', 'inventario.productos', 3, 'Catálogo General', 'Consulta paginada y filtrado de productos activos.', '/dashboard/productos/catalogo-general', 311, true),
    ('inventario.productos.crear_editar', 'inventario.productos', 3, 'Crear / Editar Productos', 'Alta, modificación de fichas técnicas y archivado de productos.', '/dashboard/productos/crear-editar', 312, true),
    ('inventario.productos.archivados', 'inventario.productos', 3, 'Ver Productos Archivados', 'Consulta y reactivación de productos inactivos/archivados.', '/dashboard/productos/archivados', 313, true),
    ('inventario.productos.configuracion', 'inventario.productos', 3, 'Configuración de Productos', 'Administrar grupos, familias y unidades de medida.', '/dashboard/productos/configuracion', 314, true),
    ('inventario.productos.etiquetas', 'inventario.productos', 3, 'Etiqueta y Códigos', 'Generación e impresión PDF de etiquetas con códigos de barras Code128.', '/dashboard/productos/etiqueta-codigos', 315, true),
    ('inventario.bodegas', 'inventario', 2, 'Bodegas', 'Existencias multi-bodega, movimientos Kardex, traslados y ajustes.', '/dashboard/inventario/bodegas', 320, true),
    ('inventario.bodegas.ver_inventario', 'inventario.bodegas', 3, 'Ver Inventario (Bodegas)', 'Consulta de stock agrupado por bodega e historial de movimientos Kardex.', '/dashboard/inventario/ver-inventario', 321, true),
    ('inventario.bodegas.traslados', 'inventario.bodegas', 3, 'Traslados entre Bodegas', 'Movimiento de lotes de inventario entre bodega origen y destino.', '/dashboard/inventario/traslados-bodegas', 322, true),
    ('inventario.bodegas.gestionar', 'inventario.bodegas', 3, 'Gestionar Bodegas', 'Crear, editar y cambiar estado de bodegas.', '/dashboard/inventario/gestionar-bodegas', 323, true),
    ('inventario.bodegas.ajustes', 'inventario.bodegas', 3, 'Ajuste de Inventario', 'Registrar ajustes manuales de aumento o salida de inventario.', '/dashboard/inventario/ajuste-inventario', 324, true),
    ('inventario.costos', 'inventario', 2, 'Ver Costos por Productos', 'Consulta de costos unitarios y valorización de existencias.', '/dashboard/costos/ver-costos', 330, true),
    ('inventario.conteo', 'inventario', 2, 'Conteo Fin de Año', 'Módulo aislado para toma física de inventario y exportación Excel.', '/dashboard/inventario/conteo', 340, true),
    ('inventario.conteo.contar', 'inventario.conteo', 3, 'Contar Inventario', 'Registrar conteos físicos por código o nombre de producto.', '/dashboard/conteo/contar', 341, true),
    ('inventario.conteo.corregir', 'inventario.conteo', 3, 'Corregir Conteo (Restar)', 'Registrar correcciones negativas sobre productos contados.', '/dashboard/conteo/corregir', 342, true),
    ('inventario.conteo.resultados', 'inventario.conteo', 3, 'Resultados y Excel', 'Consolidado del conteo, importación/exportación Excel y configuración de switches.', '/dashboard/conteo/resultados', 343, true),

    -- 5. Compras
    ('compras', NULL, 1, 'Compras', 'Facturas de compra, proveedores y costos por proveedor.', NULL, 400, true),
    ('compras.ingresar_factura', 'compras', 2, 'Ingresar Factura', 'Registrar facturas de compra con entrada a lotes de inventario y kardex.', '/dashboard/compras/ingresar-factura', 410, true),
    ('compras.ver_factura', 'compras', 2, 'Ver Factura', 'Consultar historial y detalle de facturas de compra.', '/dashboard/compras/ver-factura', 420, true),
    ('compras.gestionar_proveedores', 'compras', 2, 'Gestionar Proveedores', 'Crear, consultar y editar proveedores con validación DIAN.', '/dashboard/compras/gestionar-proveedores', 430, true),
    ('compras.configuracion_proveedores', 'compras', 2, 'Configuración de Proveedores', 'Administrar catálogos tributarios y ciudades de proveedores.', '/dashboard/compras/configuracion-proveedores', 440, true),
    ('compras.productos_x_proveedor', 'compras', 2, 'Productos x Proveedor', 'Consultar costos históricos de productos asociados a cada proveedor.', '/dashboard/compras/productos-x-proveedor', 450, true),

    -- 6. Ventas
    ('ventas', NULL, 1, 'Ventas', 'Salidas/ventas de mercancía y directorio comercial de clientes.', NULL, 500, true),
    ('ventas.venta_producto', 'ventas', 2, 'Venta de Producto', 'Registrar ventas/salidas de productos por bodega y cálculo fiscal.', '/dashboard/ventas/venta-producto', 510, true),
    ('ventas.ver_ventas', 'ventas', 2, 'Ver Ventas', 'Consultar listado histórico y detalle de ventas realizadas.', '/dashboard/ventas/ver-ventas', 520, true),
    ('ventas.gestionar_clientes', 'ventas', 2, 'Gestionar Clientes', 'Crear, consultar y editar clientes y sus representantes legales.', '/dashboard/clientes/gestionar-clientes', 530, true),
    ('ventas.configuracion_clientes', 'ventas', 2, 'Configuración de Clientes', 'Administrar catálogos fiscales y ciudades para clientes.', '/dashboard/clientes/configuracion-clientes', 540, true),

    -- 7. Cajas
    ('cajas', NULL, 1, 'Cajas', 'Control de cajas registradoras, ingresos, egresos e historial de saldos.', NULL, 600, true),
    ('cajas.ver', 'cajas', 2, 'Ver Cajas', 'Consultar saldos actuales e historial detallado de movimientos por caja.', '/dashboard/cajas/ver-cajas', 610, true),
    ('cajas.movimientos', 'cajas', 2, 'Hacer Movimientos', 'Registrar movimientos de ingreso y egreso en cajas activas.', '/dashboard/cajas/hacer-movimientos', 620, true),
    ('cajas.configuracion', 'cajas', 2, 'Configuración de Cajas', 'Crear/editar cajas, archivarlas y administrar tipos de movimiento.', '/dashboard/cajas/configuracion', 630, true),

    -- 8. Gestión de Tareas
    ('gestion_tareas', NULL, 1, 'Gestión de Tareas', 'Tablero Kanban de asignación y seguimiento de actividades.', '/dashboard/gestion-tareas', 700, true),
    ('gestion_tareas.ver', 'gestion_tareas', 2, 'Ver Tablero de Tareas', 'Consultar tareas pendientes, en proceso y terminadas por trabajador.', '/dashboard/gestion-tareas', 710, true),
    ('gestion_tareas.gestionar', 'gestion_tareas', 2, 'Crear, Mover y Eliminar Tareas', 'Asignar nuevas tareas, cambiar su estado en el Kanban y eliminarlas.', '/dashboard/gestion-tareas', 720, true),

    -- 9. Notas
    ('notas', NULL, 1, 'Notas', 'Bitácora de notas y observaciones internas por colaborador.', '/dashboard/notas', 800, true),
    ('notas.ver', 'notas', 2, 'Ver Notas', 'Consultar notas internas asociadas a los usuarios.', '/dashboard/notas', 810, true),
    ('notas.gestionar', 'notas', 2, 'Crear, Editar y Eliminar Notas', 'Registrar nuevas notas, modificarlas y eliminarlas.', '/dashboard/notas', 820, true),

    -- 10. Documentos
    ('documentos', NULL, 1, 'Documentos', 'Repositorio central de documentos corporativos (En construcción).', '/dashboard/documentos/gestionar', 900, true)
ON CONFLICT ("codigo") DO UPDATE SET
    "codigo_padre" = EXCLUDED."codigo_padre",
    "nivel" = EXCLUDED."nivel",
    "nombre" = EXCLUDED."nombre",
    "descripcion" = EXCLUDED."descripcion",
    "ruta" = EXCLUDED."ruta",
    "orden" = EXCLUDED."orden",
    "activo" = EXCLUDED."activo";

-- Siembra inicial de tbl_rol_permisos para roles existentes que aún no tengan configuración guardada
-- A) Super Administrador: todos los permisos
INSERT INTO "public"."tbl_rol_permisos" ("id_rol", "id_permiso")
SELECT r."id_rol", p."id_permiso"
FROM "public"."rol" r
CROSS JOIN "public"."tbl_permisos" p
WHERE (
    LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%super administrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%superadministrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) = 'super admin'
)
ON CONFLICT ("id_rol", "id_permiso") DO NOTHING;

-- B) Roles de operarios de planta (IDs 8, 9, 10, 11): acceso operativo de planta y conteo
INSERT INTO "public"."tbl_rol_permisos" ("id_rol", "id_permiso")
SELECT r."id_rol", p."id_permiso"
FROM "public"."rol" r
JOIN "public"."tbl_permisos" p ON p."codigo" IN (
    'produccion',
    'produccion.agregar',
    'produccion.paro_maquina',
    'inventario',
    'inventario.conteo',
    'inventario.conteo.contar',
    'inventario.conteo.corregir'
)
WHERE r."id_rol" IN (8, 9, 10, 11)
  AND NOT (
    LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%super administrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%superadministrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) = 'super admin'
  )
  AND NOT EXISTS (
    SELECT 1 FROM "public"."tbl_rol_permisos" rp_exist WHERE rp_exist."id_rol" = r."id_rol"
  )
ON CONFLICT ("id_rol", "id_permiso") DO NOTHING;

-- C) Resto de roles administrativos preexistentes: acceso administrativo estándar compatible con operación actual
INSERT INTO "public"."tbl_rol_permisos" ("id_rol", "id_permiso")
SELECT r."id_rol", p."id_permiso"
FROM "public"."rol" r
JOIN "public"."tbl_permisos" p ON p."codigo" NOT IN (
    'gestion_humana.usuarios.editar',
    'gestion_humana.niveles_acceso'
)
WHERE r."id_rol" NOT IN (8, 9, 10, 11)
  AND NOT (
    LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%super administrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) LIKE '%superadministrador%'
    OR LOWER(TRIM(COALESCE(r."nombre", ''))) = 'super admin'
  )
  AND NOT EXISTS (
    SELECT 1 FROM "public"."tbl_rol_permisos" rp_exist WHERE rp_exist."id_rol" = r."id_rol"
  )
ON CONFLICT ("id_rol", "id_permiso") DO NOTHING;
