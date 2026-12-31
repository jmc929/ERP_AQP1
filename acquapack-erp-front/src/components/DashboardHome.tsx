import { useEffect, useState, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Factory,
  AlertTriangle,
  ShieldCheck,
  Timer,
  CheckSquare,
  TrendingUp,
  ShoppingCart,
  Receipt,
  Wallet,
  Package,
  RefreshCw,
  Clock,
  ArrowRight,
  Plus,
  Users,
  BarChart3,
  Loader2,
  CalendarDays,
} from "lucide-react";
import { es } from "date-fns/locale";
import type { DateRange } from "react-day-picker";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import UsuarioAlertasCard from "@/components/UsuarioAlertasCard";
import { API_BASE_URL } from "@/config/api";
import { usePermisos } from "@/hooks/use-permisos";

interface ProduccionTipoMaquina {
  id_tipo_maquina: number;
  tipo_maquina: string;
  registros_hoy: number;
  kilos_hoy: number;
  metros_hoy: number;
  registros_mes: number;
  kilos_mes: number;
  metros_mes: number;
}

interface ProduccionMaquina {
  id_maquina: number;
  maquina: string;
  id_tipo_maquina: number | null;
  tipo_maquina: string;
  registros_hoy: number;
  kilos_hoy: number;
  metros_hoy: number;
  registros_mes: number;
  kilos_mes: number;
  metros_mes: number;
}

interface ProduccionDia {
  fecha: string;
  registros: number;
  kilos: number;
  metros: number;
}

interface ProduccionDiaDetalle {
  fecha: string;
  id_turno?: number | null;
  id_maquina: number | null;
  id_tipo_maquina: number | null;
  registros: number;
  kilos: number;
  metros: number;
}

interface TurnoDisponible {
  id_turno: number;
  nombre: string;
  horario: string | null;
  es_actual: boolean;
  fecha_jornada: string;
}

interface ProduccionVistaTurno {
  id_turno: number;
  nombre_turno: string;
  es_actual: boolean;
  fecha_jornada: string;
  registros_hoy: number;
  kilos_hoy: number;
  metros_hoy: number;
  registros_mes: number;
  kilos_mes: number;
  metros_mes: number;
  paros_hoy: number;
  paros_mes: number;
  por_tipo_maquina: ProduccionTipoMaquina[];
  por_maquina: ProduccionMaquina[];
  ultimos_7_dias: ProduccionDia[];
  ultimos_7_dias_detalle: ProduccionDiaDetalle[];
}

interface BloquesAutorizados {
  produccion: boolean;
  paros: boolean;
  usuarios: boolean;
  tareas: boolean;
  nomina: boolean;
  ventas: boolean;
  compras: boolean;
  cajas: boolean;
  inventario: boolean;
}

interface DashboardKpis {
  fecha_hoy: string;
  fecha_turno_hoy: string;
  fecha_consultada?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
  es_rango?: boolean;
  dias_rango?: number;
  es_fecha_personalizada?: boolean;
  inicio_mes: string;
  bloques_autorizados?: BloquesAutorizados;
  turno_actual: {
    id_turno: number;
    nombre: string;
    horario: string | null;
    fecha_turno: string;
  } | null;
  turnos_disponibles?: TurnoDisponible[];
  produccion: {
    registros_hoy: number;
    kilos_hoy: number;
    metros_hoy: number;
    registros_mes: number;
    kilos_mes: number;
    metros_mes: number;
    paros_hoy: number;
    paros_mes: number;
    por_tipo_maquina: ProduccionTipoMaquina[];
    por_maquina?: ProduccionMaquina[];
    ultimos_7_dias: ProduccionDia[];
    ultimos_7_dias_detalle?: ProduccionDiaDetalle[];
    por_turno?: Record<string, ProduccionVistaTurno>;
  } | null;
  usuarios: {
    total_activos: number;
    con_alertas: number;
    alertas_alta: number;
    alertas_media: number;
    alertas: any[];
  } | null;
  tareas: {
    pendientes: number;
    en_proceso: number;
    terminadas: number;
    activas_total: number;
    mis_activas: number;
  } | null;
  nomina: {
    cantidad_mes: number;
    total_pagado_mes: number;
  } | null;
  comercial: {
    ventas_cantidad_mes: number | null;
    ventas_total_mes: number | null;
    compras_cantidad_mes: number | null;
    compras_total_mes: number | null;
  } | null;
  cajas: {
    cantidad_activas: number;
    saldo_total: number;
  } | null;
  inventario: {
    productos_activos: number;
    stock_bajo: number;
  } | null;
}

const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

const formatearMoneda = (valor: number) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor || 0);

const formatearNumero = (valor: number, decimales = 0) =>
  new Intl.NumberFormat("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  }).format(valor || 0);

const formatearDiaCorto = (iso: string) => {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  const mes = MESES_CORTOS[Number(match[2]) - 1] || match[2];
  return `${Number(match[3])} ${mes}`;
};

const isoADateLocal = (iso: string): Date => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
};

const dateLocalAIso = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const restarDiasLocalISO = (iso: string, dias: number): string => {
  const dt = isoADateLocal(iso);
  dt.setDate(dt.getDate() - dias);
  return dateLocalAIso(dt);
};

const obtenerNombreUsuario = (): string => {
  try {
    const raw = localStorage.getItem("usuario");
    if (!raw) return "";
    const parsed = JSON.parse(raw);
    return parsed?.nombre || "";
  } catch {
    return "";
  }
};

