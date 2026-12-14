export type EtapaExpediente = "INGRESO" | "VIGENCIA" | "EGRESO";

export interface CategoriaExpedienteMeta {
  id: string;
  titulo: string;
  descripcion: string;
  orden: number;
}

const CATEGORIAS_INGRESO: Record<string, CategoriaExpedienteMeta> = {
  identificacion: {
    id: "identificacion",
    titulo: "Identificación y Perfil",
    descripcion: "Documento de identidad (ambas caras), fotografía y carnet corporativo",
    orden: 1,
  },
  afiliaciones: {
    id: "afiliaciones",
    titulo: "Seguridad Social y Afiliaciones",
    descripcion: "Certificados de afiliación a EPS, ARL, AFP, Caja de Compensación y beneficiarios",
    orden: 2,
  },
  contratacion_sst: {
    id: "contratacion_sst",
    titulo: "Contratación, SST y Examen de Ingreso",
    descripcion: "Contrato, reglamento, entrega de EPP, inducciones, examen médico y políticas iniciales",
    orden: 3,
  },
  antecedentes: {
    id: "antecedentes",
    titulo: "Antecedentes Disciplinarios y Judiciales",
    descripcion: "Certificados de Policía, Procuraduría y Contraloría",
    orden: 4,
  },
  otros_ingreso: {
    id: "otros_ingreso",
    titulo: "Otros Documentos de Vinculación",
    descripcion: "Requisitos adicionales configurados para el ingreso",
    orden: 5,
  },
};

const CATEGORIAS_VIGENCIA: Record<string, CategoriaExpedienteMeta> = {
  salud_periodicos: {
    id: "salud_periodicos",
    titulo: "Salud Ocupacional, Seguridad Social y Dotación",
    descripcion: "Exámenes médicos periódicos, planillas mensuales de salud y entregas trimestrales de dotación",
    orden: 1,
  },
  prestaciones_anuales: {
    id: "prestaciones_anuales",
    titulo: "Prestaciones Sociales y Vacaciones",
    descripcion: "Historial semestral de primas y anual de cesantías y vacaciones",
    orden: 2,
  },
  contractuales_politicas: {
    id: "contractuales_politicas",
    titulo: "Novedades Contractuales, Certificados y Políticas",
    descripcion: "Otrosí, prórrogas, previo aviso, certificados laborales y acuerdos vigentes",
    orden: 3,
  },
};

const CATEGORIAS_EGRESO: Record<string, CategoriaExpedienteMeta> = {
  retiro_paz_salvo: {
    id: "retiro_paz_salvo",
    titulo: "Soportes de Retiro y Paz y Salvo",
    descripcion: "Carta de renuncia o terminación, paz y salvo y examen médico ocupacional de egreso",
    orden: 1,
  },
  certificados_salida: {
    id: "certificados_salida",
    titulo: "Certificados de Salida",
    descripcion: "Certificados entregados al trabajador al finalizar el vínculo laboral",
    orden: 2,
  },
};

export function obtenerCategoriaDocumento(
  codigo: string,
  etapa: EtapaExpediente
): CategoriaExpedienteMeta {
  const cod = (codigo || "").toLowerCase();

  if (etapa === "INGRESO") {
    if (cod.startsWith("cedula") || cod === "foto" || cod === "carnet") {
      return CATEGORIAS_INGRESO.identificacion;
    }
    if (cod.startsWith("afiliacion_")) {
      return CATEGORIAS_INGRESO.afiliaciones;
    }
    if (cod.startsWith("antecedentes_")) {
      return CATEGORIAS_INGRESO.antecedentes;
    }
    if (
      cod.includes("contrato") ||
      cod.includes("reglamento") ||
      cod.includes("epp") ||
      cod.startsWith("induccion_") ||
      cod.includes("examen_medico") ||
      cod.includes("socializacion") ||
      cod.includes("consentimiento")
    ) {
      return CATEGORIAS_INGRESO.contratacion_sst;
    }
    return CATEGORIAS_INGRESO.otros_ingreso;
  }

  if (etapa === "VIGENCIA") {
    if (
      cod.includes("examen_medico") ||
      cod.includes("planilla") ||
      cod.includes("dotacion")
    ) {
      return CATEGORIAS_VIGENCIA.salud_periodicos;
    }
    if (
      cod.includes("prima") ||
      cod.includes("cesantias") ||
      cod.includes("vacaciones")
    ) {
      return CATEGORIAS_VIGENCIA.prestaciones_anuales;
    }
    return CATEGORIAS_VIGENCIA.contractuales_politicas;
  }

  // EGRESO
  if (
    cod.includes("carta") ||
    cod.includes("paz_y_salvo") ||
    cod.includes("examen_medico")
  ) {
    return CATEGORIAS_EGRESO.retiro_paz_salvo;
  }
  return CATEGORIAS_EGRESO.certificados_salida;
}

export function agruparPorCategoria<T extends { codigo: string; etapa: EtapaExpediente }>(
  items: T[]
): Array<{ categoria: CategoriaExpedienteMeta; items: T[] }> {
  const mapa = new Map<string, { categoria: CategoriaExpedienteMeta; items: T[] }>();

  for (const item of items) {
    const cat = obtenerCategoriaDocumento(item.codigo, item.etapa);
    if (!mapa.has(cat.id)) {
      mapa.set(cat.id, { categoria: cat, items: [] });
    }
    mapa.get(cat.id)!.items.push(item);
  }

  return Array.from(mapa.values()).sort((a, b) => a.categoria.orden - b.categoria.orden);
}

export function formatearTamanoArchivo(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatearPeriodicidad(meses: number | null | undefined): string {
  if (!meses || meses <= 0) return "";
  if (meses === 1) return "Mensual";
  if (meses === 3) return "Trimestral (3m)";
  if (meses === 6) return "Semestral (6m)";
  if (meses === 12) return "Anual (12m)";
  return `Cada ${meses} meses`;
}

export function sugerenciaPeriodo(meses: number | null | undefined): string {
  const year = new Date().getFullYear();
  if (meses === 1) return `Ej. ${year}-01, ${year}-12 o Diciembre ${year}`;
  if (meses === 3) return `Ej. ${year}-T1, ${year}-T2 o Trimestre 1 ${year}`;
  if (meses === 6) return `Ej. ${year}-S1 (Junio) o ${year}-S2 (Diciembre)`;
  if (meses === 12) return `Ej. ${year}`;
  return `Ej. ${year}, Prórroga #1, Otrosí #2...`;
}
