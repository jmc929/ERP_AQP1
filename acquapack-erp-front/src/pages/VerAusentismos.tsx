import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CalendarOff,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Loader2,
  RotateCcw,
  Trash2,
  User,
} from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import TableCard from "@/components/TableCard";
import SoloSuperAdmin from "@/components/SoloSuperAdmin";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { TableCell, TableRow } from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { usePermisos } from "@/hooks/use-permisos";
import { API_BASE_URL } from "@/config/api";

interface DocumentoAusentismo {
  id_documento_ausentismo: number;
  nombre_original: string;
  mime_type: string;
  tamano_bytes: number;
  fecha_subida: string;
}

interface AusentismoItem {
  id_ausentismo: number;
  id_usuario: number;
  trabajador_documento: string | null;
  trabajador_nombre: string;
  id_motivo_ausentismo: number;
  motivo_nombre: string;
  fecha_desde: string;
  fecha_hasta: string;
  incluye_horas?: boolean;
  hora_desde?: string | null;
  hora_hasta?: string | null;
  dias: number | null;
  duracion_minutos?: number | null;
  observaciones: string | null;
  fecha_registro: string;
  documentos: DocumentoAusentismo[];
}

interface MotivoOption {
  id_motivo_ausentismo: number;
  nombre: string;
  activo: boolean;
}