const PRODUCCION_VACIA = {
  registros_hoy: 0,
  kilos_hoy: 0,
  metros_hoy: 0,
  registros_mes: 0,
  kilos_mes: 0,
  metros_mes: 0,
  paros_hoy: 0,
  paros_mes: 0,
  por_tipo_maquina: [] as ProduccionTipoMaquina[],
  por_maquina: [] as ProduccionMaquina[],
  ultimos_7_dias: [] as ProduccionDia[],
  ultimos_7_dias_detalle: [] as ProduccionDiaDetalle[],
  por_turno: {} as Record<string, ProduccionVistaTurno>,
};

interface SelectorFiltroMaquinaProps {
  value: string;
  onChange: (value: string) => void;
  tiposMaquina: ProduccionTipoMaquina[];
  maquinas: ProduccionMaquina[];
  compact?: boolean;
  ariaLabel?: string;
}

const SelectorFiltroMaquina = ({
  value,
  onChange,
  tiposMaquina,
  maquinas,
  compact = false,
  ariaLabel = "Filtrar por máquina",
}: SelectorFiltroMaquinaProps) => (
  <div
    role="presentation"
    onClick={(e) => e.stopPropagation()}
    onPointerDown={(e) => e.stopPropagation()}
    onKeyDown={(e) => e.stopPropagation()}
  >
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger
        aria-label={ariaLabel}
        className={
          compact
            ? "h-6 text-[11px] px-2 py-0 gap-1 w-auto min-w-[106px] max-w-[162px] bg-muted/60 hover:bg-muted border-border/70 font-medium"
            : "h-7 text-xs px-2.5 py-0 gap-1.5 w-auto min-w-[140px] max-w-[205px] bg-background font-medium"
        }
      >
        <SelectValue placeholder="Todas" />
      </SelectTrigger>
      <SelectContent
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <SelectItem value="all" className="text-xs">
          {compact ? "Todas" : "Todas las máquinas"}
        </SelectItem>

        {tiposMaquina.length > 0 && (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel className="py-1 pl-2 pr-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Por tipo de máquina
              </SelectLabel>
              {tiposMaquina.map((tm) => (
                <SelectItem
                  key={`tipo:${tm.id_tipo_maquina}`}
                  value={`tipo:${tm.id_tipo_maquina}`}
                  className="text-xs"
                >
                  {tm.tipo_maquina}
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        )}

        {maquinas.length > 0 && (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel className="py-1 pl-2 pr-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Por máquina
              </SelectLabel>
              {maquinas.map((m) => (
                <SelectItem
                  key={`maq:${m.id_maquina}`}
                  value={`maq:${m.id_maquina}`}
                  className="text-xs"
                >
                  {m.maquina}
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        )}
      </SelectContent>
    </Select>
  </div>
);

const DashboardHome = () => {
  const navigate = useNavigate();
  const { tienePermiso, puedeAccederRuta } = usePermisos();
  const [kpis, setKpis] = useState<DashboardKpis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metricaGrafica, setMetricaGrafica] = useState<"kilos" | "metros">("kilos");
  const [filtroMaquinaHoy, setFiltroMaquinaHoy] = useState<string>("all");
  const [filtroMaquina7Dias, setFiltroMaquina7Dias] = useState<string>("all");
  const [turnoSeleccionado, setTurnoSeleccionado] = useState<string>("");
  const [rangoSeleccionado, setRangoSeleccionado] = useState<{
    desde: string;
    hasta: string;
  } | null>(null);
  const [rangoBorrador, setRangoBorrador] = useState<DateRange | undefined>(undefined);
  const [calendarioAbierto, setCalendarioAbierto] = useState(false);
  const turnoInicializadoRef = useRef(false);

  const nombreUsuario = obtenerNombreUsuario();

  const cargarKpis = useCallback(
    async (rangoOverride?: { desde: string; hasta: string } | null) => {
      try {
        setLoading(true);
        setError(null);
        const rangoParaConsultar =
          rangoOverride !== undefined ? rangoOverride : rangoSeleccionado;
        let query = "";
        if (rangoParaConsultar) {
          if (rangoParaConsultar.desde === rangoParaConsultar.hasta) {
            query = `?fecha=${encodeURIComponent(rangoParaConsultar.desde)}`;
          } else {
            query = `?fecha_desde=${encodeURIComponent(rangoParaConsultar.desde)}&fecha_hasta=${encodeURIComponent(rangoParaConsultar.hasta)}`;
          }
        }
        const res = await fetch(`${API_BASE_URL}/api/dashboard/kpis${query}`);
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.message || "No se pudieron cargar los KPIs");
        }
        const nuevosKpis: DashboardKpis = data.kpis;
        setKpis(nuevosKpis);

        if (!turnoInicializadoRef.current) {
          turnoInicializadoRef.current = true;
          setTurnoSeleccionado(
            nuevosKpis.turno_actual ? String(nuevosKpis.turno_actual.id_turno) : "all"
          );
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al cargar el panel de inicio");
      } finally {
        setLoading(false);
      }
    },
    [rangoSeleccionado]
  );

  const aplicarRangoFechas = (desdeISO: string, hastaISO: string) => {
    if (!kpis) return;
    const d1 = desdeISO <= hastaISO ? desdeISO : hastaISO;
    const d2 = desdeISO <= hastaISO ? hastaISO : desdeISO;
    const esHoyOperativo = d1 === kpis.fecha_turno_hoy && d2 === kpis.fecha_turno_hoy;
    const valorGuardar = esHoyOperativo ? null : { desde: d1, hasta: d2 };
    setRangoSeleccionado(valorGuardar);
    setCalendarioAbierto(false);
    void cargarKpis(valorGuardar);
  };

  const handleAbrirCalendario = (open: boolean) => {
    if (open && kpis) {
      const fDesde = kpis.fecha_desde || kpis.fecha_consultada || kpis.fecha_turno_hoy;
      const fHasta = kpis.fecha_hasta || kpis.fecha_consultada || kpis.fecha_turno_hoy;
      setRangoBorrador({
        from: isoADateLocal(fDesde),
        to: isoADateLocal(fHasta),
      });
    }
    setCalendarioAbierto(open);
  };

  const handleAplicarBorrador = () => {
    if (!rangoBorrador?.from) return;
    const desdeISO = dateLocalAIso(rangoBorrador.from);
    const hastaISO = rangoBorrador.to ? dateLocalAIso(rangoBorrador.to) : desdeISO;
    aplicarRangoFechas(desdeISO, hastaISO);
  };

  const handleVolverAHoy = () => {
    setRangoSeleccionado(null);
    if (kpis?.turno_actual) {
      setTurnoSeleccionado(String(kpis.turno_actual.id_turno));
    }
    setCalendarioAbierto(false);
    void cargarKpis(null);
  };

  useEffect(() => {
    void cargarKpis();
  }, [cargarKpis]);

  const fechaLegible = new Date().toLocaleDateString("es-CO", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  if (loading && !kpis) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm">Cargando indicadores de ACQUAPACK S.A.S. ERP...</p>
      </div>
    );
  }

  if (error && !kpis) {
    return (
      <Card className="max-w-lg mx-auto mt-10">
        <CardContent className="p-6 text-center space-y-4">
          <AlertTriangle className="h-10 w-10 text-amber-500 mx-auto" />
          <div>
            <h3 className="font-semibold text-lg">No se pudieron cargar los KPIs</h3>
            <p className="text-sm text-muted-foreground mt-1">{error}</p>
          </div>
          <Button onClick={() => cargarKpis()} variant="outline" size="sm">
            <RefreshCw className="h-4 w-4 mr-2" />
            Reintentar
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!kpis) return null;

  const aut: BloquesAutorizados = kpis.bloques_autorizados || {
    produccion: Boolean(kpis.produccion),
    paros: Boolean(kpis.produccion),
    usuarios: Boolean(kpis.usuarios),
    tareas: Boolean(kpis.tareas),
    nomina: Boolean(kpis.nomina),
    ventas: Boolean(kpis.comercial && kpis.comercial.ventas_total_mes !== null),
    compras: Boolean(kpis.comercial && kpis.comercial.compras_total_mes !== null),
    cajas: Boolean(kpis.cajas),
    inventario: Boolean(kpis.inventario),
  };

  const mostrarControlesJornada = aut.produccion || aut.paros;
  const mostrarSelectorFechas =
    aut.produccion || aut.paros || aut.ventas || aut.compras || aut.nomina;
  const prodBase = kpis.produccion || PRODUCCION_VACIA;

  const fechaConsultadaActiva = kpis.fecha_consultada || kpis.fecha_turno_hoy;
  const fechaDesdeActiva = kpis.fecha_desde || fechaConsultadaActiva;
  const fechaHastaActiva = kpis.fecha_hasta || fechaConsultadaActiva;
  const esRangoActivo = Boolean(kpis.es_rango || fechaDesdeActiva < fechaHastaActiva);
  const diasRangoActivos = kpis.dias_rango || 1;
  const esDiaPersonalizado = Boolean(
    kpis.es_fecha_personalizada ||
      esRangoActivo ||
      (rangoSeleccionado &&
        (rangoSeleccionado.desde !== kpis.fecha_turno_hoy ||
          rangoSeleccionado.hasta !== kpis.fecha_turno_hoy))
  );
  const etiquetaRangoCorto = `${formatearDiaCorto(fechaDesdeActiva)} – ${formatearDiaCorto(fechaHastaActiva)}`;
  const ayerOperativoISO = restarDiasLocalISO(kpis.fecha_turno_hoy, 1);
  const hace6DiasHoyISO = restarDiasLocalISO(kpis.fecha_turno_hoy, 6);
  const hace29DiasHoyISO = restarDiasLocalISO(kpis.fecha_turno_hoy, 29);
  const inicioMesHoyISO = `${kpis.fecha_turno_hoy.slice(0, 7)}-01`;

  const turnosDisponibles: TurnoDisponible[] =
    kpis.turnos_disponibles && kpis.turnos_disponibles.length > 0
      ? kpis.turnos_disponibles
      : kpis.turno_actual
        ? [
            {
              id_turno: kpis.turno_actual.id_turno,
              nombre: kpis.turno_actual.nombre,
              horario: kpis.turno_actual.horario,
              es_actual: true,
              fecha_jornada: kpis.fecha_turno_hoy,
            },
          ]
        : [];

  const turnoEfectivo =
    turnoSeleccionado ||
    (kpis.turno_actual ? String(kpis.turno_actual.id_turno) : "all");

  const vistaTurnoEspecifico =
    turnoEfectivo !== "all" ? prodBase.por_turno?.[turnoEfectivo] : undefined;

  const vistaProduccion = vistaTurnoEspecifico || prodBase;
  const fechaJornadaVista = vistaTurnoEspecifico
    ? vistaTurnoEspecifico.fecha_jornada
    : fechaConsultadaActiva;

  const esVistaTurnoActual = Boolean(
    !esDiaPersonalizado &&
      (vistaTurnoEspecifico
        ? vistaTurnoEspecifico.es_actual
        : kpis.turno_actual && turnoEfectivo === String(kpis.turno_actual.id_turno))
  );

  const etiquetaTurnoVista = vistaTurnoEspecifico
    ? `Turno ${vistaTurnoEspecifico.nombre_turno}`
    : turnoEfectivo === "all"
      ? "Todos los turnos"
      : kpis.turno_actual
        ? `Turno ${kpis.turno_actual.nombre}`
        : "Todos los turnos";

  const tiposMaquina = vistaProduccion.por_tipo_maquina || [];
  const listaMaquinas = vistaProduccion.por_maquina || [];
  const detalle7Dias = vistaProduccion.ultimos_7_dias_detalle || [];

  const resumenProduccionHoy = (() => {
    if (filtroMaquinaHoy.startsWith("tipo:")) {
      const idTipo = Number(filtroMaquinaHoy.slice(5));
      const encontrado = tiposMaquina.find((t) => Number(t.id_tipo_maquina) === idTipo);
      return (
        encontrado || {
          registros_hoy: 0,
          kilos_hoy: 0,
          metros_hoy: 0,
          registros_mes: 0,
          kilos_mes: 0,
          metros_mes: 0,
        }
      );
    }
    if (filtroMaquinaHoy.startsWith("maq:")) {
      const idMaq = Number(filtroMaquinaHoy.slice(4));
      const encontrada = listaMaquinas.find((m) => Number(m.id_maquina) === idMaq);
      return (
        encontrada || {
          registros_hoy: 0,
          kilos_hoy: 0,
          metros_hoy: 0,
          registros_mes: 0,
          kilos_mes: 0,
          metros_mes: 0,
        }
      );
    }
    return {
      registros_hoy: vistaProduccion.registros_hoy,
      kilos_hoy: vistaProduccion.kilos_hoy,
      metros_hoy: vistaProduccion.metros_hoy,
      registros_mes: vistaProduccion.registros_mes,
      kilos_mes: vistaProduccion.kilos_mes,
      metros_mes: vistaProduccion.metros_mes,
    };
  })();

  const calcularSerie7Dias = (
    filtro: string,
    serieBase = vistaProduccion.ultimos_7_dias,
    detallesBase = detalle7Dias
  ) => {
    if (filtro === "all") {
      return serieBase;
    }
    const esTipo = filtro.startsWith("tipo:");
    const idBuscado = Number(filtro.slice(esTipo ? 5 : 4));

    return serieBase.map((diaBase) => {
      let kilos = 0;
      let metros = 0;
      let registros = 0;
      for (const item of detallesBase) {
        if (item.fecha !== diaBase.fecha) continue;
        const coincide = esTipo
          ? Number(item.id_tipo_maquina) === idBuscado
          : Number(item.id_maquina) === idBuscado;
        if (coincide) {
          kilos += item.kilos || 0;
          metros += item.metros || 0;
          registros += item.registros || 0;
        }
      }
      return {
        fecha: diaBase.fecha,
        registros,
        kilos: Math.round(kilos * 100) / 100,
        metros: Math.round(metros * 100) / 100,
      };
    });
  };

  const handleCambioFiltro7Dias = (nuevoFiltro: string) => {
    setFiltroMaquina7Dias(nuevoFiltro);
    const serie = calcularSerie7Dias(nuevoFiltro);
    const sumaKilos = serie.reduce((acc, d) => acc + d.kilos, 0);
    const sumaMetros = serie.reduce((acc, d) => acc + d.metros, 0);
    if (metricaGrafica === "kilos" && sumaKilos === 0 && sumaMetros > 0) {
      setMetricaGrafica("metros");
    } else if (metricaGrafica === "metros" && sumaMetros === 0 && sumaKilos > 0) {
      setMetricaGrafica("kilos");
    }
  };

  const datosGrafica = calcularSerie7Dias(filtroMaquina7Dias).map((d) => ({
    ...d,
    etiqueta: formatearDiaCorto(d.fecha),
  }));

  const maxPorMaquina = Math.max(
    ...tiposMaquina.map((m) =>
      metricaGrafica === "kilos" ? m.kilos_mes : m.metros_mes
    ),
    1
  );

  const stockBajo =
    aut.inventario && kpis.inventario ? kpis.inventario.stock_bajo : 0;

  const accesosRapidos = [
    {
      label: "Agregar Producción",
      icon: Plus,
      path: "/dashboard/produccion/agregar",
    },
    {
      label: "Hacer Nómina",
      icon: Receipt,
      path: "/dashboard/nomina/hacer-nomina",
    },
    {
      label: "Ver Usuarios",
      icon: Users,
      path: "/dashboard/usuarios/ver-usuarios",
    },
    {
      label: "Ingresar Factura",
      icon: ShoppingCart,
      path: "/dashboard/compras/ingresar-factura",
    },
    {
      label: "Venta de Producto",
      icon: TrendingUp,
      path: "/dashboard/ventas/venta-producto",
    },
    {
      label: "Catálogo / Stock",
      icon: Package,
      path: "/dashboard/productos/catalogo-general",
      badge: stockBajo > 0 ? `${stockBajo} bajo` : undefined,
    },
  ].filter((item) => puedeAccederRuta(item.path));

  const tarjetasKpi: React.ReactNode[] = [];

  // 1. KPI Producción
  if (aut.produccion && kpis.produccion) {
    const destinoProd = tienePermiso("produccion.ver")
      ? "/dashboard/produccion/ver"
      : tienePermiso("produccion.informes")
        ? "/dashboard/produccion/informes"
        : "/dashboard/produccion/corregir";

    tarjetasKpi.push(
      <Card
        key="kpi-produccion"
        onClick={() => navigate(destinoProd)}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {esRangoActivo
                    ? `Producción (${etiquetaRangoCorto})`
                    : fechaJornadaVista === kpis.fecha_turno_hoy
                      ? "Producción Hoy"
                      : `Producción (${formatearDiaCorto(fechaJornadaVista)})`}
                </p>
                <SelectorFiltroMaquina
                  value={filtroMaquinaHoy}
                  onChange={setFiltroMaquinaHoy}
                  tiposMaquina={tiposMaquina}
                  maquinas={listaMaquinas}
                  compact
                  ariaLabel="Filtrar Producción por máquina"
                />
              </div>
              <p className="text-2xl font-bold text-foreground">
                {formatearNumero(resumenProduccionHoy.kilos_hoy, 1)}{" "}
                <span className="text-sm font-medium text-muted-foreground">kg</span>
              </p>
              {(resumenProduccionHoy.metros_hoy > 0 ||
                (filtroMaquinaHoy !== "all" && resumenProduccionHoy.metros_mes > 0)) && (
                <p className="text-sm font-semibold text-sky-600 dark:text-sky-400">
                  +{formatearNumero(resumenProduccionHoy.metros_hoy, 1)} m
                </p>
              )}
            </div>
            <div className="p-2.5 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 shrink-0">
              <Factory className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {esRangoActivo ? (
                <>
                  Rango:{" "}
                  <strong className="text-foreground">
                    {diasRangoActivos} {diasRangoActivos === 1 ? "día" : "días"}
                  </strong>
                </>
              ) : (
                <>
                  Mes:{" "}
                  <strong className="text-foreground">
                    {formatearNumero(resumenProduccionHoy.kilos_mes, 0)} kg
                  </strong>
                  {resumenProduccionHoy.metros_mes > 0
                    ? ` · ${formatearNumero(resumenProduccionHoy.metros_mes, 0)} m`
                    : ""}
                </>
              )}
            </span>
            <span>
              {esRangoActivo
                ? `${resumenProduccionHoy.registros_hoy} reg. rango`
                : esDiaPersonalizado
                  ? `${resumenProduccionHoy.registros_hoy} reg. día`
                  : `${resumenProduccionHoy.registros_hoy} reg. hoy`}
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 2. KPI Alertas de Usuarios
  if (aut.usuarios && kpis.usuarios) {
    const puedeIrAVerUsuarios = tienePermiso("gestion_humana.usuarios.ver");
    tarjetasKpi.push(
      <Card
        key="kpi-usuarios"
        onClick={
          puedeIrAVerUsuarios
            ? () => navigate("/dashboard/usuarios/ver-usuarios")
            : undefined
        }
        className={
          puedeIrAVerUsuarios
            ? "cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
            : ""
        }
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Alertas de Usuarios
              </p>
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-bold text-foreground">
                  {kpis.usuarios.con_alertas}
                </p>
                <span className="text-xs text-muted-foreground">con pendientes</span>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {kpis.usuarios.alertas_alta > 0 && (
                  <Badge variant="destructive" className="text-[10px] px-1.5 py-0">
                    {kpis.usuarios.alertas_alta} alta
                  </Badge>
                )}
                {kpis.usuarios.alertas_media > 0 && (
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 border-amber-500/50 text-amber-700 dark:text-amber-400 bg-amber-500/10"
                  >
                    {kpis.usuarios.alertas_media} media
                  </Badge>
                )}
                {kpis.usuarios.con_alertas === 0 && (
                  <Badge
                    variant="outline"
                    className="text-[10px] px-1.5 py-0 border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10"
                  >
                    Todo al día
                  </Badge>
                )}
              </div>
            </div>
            <div
              className={`p-2.5 rounded-lg shrink-0 ${
                kpis.usuarios.con_alertas > 0
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              }`}
            >
              {kpis.usuarios.con_alertas > 0 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Personal activo:{" "}
              <strong className="text-foreground">{kpis.usuarios.total_activos}</strong>
            </span>
            {puedeIrAVerUsuarios && (
              <span className="inline-flex items-center gap-0.5 text-primary">
                Ver <ArrowRight className="h-3 w-3" />
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  // 3. KPI Paros de Máquina
  if (aut.paros && kpis.produccion) {
    tarjetasKpi.push(
      <Card
        key="kpi-paros"
        onClick={() => navigate("/dashboard/produccion/ver-paros")}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Paros de Máquina
              </p>
              <p className="text-2xl font-bold text-foreground">
                {vistaProduccion.paros_hoy}{" "}
                <span className="text-sm font-medium text-muted-foreground">
                  {esRangoActivo
                    ? "en rango"
                    : fechaJornadaVista === kpis.fecha_turno_hoy
                      ? "hoy"
                      : formatearDiaCorto(fechaJornadaVista)}
                </span>
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
              <Timer className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {esRangoActivo ? (
                <>
                  Periodo: <strong className="text-foreground">{etiquetaRangoCorto}</strong>
                </>
              ) : (
                <>
                  Acumulado mes:{" "}
                  <strong className="text-foreground">{vistaProduccion.paros_mes}</strong>
                </>
              )}
            </span>
            <span className="inline-flex items-center gap-0.5 text-primary">
              Ver paros <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 4. KPI Tareas
  if (aut.tareas && kpis.tareas) {
    tarjetasKpi.push(
      <Card
        key="kpi-tareas"
        onClick={() => navigate("/dashboard/gestion-tareas")}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Tareas Activas
              </p>
              <p className="text-2xl font-bold text-foreground">
                {kpis.tareas.activas_total}
              </p>
              <p className="text-xs text-muted-foreground">
                {kpis.tareas.pendientes} pendientes · {kpis.tareas.en_proceso} en proceso
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 shrink-0">
              <CheckSquare className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Asignadas a ti:{" "}
              <strong className="text-foreground">{kpis.tareas.mis_activas}</strong>
            </span>
            <span>{kpis.tareas.terminadas} hechas</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  // 5. KPI Ventas del Mes
  if (aut.ventas && kpis.comercial && kpis.comercial.ventas_total_mes !== null) {
    tarjetasKpi.push(
      <Card
        key="kpi-ventas"
        onClick={() => navigate("/dashboard/ventas/ver-ventas")}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {esRangoActivo ? "Ventas del Rango" : "Ventas del Mes"}
              </p>
              <p className="text-xl md:text-2xl font-bold text-emerald-600 dark:text-emerald-400 truncate">
                {formatearMoneda(kpis.comercial.ventas_total_mes)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 pt-2.5 border-t text-xs text-muted-foreground">
            {kpis.comercial.ventas_cantidad_mes || 0}{" "}
            {kpis.comercial.ventas_cantidad_mes === 1
              ? "venta registrada"
              : "ventas registradas"}{" "}
            {esRangoActivo ? `(${etiquetaRangoCorto})` : "este mes"}
          </p>
        </CardContent>
      </Card>
    );
  }

  // 6. KPI Compras del Mes
  if (aut.compras && kpis.comercial && kpis.comercial.compras_total_mes !== null) {
    tarjetasKpi.push(
      <Card
        key="kpi-compras"
        onClick={() => navigate("/dashboard/compras/ver-factura")}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {esRangoActivo ? "Compras del Rango" : "Compras del Mes"}
              </p>
              <p className="text-xl md:text-2xl font-bold text-foreground truncate">
                {formatearMoneda(kpis.comercial.compras_total_mes)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
              <ShoppingCart className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 pt-2.5 border-t text-xs text-muted-foreground">
            {kpis.comercial.compras_cantidad_mes || 0}{" "}
            {kpis.comercial.compras_cantidad_mes === 1 ? "factura" : "facturas"}{" "}
            {esRangoActivo ? `(${etiquetaRangoCorto})` : "este mes"}
          </p>
        </CardContent>
      </Card>
    );
  }

  // 7. KPI Nómina del Mes
  if (aut.nomina && kpis.nomina) {
    tarjetasKpi.push(
      <Card
        key="kpi-nomina"
        onClick={() => navigate("/dashboard/nomina/ver-nominas")}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {esRangoActivo ? "Nómina del Rango" : "Nómina del Mes"}
              </p>
              <p className="text-xl md:text-2xl font-bold text-foreground truncate">
                {formatearMoneda(kpis.nomina.total_pagado_mes)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-violet-500/10 text-violet-600 dark:text-violet-400 shrink-0">
              <Receipt className="h-5 w-5" />
            </div>
          </div>
          <p className="mt-3 pt-2.5 border-t text-xs text-muted-foreground">
            {kpis.nomina.cantidad_mes}{" "}
            {kpis.nomina.cantidad_mes === 1
              ? "nómina liquidada"
              : "nóminas liquidadas"}{" "}
            {esRangoActivo ? `(${etiquetaRangoCorto})` : "este mes"}
          </p>
        </CardContent>
      </Card>
    );
  }

  // 8. KPI Saldo en Cajas (+ Stock bajo si también tiene inventario)
  if (aut.cajas && kpis.cajas) {
    tarjetasKpi.push(
      <Card
        key="kpi-cajas"
        onClick={() => navigate("/dashboard/cajas/ver-cajas")}
        className="cursor-pointer transition-all hover:shadow-md hover:border-primary/40"
      >
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Saldo en Cajas
              </p>
              <p className="text-xl md:text-2xl font-bold text-foreground truncate">
                {formatearMoneda(kpis.cajas.saldo_total)}
              </p>
            </div>
            <div className="p-2.5 rounded-lg bg-teal-500/10 text-teal-600 dark:text-teal-400 shrink-0">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 pt-2.5 border-t flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {kpis.cajas.cantidad_activas}{" "}
              {kpis.cajas.cantidad_activas === 1 ? "caja activa" : "cajas activas"}
            </span>
            {stockBajo > 0 && (
              <Badge
                variant="outline"
                className="text-[10px] px-1.5 py-0 border-amber-500/50 text-amber-700 dark:text-amber-400 bg-amber-500/10"
              >
                {stockBajo} stock bajo
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Encabezado de bienvenida + turno actual */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-foreground">
            {nombreUsuario ? `¡Hola, ${nombreUsuario}!` : "Panel de Control"}
          </h2>
          <p className="text-sm text-muted-foreground capitalize mt-0.5">
            {fechaLegible}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mostrarControlesJornada && turnosDisponibles.length > 0 && (
            <Select value={turnoEfectivo} onValueChange={setTurnoSeleccionado}>
              <SelectTrigger
                aria-label="Seleccionar turno de producción"
                className={`h-9 w-auto rounded-full px-3.5 py-1.5 gap-2 text-xs sm:text-sm font-medium transition-colors ${
                  esVistaTurnoActual
                    ? "bg-primary/10 text-primary border-primary/25 hover:bg-primary/15"
                    : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/15"
                }`}
              >
                <Clock className="h-4 w-4 shrink-0" />
                <span>
                  {etiquetaTurnoVista}
                  {esVistaTurnoActual ? " (Actual)" : ""} ·{" "}
                  {esRangoActivo
                    ? etiquetaRangoCorto
                    : `Jornada ${formatearDiaCorto(fechaJornadaVista)}`}
                </span>
              </SelectTrigger>
              <SelectContent align="end">
                <SelectGroup>
                  <SelectLabel className="py-1 pl-2 pr-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Ver indicadores por turno
                  </SelectLabel>
                  {turnosDisponibles.map((t) => (
                    <SelectItem
                      key={t.id_turno}
                      value={String(t.id_turno)}
                      className="text-xs sm:text-sm"
                    >
                      Turno {t.nombre}
                      {t.es_actual ? " (Actual)" : ""} ·{" "}
                      {esRangoActivo
                        ? etiquetaRangoCorto
                        : `Jornada ${formatearDiaCorto(t.fecha_jornada)}`}
                    </SelectItem>
                  ))}
                </SelectGroup>
                <SelectSeparator />
                <SelectItem value="all" className="text-xs sm:text-sm">
                  Todos los turnos ·{" "}
                  {esRangoActivo
                    ? etiquetaRangoCorto
                    : `Jornada ${formatearDiaCorto(fechaConsultadaActiva)}`}
                </SelectItem>
              </SelectContent>
            </Select>
          )}

          {mostrarSelectorFechas && (
            <Popover open={calendarioAbierto} onOpenChange={handleAbrirCalendario}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Seleccionar día o rango de fechas"
                  className={`h-9 rounded-full px-3.5 gap-2 text-xs sm:text-sm font-medium ${
                    esDiaPersonalizado
                      ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/15"
                      : ""
                  }`}
                >
                  <CalendarDays className="h-4 w-4 shrink-0" />
                  <span>
                    {esRangoActivo
                      ? `${etiquetaRangoCorto} (${diasRangoActivos}d)`
                      : esDiaPersonalizado
                        ? `Día: ${formatearDiaCorto(fechaConsultadaActiva)}`
                        : `Hoy (${formatearDiaCorto(kpis.fecha_turno_hoy)})`}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <div className="px-3 py-2.5 border-b bg-muted/30 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-foreground">
                      Día o rango de fechas
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      Clic 1 día o rango
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      variant={!esDiaPersonalizado ? "default" : "outline"}
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={handleVolverAHoy}
                    >
                      Hoy
                    </Button>
                    <Button
                      type="button"
                      variant={
                        !esRangoActivo && fechaConsultadaActiva === ayerOperativoISO
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => aplicarRangoFechas(ayerOperativoISO, ayerOperativoISO)}
                    >
                      Ayer
                    </Button>
                    <Button
                      type="button"
                      variant={
                        esRangoActivo &&
                        fechaDesdeActiva === hace6DiasHoyISO &&
                        fechaHastaActiva === kpis.fecha_turno_hoy
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => aplicarRangoFechas(hace6DiasHoyISO, kpis.fecha_turno_hoy)}
                    >
                      7 días
                    </Button>
                    <Button
                      type="button"
                      variant={
                        esRangoActivo &&
                        fechaDesdeActiva === hace29DiasHoyISO &&
                        fechaHastaActiva === kpis.fecha_turno_hoy
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => aplicarRangoFechas(hace29DiasHoyISO, kpis.fecha_turno_hoy)}
                    >
                      30 días
                    </Button>
                    <Button
                      type="button"
                      variant={
                        esRangoActivo &&
                        fechaDesdeActiva === inicioMesHoyISO &&
                        fechaHastaActiva === kpis.fecha_turno_hoy
                          ? "default"
                          : "outline"
                      }
                      size="sm"
                      className="h-6 px-2 text-[11px]"
                      onClick={() => aplicarRangoFechas(inicioMesHoyISO, kpis.fecha_turno_hoy)}
                    >
                      Este mes
                    </Button>
                  </div>
                </div>
                <Calendar
                  mode="range"
                  locale={es}
                  selected={rangoBorrador}
                  defaultMonth={rangoBorrador?.to || rangoBorrador?.from || isoADateLocal(fechaHastaActiva)}
                  onSelect={setRangoBorrador}
                  disabled={(date) => dateLocalAIso(date) > kpis.fecha_turno_hoy}
                  initialFocus
                />
                <div className="p-3 border-t bg-muted/20 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-muted-foreground block">
                        Desde
                      </span>
                      <Input
                        type="date"
                        max={kpis.fecha_turno_hoy}
                        value={rangoBorrador?.from ? dateLocalAIso(rangoBorrador.from) : ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const nuevaFrom = isoADateLocal(val);
                          setRangoBorrador((prev) => ({
                            from: nuevaFrom,
                            to: prev?.to && prev.to >= nuevaFrom ? prev.to : nuevaFrom,
                          }));
                        }}
                        className="h-8 text-xs px-2"
                      />
                    </div>
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-muted-foreground block">
                        Hasta
                      </span>
                      <Input
                        type="date"
                        min={rangoBorrador?.from ? dateLocalAIso(rangoBorrador.from) : undefined}
                        max={kpis.fecha_turno_hoy}
                        value={
                          rangoBorrador?.to
                            ? dateLocalAIso(rangoBorrador.to)
                            : rangoBorrador?.from
                              ? dateLocalAIso(rangoBorrador.from)
                              : ""
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (!val) return;
                          const nuevaTo = isoADateLocal(val);
                          setRangoBorrador((prev) => ({
                            from: prev?.from && prev.from <= nuevaTo ? prev.from : nuevaTo,
                            to: nuevaTo,
                          }));
                        }}
                        className="h-8 text-xs px-2"
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setCalendarioAbierto(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={!rangoBorrador?.from}
                      className="h-7 text-xs px-3"
                      onClick={handleAplicarBorrador}
                    >
                      Aplicar
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => cargarKpis()}
            disabled={loading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
        </div>
      </div>

      {/* Grilla dinámica con únicamente las tarjetas KPI autorizadas al rol */}
      {tarjetasKpi.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {tarjetasKpi}
        </div>
      )}

      {/* Gráfica de Producción (7 días) + Desglose por Tipo de Máquina (solo si tiene permiso de ver producción) */}
      {aut.produccion && kpis.produccion && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
              <div>
                <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                  <BarChart3 className="h-5 w-5 text-primary" />
                  {esRangoActivo
                    ? `Producción — Rango (${etiquetaRangoCorto})`
                    : "Producción — Últimos 7 Días Operativos"}
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {esRangoActivo
                    ? `${diasRangoActivos} jornadas operativas en hora Colombia (06:15 – 06:14) · `
                    : "Agrupado por jornada operativa en hora Colombia (06:15 – 06:14) · "}
                  <span className="font-medium text-foreground">{etiquetaTurnoVista}</span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <SelectorFiltroMaquina
                  value={filtroMaquina7Dias}
                  onChange={handleCambioFiltro7Dias}
                  tiposMaquina={tiposMaquina}
                  maquinas={listaMaquinas}
                  ariaLabel="Filtrar últimos 7 días por máquina"
                />
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant={metricaGrafica === "kilos" ? "default" : "outline"}
                    className="h-7 text-xs px-2.5"
                    onClick={() => setMetricaGrafica("kilos")}
                  >
                    Kilos
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={metricaGrafica === "metros" ? "default" : "outline"}
                    className="h-7 text-xs px-2.5"
                    onClick={() => setMetricaGrafica("metros")}
                  >
                    Metros
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-2">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={datosGrafica}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" opacity={0.5} />
                    <XAxis
                      dataKey="etiqueta"
                      tick={{ fontSize: 12 }}
                      className="fill-muted-foreground"
                    />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      className="fill-muted-foreground"
                      width={54}
                    />
                    <Tooltip
                      formatter={(value: any) => [
                        `${formatearNumero(Number(value), 1)} ${metricaGrafica === "kilos" ? "kg" : "m"}`,
                        metricaGrafica === "kilos" ? "Kilos" : "Metros",
                      ]}
                      contentStyle={{
                        borderRadius: "8px",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey={metricaGrafica}
                      fill={metricaGrafica === "kilos" ? "#0284c7" : "#10b981"}
                      radius={[6, 6, 0, 0]}
                      maxBarSize={48}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Producción por tipo de máquina */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base sm:text-lg">Por Tipo de Máquina</CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {esRangoActivo
                    ? `Acumulado del rango (${etiquetaRangoCorto}) · ${etiquetaTurnoVista}`
                    : `Acumulado del mes · ${etiquetaTurnoVista}`}
                </p>
              </div>
              {tienePermiso("produccion.informes") && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs h-7 px-2 text-primary"
                  onClick={() => navigate("/dashboard/produccion/informes")}
                >
                  Informes
                  <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {tiposMaquina.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">
                  Sin tipos de máquina registrados
                </p>
              ) : (
                tiposMaquina.map((item) => {
                  const valorMes =
                    metricaGrafica === "kilos" ? item.kilos_mes : item.metros_mes;
                  const valorHoy =
                    metricaGrafica === "kilos" ? item.kilos_hoy : item.metros_hoy;
                  const unidad = metricaGrafica === "kilos" ? "kg" : "m";
                  const porcentaje = Math.min(
                    100,
                    Math.round((valorMes / maxPorMaquina) * 100)
                  );

                  return (
                    <div key={item.id_tipo_maquina} className="space-y-1.5">
                      <div className="flex items-center justify-between text-sm gap-2">
                        <span className="font-medium truncate">{item.tipo_maquina}</span>
                        <span className="font-semibold shrink-0">
                          {formatearNumero(valorMes, 1)} {unidad}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            metricaGrafica === "kilos" ? "bg-sky-500" : "bg-emerald-500"
                          }`}
                          style={{
                            width: `${valorMes > 0 ? Math.max(4, porcentaje) : 0}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        {esRangoActivo ? (
                          <span>Periodo: {etiquetaRangoCorto}</span>
                        ) : (
                          <span>
                            {esDiaPersonalizado
                              ? `${formatearDiaCorto(fechaJornadaVista)}: `
                              : "Hoy: "}
                            {formatearNumero(valorHoy, 1)} {unidad}
                          </span>
                        )}
                        <span>
                          {item.registros_mes} {esRangoActivo ? "reg. rango" : "reg. mes"}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Alertas Documentales de Usuarios (solo si tiene permiso de ver usuarios/expedientes) */}
      {aut.usuarios && kpis.usuarios && (
        <UsuarioAlertasCard alertas={kpis.usuarios.alertas} />
      )}

      {/* Accesos Rápidos (filtrados por permisos del rol) */}
      {accesosRapidos.length > 0 && (
        <Card>
          <CardHeader className="py-3.5">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              Accesos Rápidos
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 pb-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
              {accesosRapidos.map((item) => (
                <Button
                  key={item.path}
                  variant="outline"
                  onClick={() => navigate(item.path)}
                  className="h-auto py-3 px-3 flex flex-col items-center justify-center gap-1.5 text-center hover:border-primary/50 hover:bg-primary/5"
                >
                  <item.icon className="h-5 w-5 text-primary" />
                  <span className="text-xs font-medium leading-tight">{item.label}</span>
                  {item.badge && (
                    <Badge
                      variant="outline"
                      className="text-[10px] px-1.5 py-0 border-amber-500/50 text-amber-700 dark:text-amber-400 bg-amber-500/10"
                    >
                      {item.badge}
                    </Badge>
                  )}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default DashboardHome;
