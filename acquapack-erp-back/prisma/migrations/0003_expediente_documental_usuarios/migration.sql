-- Expediente documental dinámico por usuario (catálogo configurable + historial + alertas)
-- Migra sin pérdida de datos eps_fecha_ingreso, arl_fecha_ingreso y los 6 checkboxes SST/RRHH
-- antes de limpiar esas 8 columnas heredadas de la tabla usuarios.

-- 1. Catálogo configurable de tipos de documento de usuario
CREATE TABLE IF NOT EXISTS "tbl_tipo_documento_usuario" (
    "id_tipo_documento" SERIAL NOT NULL,
    "codigo" VARCHAR(80) NOT NULL,
    "nombre" VARCHAR(150) NOT NULL,
    "etapa" VARCHAR(20) NOT NULL DEFAULT 'INGRESO',
    "obligatorio" BOOLEAN NOT NULL DEFAULT true,
    "permite_multiples" BOOLEAN NOT NULL DEFAULT false,
    "requiere_fecha" BOOLEAN NOT NULL DEFAULT false,
    "vigencia_meses" INTEGER,
    "prioridad_alerta" VARCHAR(15) NOT NULL DEFAULT 'alta',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_tipo_documento_usuario_pkey" PRIMARY KEY ("id_tipo_documento"),
    CONSTRAINT "tbl_tipo_documento_usuario_codigo_key" UNIQUE ("codigo"),
    CONSTRAINT "chk_tipo_doc_usuario_etapa" CHECK ("etapa" IN ('INGRESO', 'VIGENCIA', 'EGRESO')),
    CONSTRAINT "chk_tipo_doc_usuario_prioridad" CHECK ("prioridad_alerta" IN ('alta', 'media', 'baja'))
);

-- 2. Expediente e historial documental por usuario
CREATE TABLE IF NOT EXISTS "tbl_usuario_documentos" (
    "id_documento" SERIAL NOT NULL,
    "id_usuarios" INTEGER NOT NULL,
    "id_tipo_documento" INTEGER NOT NULL,
    "nombre_original" VARCHAR(255),
    "ruta_archivo" TEXT,
    "mime_type" VARCHAR(120),
    "tamano_bytes" INTEGER,
    "fecha_documento" DATE,
    "fecha_vencimiento" DATE,
    "periodo" VARCHAR(40),
    "observaciones" TEXT,
    "es_vigente" BOOLEAN NOT NULL DEFAULT true,
    "id_usuario_subio" INTEGER,
    "fecha_subida" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tbl_usuario_documentos_pkey" PRIMARY KEY ("id_documento")
);

CREATE INDEX IF NOT EXISTS "idx_usuario_doc_usuario" ON "tbl_usuario_documentos"("id_usuarios");
CREATE INDEX IF NOT EXISTS "idx_usuario_doc_tipo" ON "tbl_usuario_documentos"("id_tipo_documento");
CREATE INDEX IF NOT EXISTS "idx_usuario_doc_vigente" ON "tbl_usuario_documentos"("id_usuarios", "id_tipo_documento", "es_vigente");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_usuario_doc_usuario'
          AND conrelid = 'tbl_usuario_documentos'::regclass
    ) THEN
        ALTER TABLE "tbl_usuario_documentos"
            ADD CONSTRAINT "fk_usuario_doc_usuario"
            FOREIGN KEY ("id_usuarios")
            REFERENCES "usuarios"("id_usuarios")
            ON DELETE CASCADE ON UPDATE NO ACTION;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_usuario_doc_tipo'
          AND conrelid = 'tbl_usuario_documentos'::regclass
    ) THEN
        ALTER TABLE "tbl_usuario_documentos"
            ADD CONSTRAINT "fk_usuario_doc_tipo"
            FOREIGN KEY ("id_tipo_documento")
            REFERENCES "tbl_tipo_documento_usuario"("id_tipo_documento")
            ON DELETE RESTRICT ON UPDATE NO ACTION;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_usuario_doc_subio'
          AND conrelid = 'tbl_usuario_documentos'::regclass
    ) THEN
        ALTER TABLE "tbl_usuario_documentos"
            ADD CONSTRAINT "fk_usuario_doc_subio"
            FOREIGN KEY ("id_usuario_subio")
            REFERENCES "usuarios"("id_usuarios")
            ON DELETE SET NULL ON UPDATE NO ACTION;
    END IF;