function formatearFechaCorta(isoDate: string): string {
  if (!isoDate) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function formatearHora12(horaHHMM?: string | null): string {
  if (!horaHHMM) return "";
  const match = /^(\d{2}):(\d{2})/.exec(horaHHMM);
  if (!match) return horaHHMM;
  const h = Number(match[1]);
  const m = match[2];
  const sufijo = h >= 12 ? "p. m." : "a. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${sufijo}`;
}

function formatearMinutos(totalMinutos: number): string {
  const dias = Math.floor(totalMinutos / 1440);
  const resto = totalMinutos % 1440;
  const horas = Math.floor(resto / 60);
  const minutos = resto % 60;
  const parteTiempo = [horas > 0 ? `${horas} h` : "", minutos > 0 ? `${minutos} min` : ""]
    .filter(Boolean)
    .join(" ");
  if (dias > 0 && parteTiempo) {
    return `${dias} ${dias === 1 ? "día" : "días"}, ${parteTiempo}`;
  }
  if (dias > 0) {
    return `${dias} ${dias === 1 ? "día" : "días"}`;
  }
  return parteTiempo || "0 min";
}

function formatearDuracionItem(item: AusentismoItem): string {
  if (item.incluye_horas && item.duracion_minutos != null) {
    return formatearMinutos(Number(item.duracion_minutos));
  }
  const d = Number(item.dias) || 0;
  return `${d} ${d === 1 ? "día" : "días"}`;
}

function formatearMomento(fecha: string, hora?: string | null, incluyeHoras?: boolean): string {
  const base = formatearFechaCorta(fecha);
  if (incluyeHoras && hora) {
    return `${base} · ${formatearHora12(hora)}`;
  }
  return base;
}

function formatearFechaHora(iso: string): string {
  if (!iso) return "-";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return iso;
  return fecha.toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatearTamano(bytes: number): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function colorBadgeMotivo(nombre: string): string {
  const lower = nombre.toLowerCase();
  if (lower.includes("accidente")) {
    return "bg-red-100 text-red-800 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800";
  }
  if (lower.includes("enfermedad")) {
    return "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800";
  }
  if (lower.includes("permiso")) {
    return "bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800";
  }
  return "bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700";
}

const VerAusentismos = () => {
  const { toast } = useToast();
  const { esSuperAdmin } = usePermisos();

  const [ausentismos, setAusentismos] = useState<AusentismoItem[]>([]);
  const [motivos, setMotivos] = useState<MotivoOption[]>([]);
  const [cargando, setCargando] = useState(true);

  const [busqueda, setBusqueda] = useState("");
  const [idMotivoFiltro, setIdMotivoFiltro] = useState("todos");
  const [fechaDesdeFiltro, setFechaDesdeFiltro] = useState("");
  const [fechaHastaFiltro, setFechaHastaFiltro] = useState("");

  const [detalleSeleccionado, setDetalleSeleccionado] = useState<AusentismoItem | null>(null);
  const [registroAEliminar, setRegistroAEliminar] = useState<AusentismoItem | null>(null);
  const [eliminando, setEliminando] = useState(false);
  const [descargandoDocId, setDescargandoDocId] = useState<number | null>(null);

  const cargarMotivos = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/ausentismo/motivos?incluir_inactivos=1`);
      const data = await res.json();
      if (res.ok && data.success) {
        setMotivos(data.motivos || []);
      }
    } catch {
      // Silencioso; el filtro de motivo simplemente mostrará "Todos"
    }
  }, []);

  const cargarAusentismos = useCallback(async () => {
    try {
      setCargando(true);
      const params = new URLSearchParams();
      if (busqueda.trim()) params.set("busqueda", busqueda.trim());
      if (idMotivoFiltro && idMotivoFiltro !== "todos") params.set("id_motivo", idMotivoFiltro);
      if (fechaDesdeFiltro) params.set("fecha_desde", fechaDesdeFiltro);
      if (fechaHastaFiltro) params.set("fecha_hasta", fechaHastaFiltro);

      const qs = params.toString();
      const res = await fetch(`${API_BASE_URL}/api/ausentismo${qs ? `?${qs}` : ""}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudieron cargar los ausentismos");
      }
      setAusentismos(data.ausentismos || []);
    } catch (error) {
      toast({
        title: "Error al cargar",
        description: error instanceof Error ? error.message : "Error de conexión",
        variant: "destructive",
      });
    } finally {
      setCargando(false);
    }
  }, [busqueda, idMotivoFiltro, fechaDesdeFiltro, fechaHastaFiltro, toast]);

  useEffect(() => {
    void cargarMotivos();
  }, [cargarMotivos]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void cargarAusentismos();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [cargarAusentismos]);

  const totalDiasAcumulados = useMemo(
    () =>
      ausentismos.reduce(
        (acc, item) => acc + (!item.incluye_horas ? Number(item.dias) || 0 : 0),
        0
      ),
    [ausentismos]
  );

  const totalMinutosPorHoras = useMemo(
    () =>
      ausentismos.reduce(
        (acc, item) =>
          acc + (item.incluye_horas && item.duracion_minutos ? Number(item.duracion_minutos) : 0),
        0
      ),
    [ausentismos]
  );

  const limpiarFiltros = () => {
    setBusqueda("");
    setIdMotivoFiltro("todos");
    setFechaDesdeFiltro("");
    setFechaHastaFiltro("");
  };

  const abrirODescargarPdf = async (
    idAusentismo: number,
    doc: DocumentoAusentismo,
    descargar: boolean
  ) => {
    try {
      setDescargandoDocId(doc.id_documento_ausentismo);
      const url = `${API_BASE_URL}/api/ausentismo/${idAusentismo}/documentos/${doc.id_documento_ausentismo}/archivo${
        descargar ? "?download=1" : ""
      }`;
      const response = await fetch(url);
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || "No se pudo obtener el archivo PDF");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);

      if (descargar) {
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = doc.nombre_original || "soporte-ausentismo.pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      } else {
        window.open(objectUrl, "_blank", "noopener,noreferrer");
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      }
    } catch (error) {
      toast({
        title: "No se pudo abrir el PDF",
        description: error instanceof Error ? error.message : "Error inesperado",
        variant: "destructive",
      });
    } finally {
      setDescargandoDocId(null);
    }
  };

  const confirmarEliminacion = async () => {
    if (!registroAEliminar) return;
    try {
      setEliminando(true);
      const response = await fetch(
        `${API_BASE_URL}/api/ausentismo/${registroAEliminar.id_ausentismo}`,
        { method: "DELETE" }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        throw new Error(data.message || "No se pudo eliminar el registro");
      }

      toast({
        title: "Ausentismo eliminado",
        description: "El registro y sus soportes PDF fueron eliminados permanentemente.",
      });
      setRegistroAEliminar(null);
      if (detalleSeleccionado?.id_ausentismo === registroAEliminar.id_ausentismo) {
        setDetalleSeleccionado(null);
      }
      await cargarAusentismos();
    } catch (error) {
      toast({
        title: "Error al eliminar",
        description: error instanceof Error ? error.message : "No se pudo eliminar",
        variant: "destructive",
      });
    } finally {
      setEliminando(false);
    }
  };

  const headersTabla = useMemo(() => {
    const cols = [
      "Trabajador",
      "Desde / Hasta",
      "Duración",
      "Motivo",
      "Observaciones",
      "Soportes PDF",
      "Registrado",
    ];
    if (esSuperAdmin) {
      cols.push("Acciones");
    }
    return cols;
  }, [esSuperAdmin]);

  return (
    <PageContainer>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
            <CalendarOff className="h-6 w-6" />
          </div>
          <div>
            <PageTitle title="Ver Ausentismos" />
            <p className="text-sm text-muted-foreground -mt-1">
              Consulta, filtra y revisa los reportes de ausentismo y sus soportes PDF.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="outline" className="px-3 py-1.5 text-sm">
            Registros: <span className="font-bold ml-1">{ausentismos.length}</span>
          </Badge>
          <Badge variant="secondary" className="px-3 py-1.5 text-sm">
            <CalendarDays className="h-3.5 w-3.5 mr-1.5" />
            Días completos: <span className="font-bold ml-1">{totalDiasAcumulados}</span>
          </Badge>
          {totalMinutosPorHoras > 0 && (
            <Badge
              variant="secondary"
              className="px-3 py-1.5 text-sm bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Clock className="h-3.5 w-3.5 mr-1.5" />
              Por horas: <span className="font-bold ml-1">{formatearMinutos(totalMinutosPorHoras)}</span>
            </Badge>
          )}
        </div>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Filter className="h-4 w-4 text-primary" />
              Filtros de búsqueda
            </span>
            {(busqueda || idMotivoFiltro !== "todos" || fechaDesdeFiltro || fechaHastaFiltro) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={limpiarFiltros}
                className="h-8 text-xs gap-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpiar filtros
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="filtro-busqueda" className="text-xs text-muted-foreground">
                Trabajador / Documento
              </Label>
              <Input
                id="filtro-busqueda"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar nombre, cédula u obs..."
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-motivo" className="text-xs text-muted-foreground">
                Motivo
              </Label>
              <Select value={idMotivoFiltro} onValueChange={setIdMotivoFiltro}>
                <SelectTrigger id="filtro-motivo" className="h-10">
                  <SelectValue placeholder="Todos los motivos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos los motivos</SelectItem>
                  {motivos.map((m) => (
                    <SelectItem key={m.id_motivo_ausentismo} value={String(m.id_motivo_ausentismo)}>
                      {m.nombre} {!m.activo ? "(Inactivo)" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-desde" className="text-xs text-muted-foreground">
                Desde
              </Label>
              <Input
                id="filtro-desde"
                type="date"
                value={fechaDesdeFiltro}
                onChange={(e) => setFechaDesdeFiltro(e.target.value)}
                className="h-10"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="filtro-hasta" className="text-xs text-muted-foreground">
                Hasta
              </Label>
              <Input
                id="filtro-hasta"
                type="date"
                value={fechaHastaFiltro}
                onChange={(e) => setFechaHastaFiltro(e.target.value)}
                className="h-10"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Vista Desktop (Tabla) */}
      <div className="hidden md:block">
        <TableCard
          headers={headersTabla}
          emptyMessage={
            cargando
              ? "Cargando ausentismos..."
              : ausentismos.length === 0
                ? "No se encontraron registros de ausentismo con los filtros aplicados."
                : undefined
          }
        >
          {ausentismos.map((item) => (
            <TableRow key={item.id_ausentismo}>
              <TableCell className="border-r border-border">
                <div className="font-medium text-foreground">{item.trabajador_nombre}</div>
                {item.trabajador_documento && (
                  <div className="text-xs text-muted-foreground font-mono">
                    {item.trabajador_documento}
                  </div>
                )}
              </TableCell>
              <TableCell className="whitespace-nowrap text-sm border-r border-border">
                <div>{formatearMomento(item.fecha_desde, item.hora_desde, item.incluye_horas)}</div>
                <div className="text-xs text-muted-foreground">
                  hasta {formatearMomento(item.fecha_hasta, item.hora_hasta, item.incluye_horas)}
                </div>
              </TableCell>
              <TableCell className="border-r border-border whitespace-nowrap">
                <Badge
                  variant="secondary"
                  className={`font-semibold whitespace-nowrap ${
                    item.incluye_horas
                      ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                      : ""
                  }`}
                >
                  {item.incluye_horas && <Clock className="h-3 w-3 mr-1" />}
                  {formatearDuracionItem(item)}
                </Badge>
              </TableCell>
              <TableCell className="border-r border-border whitespace-nowrap">
                <Badge
                  variant="outline"
                  className={`whitespace-nowrap ${colorBadgeMotivo(item.motivo_nombre)}`}
                >
                  {item.motivo_nombre}
                </Badge>
              </TableCell>
              <TableCell className="max-w-[240px] border-r border-border">
                {item.observaciones ? (
                  <button
                    type="button"
                    onClick={() => setDetalleSeleccionado(item)}
                    className="text-left text-sm text-foreground hover:text-primary line-clamp-2"
                    title="Ver detalle completo"
                  >
                    {item.observaciones}
                  </button>
                ) : (
                  <span className="text-xs text-muted-foreground italic">Sin observaciones</span>
                )}
              </TableCell>
              <TableCell className="border-r border-border whitespace-nowrap">
                {item.documentos && item.documentos.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {item.documentos.length === 1 ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={descargandoDocId === item.documentos[0].id_documento_ausentismo}
                        onClick={() =>
                          void abrirODescargarPdf(item.id_ausentismo, item.documentos[0], false)
                        }
                        className="h-8 gap-1.5 text-xs whitespace-nowrap"
                      >
                        <FileText className="h-3.5 w-3.5 text-red-600" />
                        Ver PDF
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setDetalleSeleccionado(item)}
                        className="h-8 gap-1.5 text-xs whitespace-nowrap"
                      >
                        <FileText className="h-3.5 w-3.5 text-red-600" />
                        {item.documentos.length} PDFs
                      </Button>
                    )}
                  </div>
                ) : (
                  <span className="text-xs text-muted-foreground italic">Sin PDF</span>
                )}
              </TableCell>
              <TableCell
                className={`text-xs text-muted-foreground whitespace-nowrap ${
                  esSuperAdmin ? "border-r border-border" : ""
                }`}
              >
                {formatearFechaHora(item.fecha_registro)}
              </TableCell>
              {esSuperAdmin && (
                <TableCell className="text-center whitespace-nowrap">
                  <SoloSuperAdmin>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setRegistroAEliminar(item)}
                      title="Eliminar permanentemente"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </SoloSuperAdmin>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableCard>
      </div>

      {/* Vista Móvil (Tarjetas) */}
      <div className="md:hidden space-y-3">
        {cargando ? (
          <Card>
            <CardContent className="py-10 flex items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Cargando ausentismos...
            </CardContent>
          </Card>
        ) : ausentismos.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No se encontraron registros de ausentismo con los filtros aplicados.
            </CardContent>
          </Card>
        ) : (
          ausentismos.map((item) => (
            <Card key={item.id_ausentismo} className="overflow-hidden border-border/80">
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-semibold text-foreground">
                      <User className="h-4 w-4 text-primary flex-shrink-0" />
                      <span className="truncate">{item.trabajador_nombre}</span>
                    </div>
                    {item.trabajador_documento && (
                      <p className="text-xs text-muted-foreground font-mono pl-5">
                        Doc: {item.trabajador_documento}
                      </p>
                    )}
                  </div>
                  <Badge variant="outline" className={colorBadgeMotivo(item.motivo_nombre)}>
                    {item.motivo_nombre}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm flex-wrap">
                  <span className="font-medium text-xs sm:text-sm">
                    {formatearMomento(item.fecha_desde, item.hora_desde, item.incluye_horas)} →{" "}
                    {formatearMomento(item.fecha_hasta, item.hora_hasta, item.incluye_horas)}
                  </span>
                  <Badge
                    variant="secondary"
                    className={`font-semibold whitespace-nowrap ${
                      item.incluye_horas
                        ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : ""
                    }`}
                  >
                    {item.incluye_horas && <Clock className="h-3 w-3 mr-1" />}
                    {formatearDuracionItem(item)}
                  </Badge>
                </div>

                {item.observaciones && (
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">
                    {item.observaciones}
                  </p>
                )}

                {item.documentos && item.documentos.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-xs font-medium text-muted-foreground">
                      Soportes PDF ({item.documentos.length}):
                    </p>
                    <div className="space-y-1.5">
                      {item.documentos.map((doc) => (
                        <div
                          key={doc.id_documento_ausentismo}
                          className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 bg-background"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="h-4 w-4 text-red-600 flex-shrink-0" />
                            <span className="text-xs font-medium truncate">
                              {doc.nombre_original}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={descargandoDocId === doc.id_documento_ausentismo}
                              onClick={() => void abrirODescargarPdf(item.id_ausentismo, doc, false)}
                              className="h-8 px-2.5 text-xs"
                            >
                              Ver
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              disabled={descargandoDocId === doc.id_documento_ausentismo}
                              onClick={() => void abrirODescargarPdf(item.id_ausentismo, doc, true)}
                              className="h-8 w-8"
                              aria-label="Descargar PDF"
                            >
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-border/60 text-xs text-muted-foreground">
                  <span>Reg: {formatearFechaHora(item.fecha_registro)}</span>
                  <SoloSuperAdmin>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={() => setRegistroAEliminar(item)}
                      className="h-8 gap-1.5 text-xs"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Eliminar
                    </Button>
                  </SoloSuperAdmin>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Modal de detalle y listado de múltiples PDFs */}
      <Dialog
        open={Boolean(detalleSeleccionado)}
        onOpenChange={(open) => {
          if (!open) setDetalleSeleccionado(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Detalle de Ausentismo</DialogTitle>
            <DialogDescription>
              {detalleSeleccionado?.trabajador_nombre}
              {detalleSeleccionado?.trabajador_documento
                ? ` · Doc: ${detalleSeleccionado.trabajador_documento}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {detalleSeleccionado && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 text-sm rounded-lg bg-muted/40 p-3">
                <div>
                  <span className="text-xs text-muted-foreground block">Desde</span>
                  <span className="font-semibold">
                    {formatearMomento(
                      detalleSeleccionado.fecha_desde,
                      detalleSeleccionado.hora_desde,
                      detalleSeleccionado.incluye_horas
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Hasta</span>
                  <span className="font-semibold">
                    {formatearMomento(
                      detalleSeleccionado.fecha_hasta,
                      detalleSeleccionado.hora_hasta,
                      detalleSeleccionado.incluye_horas
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Motivo</span>
                  <Badge
                    variant="outline"
                    className={`mt-0.5 ${colorBadgeMotivo(detalleSeleccionado.motivo_nombre)}`}
                  >
                    {detalleSeleccionado.motivo_nombre}
                  </Badge>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground block">Duración</span>
                  <span className="font-semibold">
                    {formatearDuracionItem(detalleSeleccionado)}
                  </span>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Observaciones</Label>
                <p className="text-sm rounded-lg border border-border p-3 whitespace-pre-wrap break-words bg-background">
                  {detalleSeleccionado.observaciones || "Sin observaciones."}
                </p>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">
                  Soportes PDF ({detalleSeleccionado.documentos?.length || 0})
                </Label>
                {detalleSeleccionado.documentos && detalleSeleccionado.documentos.length > 0 ? (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {detalleSeleccionado.documentos.map((doc) => (
                      <div
                        key={doc.id_documento_ausentismo}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border p-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 text-red-600 flex-shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{doc.nombre_original}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatearTamano(doc.tamano_bytes)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={descargandoDocId === doc.id_documento_ausentismo}
                            onClick={() =>
                              void abrirODescargarPdf(
                                detalleSeleccionado.id_ausentismo,
                                doc,
                                false
                              )
                            }
                            className="h-8 gap-1 text-xs"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            Abrir
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={descargandoDocId === doc.id_documento_ausentismo}
                            onClick={() =>
                              void abrirODescargarPdf(
                                detalleSeleccionado.id_ausentismo,
                                doc,
                                true
                              )
                            }
                            className="h-8 w-8"
                            title="Descargar PDF"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">No hay PDFs adjuntos.</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Modal de confirmación crítica (MAYÚSCULAS Y ROJO) solo para Super Administrador */}
      <AlertDialog
        open={Boolean(registroAEliminar)}
        onOpenChange={(open) => {
          if (!open && !eliminando) setRegistroAEliminar(null);
        }}
      >
        <AlertDialogContent className="border-2 border-red-600 dark:border-red-500">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400 font-extrabold uppercase tracking-wide text-lg">
              <AlertTriangle className="h-6 w-6 flex-shrink-0" />
              ¡ELIMINACIÓN PERMANENTE DE AUSENTISMO!
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-2">
                <div className="rounded-lg border-2 border-red-600/80 bg-red-50 dark:bg-red-950/60 p-3.5">
                  <p className="text-sm font-extrabold uppercase tracking-wide text-red-700 dark:text-red-300 leading-relaxed">
                    ¡ATENCIÓN! SI CONFIRMAS, SE ELIMINARÁ PERMANENTEMENTE ESTE REGISTRO DE
                    AUSENTISMO Y TODOS SUS ARCHIVOS PDF ADJUNTOS. ESTA ACCIÓN NO SE PUEDE DESHACER.
                  </p>
                </div>

                {registroAEliminar && (
                  <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-foreground space-y-1">
                    <div>
                      <span className="font-semibold">Trabajador:</span>{" "}
                      {registroAEliminar.trabajador_nombre}
                    </div>
                    <div>
                      <span className="font-semibold">Desde / Hasta:</span>{" "}
                      {formatearMomento(
                        registroAEliminar.fecha_desde,
                        registroAEliminar.hora_desde,
                        registroAEliminar.incluye_horas
                      )}{" "}
                      al{" "}
                      {formatearMomento(
                        registroAEliminar.fecha_hasta,
                        registroAEliminar.hora_hasta,
                        registroAEliminar.incluye_horas
                      )}{" "}
                      ({formatearDuracionItem(registroAEliminar)})
                    </div>
                    <div>
                      <span className="font-semibold">Motivo:</span>{" "}
                      {registroAEliminar.motivo_nombre}
                    </div>
                    <div>
                      <span className="font-semibold">Archivos PDF que se borrarán:</span>{" "}
                      {registroAEliminar.documentos?.length || 0}
                    </div>
                  </div>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:gap-2">
            <AlertDialogCancel disabled={eliminando} className="font-semibold">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={eliminando}
              onClick={(e) => {
                e.preventDefault();
                void confirmarEliminacion();
              }}
              className="bg-red-600 text-white hover:bg-red-700 font-extrabold uppercase tracking-wide"
            >
              {eliminando ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                  ELIMINANDO...
                </>
              ) : (
                "SÍ, ELIMINAR PERMANENTEMENTE"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
};

export default VerAusentismos;