END $$;

-- 3. Fecha de egreso en usuarios (dispara visibilidad y alertas de documentos de EGRESO)
ALTER TABLE "usuarios"
    ADD COLUMN IF NOT EXISTS "fecha_egreso" DATE;

-- 4. Seed inicial de tipos de documento (administrables desde Configuración de Usuarios)
INSERT INTO "tbl_tipo_documento_usuario" (
    "codigo", "nombre", "etapa", "obligatorio", "permite_multiples",
    "requiere_fecha", "vigencia_meses", "prioridad_alerta", "activo", "orden"
) VALUES
    -- ETAPA: INGRESO (documentos de vinculación)
    ('contrato_firmado', 'Contrato firmado', 'INGRESO', true, false, true, NULL, 'alta', true, 10),
    ('reglamento_interno', 'Reglamento interno de trabajo firmado', 'INGRESO', true, false, false, NULL, 'alta', true, 20),
    ('entrega_epp', 'Firma entrega de elementos de protección (EPP)', 'INGRESO', true, false, false, NULL, 'alta', true, 30),
    ('induccion_sst', 'Inducción SST', 'INGRESO', true, false, true, NULL, 'alta', true, 40),
    ('induccion_puesto_trabajo', 'Inducción puesto de trabajo', 'INGRESO', true, false, true, NULL, 'media', true, 50),
    ('examen_medico_ingreso', 'Examen médico de ingreso', 'INGRESO', true, false, true, NULL, 'alta', true, 60),
    ('afiliacion_eps', 'Afiliación a EPS', 'INGRESO', true, false, true, NULL, 'alta', true, 70),
    ('afiliacion_afp', 'Afiliación a AFP', 'INGRESO', true, false, true, NULL, 'alta', true, 80),
    ('afiliacion_caja_compensacion', 'Afiliación a Caja de Compensación', 'INGRESO', true, false, true, NULL, 'alta', true, 90),
    ('afiliacion_arl', 'Afiliación a ARL', 'INGRESO', true, false, true, NULL, 'alta', true, 100),
    ('afiliacion_beneficiarios', 'Afiliación a beneficiarios', 'INGRESO', false, false, false, NULL, 'media', true, 110),
    ('cedula_delantero', 'Cédula lado delantero', 'INGRESO', true, false, false, NULL, 'alta', true, 120),
    ('cedula_trasero', 'Cédula lado trasero', 'INGRESO', true, false, false, NULL, 'alta', true, 130),
    ('antecedentes_policia', 'Antecedentes Policía', 'INGRESO', true, false, true, NULL, 'alta', true, 140),
    ('antecedentes_procuraduria', 'Antecedentes Procuraduría', 'INGRESO', true, false, true, NULL, 'alta', true, 150),
    ('antecedentes_contraloria', 'Antecedentes Contraloría', 'INGRESO', true, false, true, NULL, 'alta', true, 160),
    ('carnet', 'Carnet', 'INGRESO', true, false, false, NULL, 'media', true, 170),
    ('foto', 'Foto', 'INGRESO', true, false, false, NULL, 'media', true, 180),
    ('socializacion_politica', 'Socialización de política', 'INGRESO', true, false, false, NULL, 'media', true, 190),
    ('consentimiento_informado', 'Consentimiento informado', 'INGRESO', true, false, false, NULL, 'alta', true, 200),

    -- ETAPA: VIGENCIA (periódicos, anuales, semestrales, trimestrales, mensuales y eventuales con historial)
    ('examen_medico_periodico', 'Examen médico periódico', 'VIGENCIA', true, true, true, 12, 'alta', true, 210),
    ('planilla_salud', 'Planilla de salud (mensual)', 'VIGENCIA', false, true, true, 1, 'media', true, 220),
    ('dotaciones', 'Dotaciones (cada 3 meses)', 'VIGENCIA', false, true, true, 3, 'media', true, 230),
    ('prima_servicios', 'Prima de servicios (semestral)', 'VIGENCIA', false, true, true, 6, 'media', true, 240),
    ('cesantias', 'Cesantías (anual)', 'VIGENCIA', false, true, true, 12, 'media', true, 250),
    ('certificado_vacaciones', 'Certificado de vacaciones (anual)', 'VIGENCIA', false, true, true, 12, 'baja', true, 260),
    ('certificado_laboral', 'Certificado laboral', 'VIGENCIA', false, true, true, NULL, 'baja', true, 270),
    ('otrosi', 'Otrosí', 'VIGENCIA', false, true, true, NULL, 'baja', true, 280),
    ('prorrogas', 'Prórrogas', 'VIGENCIA', false, true, true, NULL, 'media', true, 290),
    ('previo_aviso', 'Previo aviso', 'VIGENCIA', false, true, true, NULL, 'media', true, 300),
    ('acuerdo_medios_tecnologicos', 'Acuerdo de medios tecnológicos', 'VIGENCIA', false, false, true, NULL, 'baja', true, 310),
    ('politica_tratamiento_datos', 'Política de tratamiento de datos', 'VIGENCIA', false, false, true, NULL, 'media', true, 320),

    -- ETAPA: EGRESO (solo visible y exigible cuando el usuario se inactiva o tiene fecha de egreso)
    ('examen_medico_egreso', 'Examen médico de egreso', 'EGRESO', true, false, true, NULL, 'alta', true, 410),
    ('certificado_caja_egreso', 'Certificado Caja de Compensación (Egreso)', 'EGRESO', true, false, true, NULL, 'media', true, 420),
    ('certificado_cesantias_egreso', 'Certificado de Cesantías (Egreso)', 'EGRESO', true, false, true, NULL, 'alta', true, 430),
    ('certificado_laboral_egreso', 'Certificado Laboral (Egreso)', 'EGRESO', true, false, true, NULL, 'media', true, 440),
    ('paz_y_salvo', 'Paz y salvo', 'EGRESO', true, false, true, NULL, 'alta', true, 450),
    ('carta_renuncia', 'Carta de renuncia', 'EGRESO', true, false, true, NULL, 'alta', true, 460)
ON CONFLICT ("codigo") DO NOTHING;

-- 5. Migración de datos existentes sin pérdida antes de eliminar las columnas heredadas
DO $$
DECLARE
    v_tipo_eps INTEGER;
    v_tipo_arl INTEGER;
    v_tipo_contrato INTEGER;
    v_tipo_reglamento INTEGER;
    v_tipo_epp INTEGER;
    v_tipo_sst INTEGER;
    v_tipo_puesto INTEGER;
    v_tipo_beneficiarios INTEGER;
BEGIN
    SELECT id_tipo_documento INTO v_tipo_eps FROM tbl_tipo_documento_usuario WHERE codigo = 'afiliacion_eps';
    SELECT id_tipo_documento INTO v_tipo_arl FROM tbl_tipo_documento_usuario WHERE codigo = 'afiliacion_arl';
    SELECT id_tipo_documento INTO v_tipo_contrato FROM tbl_tipo_documento_usuario WHERE codigo = 'contrato_firmado';
    SELECT id_tipo_documento INTO v_tipo_reglamento FROM tbl_tipo_documento_usuario WHERE codigo = 'reglamento_interno';
    SELECT id_tipo_documento INTO v_tipo_epp FROM tbl_tipo_documento_usuario WHERE codigo = 'entrega_epp';
    SELECT id_tipo_documento INTO v_tipo_sst FROM tbl_tipo_documento_usuario WHERE codigo = 'induccion_sst';
    SELECT id_tipo_documento INTO v_tipo_puesto FROM tbl_tipo_documento_usuario WHERE codigo = 'induccion_puesto_trabajo';
    SELECT id_tipo_documento INTO v_tipo_beneficiarios FROM tbl_tipo_documento_usuario WHERE codigo = 'afiliacion_beneficiarios';

    -- Migrar eps_fecha_ingreso si la columna existe
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'eps_fecha_ingreso'
    ) AND v_tipo_eps IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, fecha_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, u.eps_fecha_ingreso, ''Fecha migrada desde ficha anterior (pendiente adjuntar soporte)'', true
             FROM usuarios u
             WHERE u.eps_fecha_ingreso IS NOT NULL
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_eps, v_tipo_eps
        );
    END IF;

    -- Migrar arl_fecha_ingreso si la columna existe
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'arl_fecha_ingreso'
    ) AND v_tipo_arl IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, fecha_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, u.arl_fecha_ingreso, ''Fecha migrada desde ficha anterior (pendiente adjuntar soporte)'', true
             FROM usuarios u
             WHERE u.arl_fecha_ingreso IS NOT NULL
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_arl, v_tipo_arl
        );
    END IF;

    -- Migrar los 6 checkboxes heredados que estaban en TRUE (conserva trazabilidad, pendiente subir PDF)
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'firma_contrato'
    ) AND v_tipo_contrato IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, ''Migrado desde checklist anterior (pendiente adjuntar soporte PDF)'', true
             FROM usuarios u
             WHERE u.firma_contrato = true
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_contrato, v_tipo_contrato
        );
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'firma_reglamento_interno_trabajo'
    ) AND v_tipo_reglamento IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, ''Migrado desde checklist anterior (pendiente adjuntar soporte PDF)'', true
             FROM usuarios u
             WHERE u.firma_reglamento_interno_trabajo = true
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_reglamento, v_tipo_reglamento
        );
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'firma_elementos_proteccion'
    ) AND v_tipo_epp IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, ''Migrado desde checklist anterior (pendiente adjuntar soporte PDF)'', true
             FROM usuarios u
             WHERE u.firma_elementos_proteccion = true
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_epp, v_tipo_epp
        );
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'induccion_sst'
    ) AND v_tipo_sst IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, ''Migrado desde checklist anterior (pendiente adjuntar soporte PDF)'', true
             FROM usuarios u
             WHERE u.induccion_sst = true
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_sst, v_tipo_sst
        );
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'induccion_puesto_trabajo'
    ) AND v_tipo_puesto IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, ''Migrado desde checklist anterior (pendiente adjuntar soporte PDF)'', true
             FROM usuarios u
             WHERE u.induccion_puesto_trabajo = true
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_puesto, v_tipo_puesto
        );
    END IF;

    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'usuarios' AND column_name = 'afiliacion_a_beneficiarios'
    ) AND v_tipo_beneficiarios IS NOT NULL THEN
        EXECUTE format(
            'INSERT INTO tbl_usuario_documentos (id_usuarios, id_tipo_documento, observaciones, es_vigente)
             SELECT u.id_usuarios, %s, ''Migrado desde checklist anterior (pendiente adjuntar soporte PDF)'', true
             FROM usuarios u
             WHERE u.afiliacion_a_beneficiarios = true
               AND NOT EXISTS (
                   SELECT 1 FROM tbl_usuario_documentos d
                   WHERE d.id_usuarios = u.id_usuarios AND d.id_tipo_documento = %s
               )',
            v_tipo_beneficiarios, v_tipo_beneficiarios
        );
    END IF;
END $$;

-- 6. Limpiar las 8 columnas heredadas de usuarios una vez migrados los datos
ALTER TABLE "usuarios"
    DROP COLUMN IF EXISTS "arl_fecha_ingreso",
    DROP COLUMN IF EXISTS "eps_fecha_ingreso",
    DROP COLUMN IF EXISTS "induccion_sst",
    DROP COLUMN IF EXISTS "induccion_puesto_trabajo",
    DROP COLUMN IF EXISTS "afiliacion_a_beneficiarios",
    DROP COLUMN IF EXISTS "firma_reglamento_interno_trabajo",
    DROP COLUMN IF EXISTS "firma_elementos_proteccion",
    DROP COLUMN IF EXISTS "firma_contrato";
