import { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import SoloSuperAdmin from "@/components/SoloSuperAdmin";
import { API_BASE_URL } from "@/config/api";
import { getStoredUser, isSuperAdminUser } from "@/lib/auth";
import {
  agruparPorCategoria,
  formatearPeriodicidad,
  formatearTamanoArchivo,
  sugerenciaPeriodo,
} from "@/lib/expediente-categorias";
import {
  ArrowLeft,
  Upload,
  Eye,
  Download,
  Trash2,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  History,
  Plus,
  Edit,
  Calendar,
  Search,
  X,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  UserCheck,
  Building2,
} from "lucide-react";

interface DocumentoRegistro {
  id_documento: number;
  id_usuarios: number;
  id_tipo_documento: number;
  nombre_original: string | null;
  ruta_archivo: string | null;
  mime_type: string | null;
  tamano_bytes: number | null;
  fecha_documento: string | null;
  fecha_vencimiento: string | null;
  periodo: string | null;
  observaciones: string | null;
  es_vigente: boolean;
  fecha_subida: string;
  subido_por_nombre: string | null;
}

interface TipoDocumentoExpediente {
  id_tipo_documento: number;
  codigo: string;
  nombre: string;
  etapa: "INGRESO" | "VIGENCIA" | "EGRESO";
  obligatorio: boolean;
  permite_multiples: boolean;
  requiere_fecha: boolean;
  vigencia_meses: number | null;
  prioridad_alerta: "alta" | "media" | "baja";
  entidad_asociada: string | null;
  estado: "completo" | "al_dia" | "faltante" | "sin_archivo" | "vencido" | "por_vencer" | "opcional";
  fecha_vencimiento_efectiva: string | null;
  total_registros: number;
  ultimo_documento: DocumentoRegistro | null;
  documentos: DocumentoRegistro[];
}

interface ExpedienteResponse {
  success: boolean;
  usuario: {
    id_usuarios: number;
    documento: string;
    nombre: string;
    apellido: string;
    dia_ingreso: string | null;
    fecha_egreso: string | null;
    estado_nombre: string | null;
    eps_nombre: string | null;
    arl_nombre: string | null;
    caja_compensacion_nombre: string | null;
    fondo_pensiones_nombre: string | null;
  };
  en_egreso: boolean;
  resumen: {
    total_obligatorios: number;
    total_completos: number;
    total_pendientes: number;
    total_vencidos_o_proximos: number;
  };
  etapas: {
    INGRESO: TipoDocumentoExpediente[];
    VIGENCIA: TipoDocumentoExpediente[];
    EGRESO: TipoDocumentoExpediente[];
  };
}

type FiltroEstado = "todos" | "pendientes" | "vencimientos" | "completos";

const formatearFecha = (fecha: string | null | undefined) => {
  if (!fecha) return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha);
  if (match) {
    return `${match[3]}/${match[2]}/${match[1]}`;
  }
  try {
    return new Date(fecha).toLocaleDateString("es-CO");
  } catch {
    return fecha;
  }
};

const toDateInputValue = (fecha: string | null | undefined) => {
  if (!fecha) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(fecha);
  return match ? match[1] : "";
};

const coincideFiltroEstado = (item: TipoDocumentoExpediente, filtro: FiltroEstado) => {
  if (filtro === "todos") return true;
  if (filtro === "pendientes") {
    return item.estado === "faltante" || item.estado === "sin_archivo";
  }
  if (filtro === "vencimientos") {
    return item.estado === "vencido" || item.estado === "por_vencer";
  }
  if (filtro === "completos") {
    return item.estado === "completo" || item.estado === "al_dia" || (item.estado === "opcional" && item.total_registros > 0);
  }
  return true;
};

const ExpedienteUsuario = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const esSuperAdmin = useMemo(() => isSuperAdminUser(getStoredUser()), []);

  const [expediente, setExpediente] = useState<ExpedienteResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tabActiva, setTabActiva] = useState<"INGRESO" | "VIGENCIA" | "EGRESO">("INGRESO");
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [historialAbierto, setHistorialAbierto] = useState<Set<number>>(new Set());
  const [categoriasColapsadas, setCategoriasColapsadas] = useState<Set<string>>(new Set());

  // Modal de carga / edición
  const [modalAbierto, setModalAbierto] = useState(false);
  const [tipoSeleccionado, setTipoSeleccionado] = useState<TipoDocumentoExpediente | null>(null);
  const [documentoEditando, setDocumentoEditando] = useState<DocumentoRegistro | null>(null);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [fechaDocumento, setFechaDocumento] = useState("");
  const [fechaVencimiento, setFechaVencimiento] = useState("");
  const [periodo, setPeriodo] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);

  // Visor integrado de documentos (PDF / Imágenes)
  const [visorAbierto, setVisorAbierto] = useState(false);
  const [visorUrl, setVisorUrl] = useState<string | null>(null);
  const [visorDoc, setVisorDoc] = useState<DocumentoRegistro | null>(null);
  const [visorTipoNombre, setVisorTipoNombre] = useState("");
  const [cargandoVisor, setCargandoVisor] = useState(false);

  // Confirmación de borrado
  const [docParaEliminar, setDocParaEliminar] = useState<DocumentoRegistro | null>(null);

  const cargarExpediente = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/usuarios/${id}/expediente`);
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "No se pudo cargar el expediente");
      }
      setExpediente(data);
      if (data.en_egreso) {
        setTabActiva((prev) => (prev === "INGRESO" ? "EGRESO" : prev));
      } else {
        setTabActiva((prev) => (prev === "EGRESO" ? "INGRESO" : prev));
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo cargar el expediente",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    void cargarExpediente();
  }, [cargarExpediente]);

  // Limpiar blob URL al cerrar el visor
  useEffect(() => {
    if (!visorAbierto && visorUrl) {
      URL.revokeObjectURL(visorUrl);
      setVisorUrl(null);
      setVisorDoc(null);
    }
  }, [visorAbierto, visorUrl]);

  const abrirModalNuevo = (tipo: TipoDocumentoExpediente) => {
    setTipoSeleccionado(tipo);
    setDocumentoEditando(null);
    setArchivo(null);
    setFileInputKey((k) => k + 1);
    setFechaDocumento("");
    setFechaVencimiento("");
    setPeriodo("");
    setObservaciones("");
    setModalAbierto(true);
  };

  const abrirModalEditar = (tipo: TipoDocumentoExpediente, doc: DocumentoRegistro) => {
    setTipoSeleccionado(tipo);
    setDocumentoEditando(doc);
    setArchivo(null);
    setFileInputKey((k) => k + 1);
    setFechaDocumento(toDateInputValue(doc.fecha_documento));
    setFechaVencimiento(toDateInputValue(doc.fecha_vencimiento));
    setPeriodo(doc.periodo || "");
    setObservaciones(doc.observaciones || "");
    setModalAbierto(true);
  };

  const handleGuardarDocumento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !tipoSeleccionado) return;

    if (!documentoEditando && !archivo && !fechaDocumento && !periodo.trim() && !observaciones.trim()) {
      toast({
        title: "Datos requeridos",
        description: "Adjunta un archivo o ingresa al menos fecha, periodo u observaciones.",
        variant: "destructive",
      });
      return;
    }

    try {
      setGuardando(true);
      const formData = new FormData();
      if (!documentoEditando) {
        formData.append("id_tipo_documento", String(tipoSeleccionado.id_tipo_documento));
      }
      if (archivo) {
        formData.append("archivo", archivo);
      }
      formData.append("fecha_documento", fechaDocumento);
      formData.append("fecha_vencimiento", fechaVencimiento);
      formData.append("periodo", periodo.trim());
      formData.append("observaciones", observaciones.trim());

      const url = documentoEditando
        ? `${API_BASE_URL}/api/usuarios/${id}/documentos/${documentoEditando.id_documento}`
        : `${API_BASE_URL}/api/usuarios/${id}/documentos`;

      const response = await fetch(url, {
        method: documentoEditando ? "PUT" : "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Error al guardar el documento");
      }

      toast({
        title: documentoEditando ? "Registro actualizado" : "Documento guardado",
        description: `${tipoSeleccionado.nombre} guardado correctamente.`,
      });
      setModalAbierto(false);
      await cargarExpediente();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo guardar el documento",
        variant: "destructive",
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleVerEnModal = async (tipoNombre: string, doc: DocumentoRegistro) => {
    if (!id) return;
    try {
      setCargandoVisor(true);
      setVisorTipoNombre(tipoNombre);
      setVisorDoc(doc);
      setVisorAbierto(true);

      const response = await fetch(
        `${API_BASE_URL}/api/usuarios/${id}/documentos/${doc.id_documento}/archivo`
      );
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.message || "No se pudo obtener el archivo");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      setVisorUrl(objectUrl);
    } catch (error) {
      setVisorAbierto(false);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo abrir el archivo",
        variant: "destructive",
      });
    } finally {
      setCargandoVisor(false);
    }
  };

  const handleDescargarArchivo = async (doc: DocumentoRegistro) => {
    if (!id) return;
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/usuarios/${id}/documentos/${doc.id_documento}/archivo?download=1`
      );
      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(err.message || "No se pudo descargar el archivo");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = doc.nombre_original || `documento-${doc.id_documento}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 10000);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo descargar el archivo",
        variant: "destructive",
      });
    }
  };

  const confirmarEliminarDocumento = async () => {
    if (!id || !docParaEliminar) return;
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/usuarios/${id}/documentos/${docParaEliminar.id_documento}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "No se pudo eliminar el documento");
      }
      toast({
        title: "Registro eliminado",
        description: "El registro fue eliminado del expediente.",
      });
      setDocParaEliminar(null);
      await cargarExpediente();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al eliminar",
        variant: "destructive",
      });
    }
  };

  const toggleHistorial = (idTipo: number) => {
    setHistorialAbierto((prev) => {
      const next = new Set(prev);
      if (next.has(idTipo)) next.delete(idTipo);
      else next.add(idTipo);
      return next;
    });
  };

  const toggleCategoria = (catKey: string) => {
    setCategoriasColapsadas((prev) => {
      const next = new Set(prev);
      if (next.has(catKey)) next.delete(catKey);
      else next.add(catKey);
      return next;
    });
  };

  const getBordeEstadoClass = (item: TipoDocumentoExpediente) => {
    switch (item.estado) {
      case "completo":
      case "al_dia":
        return "border-l-4 border-l-emerald-500";
      case "vencido":
      case "faltante":
        return "border-l-4 border-l-rose-500";
      case "por_vencer":
      case "sin_archivo":
        return "border-l-4 border-l-amber-500";
      default:
        return item.total_registros > 0
          ? "border-l-4 border-l-emerald-500"
          : "border-l-4 border-l-muted-foreground/30";
    }
  };

  const renderEstadoBadge = (item: TipoDocumentoExpediente) => {
    switch (item.estado) {
      case "completo":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/15">
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            Cargado
          </Badge>
        );
      case "al_dia":
        return (
          <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30 hover:bg-sky-500/15">
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            Vigente (próx. {formatearFecha(item.fecha_vencimiento_efectiva)})
          </Badge>
        );
      case "vencido":
        return (
          <Badge variant="destructive">
            <AlertTriangle className="h-3.5 w-3.5 mr-1" />
            Vencido ({formatearFecha(item.fecha_vencimiento_efectiva)})
          </Badge>
        );
      case "por_vencer":
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/15">
            <Clock className="h-3.5 w-3.5 mr-1" />
            Por vencer ({formatearFecha(item.fecha_vencimiento_efectiva)})
          </Badge>
        );
      case "sin_archivo":
        return (
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/15">
            <AlertTriangle className="h-3.5 w-3.5 mr-1" />
            Falta adjuntar PDF/imagen
          </Badge>
        );
      case "faltante":
        return (
          <Badge className="bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30 hover:bg-rose-500/15">
            <AlertTriangle className="h-3.5 w-3.5 mr-1" />
            Falta subir
          </Badge>
        );
      default:
        return item.total_registros > 0 ? (
          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/15">
            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
            {item.total_registros} registro{item.total_registros > 1 ? "s" : ""}
          </Badge>
        ) : (
          <Badge variant="secondary" className="text-muted-foreground">
            Opcional
          </Badge>
        );
    }
  };

  const contarPendientesEtapa = (items: TipoDocumentoExpediente[]) =>
    items.filter((i) => ["faltante", "sin_archivo", "vencido", "por_vencer"].includes(i.estado)).length;

  const renderListaAgrupada = (itemsEtapa: TipoDocumentoExpediente[], etapaKey: string) => {
    const filtrados = itemsEtapa.filter(
      (item) =>
        item.nombre.toLowerCase().includes(busqueda.toLowerCase()) &&
        coincideFiltroEstado(item, filtroEstado)
    );

    if (filtrados.length === 0) {
      return (
        <Card>
          <CardContent className="py-10 text-center space-y-2">
            <p className="text-muted-foreground">
              No hay documentos que coincidan con el filtro seleccionado en esta pestaña.
            </p>
            {(busqueda || filtroEstado !== "todos") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setBusqueda("");
                  setFiltroEstado("todos");
                }}
              >
                Mostrar todos
              </Button>
            )}
          </CardContent>
        </Card>
      );
    }

    const grupos = agruparPorCategoria(filtrados);

    return (
      <div className="space-y-5">
        {grupos.map(({ categoria, items }) => {
          const catKey = `${etapaKey}-${categoria.id}`;
          const colapsada = categoriasColapsadas.has(catKey);
          const completosGrupo = items.filter(
            (i) =>
              i.estado === "completo" ||
              i.estado === "al_dia" ||
              (i.estado === "opcional" && i.total_registros > 0)
          ).length;
          const pendientesGrupo = contarPendientesEtapa(items);

          return (
            <Card key={catKey} className="overflow-hidden">
              <CardHeader
                role="button"
                tabIndex={0}
                onClick={() => toggleCategoria(catKey)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    toggleCategoria(catKey);
                  }
                }}
                className="py-3.5 px-4 bg-muted/40 hover:bg-muted/60 transition-colors cursor-pointer select-none border-b"
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2 flex-wrap">
                      <span>{categoria.titulo}</span>
                      <Badge variant="secondary" className="text-xs font-normal">
                        {completosGrupo}/{items.length} con soporte
                      </Badge>
                      {pendientesGrupo > 0 && (
                        <Badge variant="destructive" className="text-xs">
                          {pendientesGrupo} pendiente{pendientesGrupo > 1 ? "s" : ""}
                        </Badge>
                      )}
                    </CardTitle>
                    <p className="text-xs text-muted-foreground mt-0.5">{categoria.descripcion}</p>
                  </div>
                  <div className="text-muted-foreground shrink-0">
                    {colapsada ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
                  </div>
                </div>
              </CardHeader>

              {!colapsada && (
                <CardContent className="p-3 sm:p-4 space-y-2.5">
                  {items.map((item) => {
                    const ultimo = item.ultimo_documento;
                    const mostrarHistorial = historialAbierto.has(item.id_tipo_documento);
                    const periodicidad = formatearPeriodicidad(item.vigencia_meses);

                    return (
                      <div
                        key={item.id_tipo_documento}
                        className={`rounded-lg border bg-card p-3 sm:p-3.5 transition-colors ${getBordeEstadoClass(item)}`}
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm sm:text-base">{item.nombre}</span>
                              {renderEstadoBadge(item)}
                              {item.entidad_asociada && (
                                <Badge variant="outline" className="text-xs bg-primary/5 border-primary/30">
                                  <Building2 className="h-3 w-3 mr-1" />
                                  {item.entidad_asociada}
                                </Badge>
                              )}
                              {periodicidad && (
                                <Badge variant="outline" className="text-xs">
                                  {periodicidad}
                                </Badge>
                              )}
                              {item.permite_multiples && (
                                <Badge variant="outline" className="text-xs text-muted-foreground">
                                  Guarda historial
                                </Badge>
                              )}
                            </div>

                            {ultimo ? (
                              <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1">
                                {ultimo.periodo && (
                                  <span>
                                    Periodo: <strong className="text-foreground">{ultimo.periodo}</strong>
                                  </span>
                                )}
                                {ultimo.fecha_documento && (
                                  <span className="inline-flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    Fecha: <strong className="text-foreground">{formatearFecha(ultimo.fecha_documento)}</strong>
                                  </span>
                                )}
                                {item.fecha_vencimiento_efectiva && (
                                  <span>
                                    Próximo / Vence:{" "}
                                    <strong className="text-foreground">
                                      {formatearFecha(item.fecha_vencimiento_efectiva)}
                                    </strong>
                                  </span>
                                )}
                                {ultimo.nombre_original && (
                                  <span className="truncate max-w-[260px]" title={ultimo.nombre_original}>
                                    Archivo: <strong className="text-foreground">{ultimo.nombre_original}</strong>
                                    {ultimo.tamano_bytes ? ` (${formatearTamanoArchivo(ultimo.tamano_bytes)})` : ""}
                                  </span>
                                )}
                                {ultimo.observaciones && (
                                  <span className="italic">“{ultimo.observaciones}”</span>
                                )}
                              </div>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                {item.obligatorio
                                  ? "Aún no se ha cargado este soporte obligatorio."
                                  : "Sin registros cargados todavía."}
                              </p>
                            )}
                          </div>

                          {/* Acciones rápidas */}
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {ultimo?.ruta_archivo && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleVerEnModal(item.nombre, ultimo)}
                                >
                                  <Eye className="h-4 w-4 mr-1" />
                                  Ver
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDescargarArchivo(ultimo)}
                                  title="Descargar archivo"
                                >
                                  <Download className="h-4 w-4" />
                                </Button>
                              </>
                            )}

                            {ultimo && !ultimo.ruta_archivo && (
                              <Button
                                size="sm"
                                variant="default"
                                onClick={() => abrirModalEditar(item, ultimo)}
                              >
                                <Upload className="h-4 w-4 mr-1" />
                                Adjuntar archivo
                              </Button>
                            )}

                            {(item.permite_multiples || !ultimo || ultimo.ruta_archivo) && (
                              <Button
                                size="sm"
                                variant={ultimo?.ruta_archivo ? "secondary" : "default"}
                                onClick={() => abrirModalNuevo(item)}
                              >
                                {item.permite_multiples ? (
                                  <>
                                    <Plus className="h-4 w-4 mr-1" />
                                    Nuevo registro
                                  </>
                                ) : ultimo ? (
                                  <>
                                    <Upload className="h-4 w-4 mr-1" />
                                    Actualizar
                                  </>
                                ) : (
                                  <>
                                    <Upload className="h-4 w-4 mr-1" />
                                    Subir
                                  </>
                                )}
                              </Button>
                            )}

                            {item.total_registros > 0 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleHistorial(item.id_tipo_documento)}
                              >
                                <History className="h-4 w-4 mr-1" />
                                {mostrarHistorial ? "Ocultar" : `Historial (${item.total_registros})`}
                              </Button>
                            )}
                          </div>
                        </div>

                        {/* Historial desplegable */}
                        {mostrarHistorial && item.documentos.length > 0 && (
                          <div className="mt-3 pt-3 border-t space-y-2">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                              Historial cronológico ({item.documentos.length})
                            </p>
                            <div className="space-y-1.5">
                              {item.documentos.map((doc) => (
                                <div
                                  key={doc.id_documento}
                                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3 py-2 rounded-md bg-muted/40 border text-sm"
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <FileText className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                      <span className="font-medium truncate">
                                        {doc.nombre_original || "Registro de fecha / nota (sin archivo)"}
                                      </span>
                                      {doc.periodo && (
                                        <Badge variant="secondary" className="text-xs">
                                          {doc.periodo}
                                        </Badge>
                                      )}
                                      {!doc.es_vigente && (
                                        <Badge variant="outline" className="text-xs text-muted-foreground">
                                          Versión anterior
                                        </Badge>
                                      )}
                                    </div>
                                    <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5 pl-5">
                                      {doc.fecha_documento && (
                                        <span>Fecha: {formatearFecha(doc.fecha_documento)}</span>
                                      )}
                                      {doc.fecha_vencimiento && (
                                        <span>Vence: {formatearFecha(doc.fecha_vencimiento)}</span>
                                      )}
                                      {Boolean(doc.tamano_bytes) && (
                                        <span>{formatearTamanoArchivo(doc.tamano_bytes)}</span>
                                      )}
                                      <span>Subido: {formatearFecha(doc.fecha_subida)}</span>
                                      {doc.subido_por_nombre && <span>Por: {doc.subido_por_nombre}</span>}
                                      {doc.observaciones && <span>Obs: {doc.observaciones}</span>}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                                    {doc.ruta_archivo && (
                                      <>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleVerEnModal(item.nombre, doc)}
                                          title="Previsualizar"
                                        >
                                          <Eye className="h-4 w-4" />
                                        </Button>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          onClick={() => handleDescargarArchivo(doc)}
                                          title="Descargar"
                                        >
                                          <Download className="h-4 w-4" />
                                        </Button>
                                      </>
                                    )}
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => abrirModalEditar(item, doc)}
                                      title="Editar o adjuntar archivo"
                                    >
                                      <Edit className="h-4 w-4" />
                                    </Button>
                                    <SoloSuperAdmin>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setDocParaEliminar(doc)}
                                        title="Eliminar registro"
                                        className="text-destructive hover:text-destructive"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </Button>
                                    </SoloSuperAdmin>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    );
  };

  if (loading || !expediente) {
    return (
      <PageContainer>
        <PageTitle title="Expediente Documental" />
        <div className="py-12 text-center text-muted-foreground">Cargando expediente del colaborador...</div>
      </PageContainer>
    );
  }

  const { usuario, en_egreso, resumen, etapas } = expediente;
  const iniciales = `${usuario.nombre?.[0] || ""}${usuario.apellido?.[0] || ""}`.toUpperCase() || "U";
  const porcentajeCumplimiento =
    resumen.total_obligatorios > 0
      ? Math.round((resumen.total_completos / resumen.total_obligatorios) * 100)
      : 100;

  const pendIngreso = contarPendientesEtapa(etapas.INGRESO);
  const pendVigencia = contarPendientesEtapa(etapas.VIGENCIA);
  const pendEgreso = contarPendientesEtapa(etapas.EGRESO);

  const esImagenVisor = Boolean(visorDoc?.mime_type?.startsWith("image/"));

  return (
    <PageContainer>
      {/* Barra superior de navegación */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <Button variant="outline" size="sm" onClick={() => navigate("/dashboard/usuarios/ver-usuarios")}>
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Volver a Usuarios
        </Button>

        {esSuperAdmin && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(`/dashboard/usuarios/editar-usuarios/${usuario.id_usuarios}`)}
          >
            <Edit className="h-4 w-4 mr-1.5" />
            Editar Datos del Usuario
          </Button>
        )}
      </div>

      {/* Cabecera ejecutiva del empleado + progreso */}
      <Card className="mb-6">
        <CardContent className="pt-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="h-14 w-14 rounded-full bg-primary/15 text-primary flex items-center justify-center text-xl font-bold shrink-0">
                {iniciales}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                    {usuario.nombre} {usuario.apellido}
                  </h1>
                  <Badge
                    className={
                      en_egreso
                        ? "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                    }
                  >
                    {en_egreso ? (
                      <>
                        <ShieldAlert className="h-3.5 w-3.5 mr-1" />
                        {usuario.estado_nombre || "Inactivo / En Egreso"}
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-3.5 w-3.5 mr-1" />
                        {usuario.estado_nombre || "Activo"}
                      </>
                    )}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  Documento: <strong className="text-foreground">{usuario.documento}</strong> · Ingreso:{" "}
                  <strong className="text-foreground">{formatearFecha(usuario.dia_ingreso)}</strong>
                  {usuario.fecha_egreso && (
                    <>
                      {" "}
                      · Egreso: <strong className="text-foreground">{formatearFecha(usuario.fecha_egreso)}</strong>
                    </>
                  )}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {usuario.eps_nombre && (
                    <Badge variant="secondary" className="text-xs font-normal">
                      EPS: <strong className="ml-1">{usuario.eps_nombre}</strong>
                    </Badge>
                  )}
                  {usuario.arl_nombre && (
                    <Badge variant="secondary" className="text-xs font-normal">
                      ARL: <strong className="ml-1">{usuario.arl_nombre}</strong>
                    </Badge>
                  )}
                  {usuario.fondo_pensiones_nombre && (
                    <Badge variant="secondary" className="text-xs font-normal">
                      AFP: <strong className="ml-1">{usuario.fondo_pensiones_nombre}</strong>
                    </Badge>
                  )}
                  {usuario.caja_compensacion_nombre && (
                    <Badge variant="secondary" className="text-xs font-normal">
                      Caja: <strong className="ml-1">{usuario.caja_compensacion_nombre}</strong>
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Progreso global */}
            <div className="md:w-72 space-y-2 bg-muted/40 p-3.5 rounded-lg border">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground font-medium">
                  {en_egreso ? "Progreso de Egreso" : "Cumplimiento Obligatorio"}
                </span>
                <span className="font-bold">{porcentajeCumplimiento}%</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    porcentajeCumplimiento === 100
                      ? "bg-emerald-500"
                      : porcentajeCumplimiento >= 60
                      ? "bg-primary"
                      : "bg-amber-500"
                  }`}
                  style={{ width: `${porcentajeCumplimiento}%` }}
                />
              </div>
              <p className="text-xs text-muted-foreground">
                {resumen.total_completos} de {resumen.total_obligatorios} requisitos obligatorios al día
              </p>
            </div>
          </div>

          {/* Tarjetas KPI clicables para filtrar rápido */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <button
              type="button"
              onClick={() => setFiltroEstado("todos")}
              className={`text-left p-3 rounded-lg border transition-all ${
                filtroEstado === "todos"
                  ? "border-primary bg-primary/10 ring-1 ring-primary"
                  : "hover:bg-muted/50"
              }`}
            >
              <div className="text-xs text-muted-foreground">Vista general</div>
              <div className="text-lg font-bold mt-0.5">Todos</div>
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstado(filtroEstado === "pendientes" ? "todos" : "pendientes")}
              className={`text-left p-3 rounded-lg border transition-all ${
                filtroEstado === "pendientes"
                  ? "border-rose-500 bg-rose-500/10 ring-1 ring-rose-500"
                  : "hover:bg-muted/50"
              }`}
            >
              <div className="text-xs text-muted-foreground">Faltantes por subir</div>
              <div className="text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                {resumen.total_pendientes}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstado(filtroEstado === "vencimientos" ? "todos" : "vencimientos")}
              className={`text-left p-3 rounded-lg border transition-all ${
                filtroEstado === "vencimientos"
                  ? "border-amber-500 bg-amber-500/10 ring-1 ring-amber-500"
                  : "hover:bg-muted/50"
              }`}
            >
              <div className="text-xs text-muted-foreground">Vencidos / Próximos</div>
              <div className="text-lg font-bold text-amber-600 dark:text-amber-400 mt-0.5">
                {resumen.total_vencidos_o_proximos}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFiltroEstado(filtroEstado === "completos" ? "todos" : "completos")}
              className={`text-left p-3 rounded-lg border transition-all ${
                filtroEstado === "completos"
                  ? "border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500"
                  : "hover:bg-muted/50"
              }`}
            >
              <div className="text-xs text-muted-foreground">Completos / Al día</div>
              <div className="text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {resumen.total_completos}
              </div>
            </button>
          </div>
        </CardContent>
      </Card>

      {/* Buscador rápido */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar documento en el expediente (ej. cédula, EPS, examen médico, cesantías, dotaciones, paz y salvo)..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          className="pl-9 pr-9"
        />
        {busqueda && (
          <button
            type="button"
            onClick={() => setBusqueda("")}
            className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
            title="Limpiar búsqueda"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Pestañas por etapa */}
      <Tabs value={tabActiva} onValueChange={(v) => setTabActiva(v as "INGRESO" | "VIGENCIA" | "EGRESO")}>
        <TabsList className={`grid w-full h-auto p-1 ${en_egreso ? "grid-cols-1 sm:grid-cols-3" : "grid-cols-1 sm:grid-cols-2"}`}>
          <TabsTrigger value="INGRESO" className="py-2 flex items-center gap-2">
            <span>1. Ingreso y Vinculación</span>
            {pendIngreso > 0 ? (
              <Badge variant="destructive" className="text-[11px] px-1.5 py-0">
                {pendIngreso}
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[11px] px-1.5 py-0">
                {etapas.INGRESO.length}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger value="VIGENCIA" className="py-2 flex items-center gap-2">
            <span>2. Vigencia, Periódicos e Historial</span>
            {pendVigencia > 0 ? (
              <Badge variant="destructive" className="text-[11px] px-1.5 py-0">
                {pendVigencia}
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[11px] px-1.5 py-0">
                {etapas.VIGENCIA.length}
              </Badge>
            )}
          </TabsTrigger>

          {en_egreso && (
            <TabsTrigger value="EGRESO" className="py-2 flex items-center gap-2">
              <span>3. Egreso y Retiro</span>
              {pendEgreso > 0 ? (
                <Badge variant="destructive" className="text-[11px] px-1.5 py-0">
                  {pendEgreso}
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-[11px] px-1.5 py-0">
                  {etapas.EGRESO.length}
                </Badge>
              )}
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="INGRESO" className="mt-4">
          {renderListaAgrupada(etapas.INGRESO, "INGRESO")}
        </TabsContent>

        <TabsContent value="VIGENCIA" className="mt-4">
          {renderListaAgrupada(etapas.VIGENCIA, "VIGENCIA")}
        </TabsContent>

        {en_egreso && (
          <TabsContent value="EGRESO" className="mt-4 space-y-4">
            <div className="p-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-sm flex items-start gap-2.5">
              <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Etapa de Egreso habilitada</p>
                <p className="text-xs text-muted-foreground">
                  Como el colaborador se encuentra inactivo o tiene fecha de egreso registrada, las alertas del sistema ahora controlan exclusivamente estos soportes de salida.
                </p>
              </div>
            </div>
            {renderListaAgrupada(etapas.EGRESO, "EGRESO")}
          </TabsContent>
        )}
      </Tabs>

      {/* Modal para subir / registrar / editar documento */}
      <Dialog open={modalAbierto} onOpenChange={setModalAbierto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {documentoEditando ? "Actualizar registro" : "Subir o registrar"}: {tipoSeleccionado?.nombre}
            </DialogTitle>
            <DialogDescription>
              Puedes adjuntar un archivo PDF o imagen (JPG, PNG, WEBP, máx. 10 MB), o guardar primero la fecha y subir el soporte después.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleGuardarDocumento} className="space-y-4">
            {/* Zona visual de selección de archivo */}
            <div className="space-y-2">
              <Label>Archivo soporte {documentoEditando?.nombre_original ? "(reemplazar o adjuntar)" : "(opcional)"}</Label>
              <label
                htmlFor="archivo-expediente-input"
                className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed p-5 cursor-pointer transition-colors ${
                  archivo
                    ? "border-emerald-500/60 bg-emerald-500/5"
                    : "border-border hover:border-primary/60 hover:bg-muted/40"
                }`}
              >
                <Upload className="h-6 w-6 text-muted-foreground" />
                {archivo ? (
                  <div className="text-center">
                    <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                      {archivo.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatearTamanoArchivo(archivo.size)} · Haz clic para cambiar archivo
                    </p>
                  </div>
                ) : (
                  <div className="text-center">
                    <p className="text-sm font-medium">Haz clic aquí para seleccionar un archivo</p>
                    <p className="text-xs text-muted-foreground">
                      PDF, JPG, PNG o WEBP (hasta 10 MB)
                      {documentoEditando?.nombre_original
                        ? ` · Actual: ${documentoEditando.nombre_original}`
                        : ""}
                    </p>
                  </div>
                )}
                <input
                  key={fileInputKey}
                  id="archivo-expediente-input"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => setArchivo(e.target.files?.[0] || null)}
                />
              </label>
              {archivo && (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={() => {
                      setArchivo(null);
                      setFileInputKey((k) => k + 1);
                    }}
                  >
                    <X className="h-3.5 w-3.5 mr-1" />
                    Quitar archivo seleccionado
                  </Button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="fecha-doc">
                  Fecha del documento / examen {tipoSeleccionado?.requiere_fecha ? "*" : "(opcional)"}
                </Label>
                <Input
                  id="fecha-doc"
                  type="date"
                  value={fechaDocumento}
                  onChange={(e) => setFechaDocumento(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fecha-venc">Próximo examen / Vencimiento</Label>
                <Input
                  id="fecha-venc"
                  type="date"
                  value={fechaVencimiento}
                  onChange={(e) => setFechaVencimiento(e.target.value)}
                />
                {Boolean(tipoSeleccionado?.vigencia_meses) && (
                  <p className="text-[11px] text-muted-foreground">
                    Automático (+{tipoSeleccionado.vigencia_meses}m) si lo dejas vacío.
                  </p>
                )}
              </div>
            </div>

            {tipoSeleccionado?.permite_multiples && (
              <div className="space-y-1.5">
                <Label htmlFor="periodo-doc">Periodo / Identificador en historial</Label>
                <Input
                  id="periodo-doc"
                  value={periodo}
                  onChange={(e) => setPeriodo(e.target.value)}
                  placeholder={sugerenciaPeriodo(tipoSeleccionado.vigencia_meses)}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="obs-doc">Observaciones / Notas</Label>
              <Textarea
                id="obs-doc"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Ej. Apto sin restricciones, prórroga por 6 meses, entregado conforme..."
                rows={2}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalAbierto(false)} disabled={guardando}>
                Cancelar
              </Button>
              <Button type="submit" disabled={guardando}>
                {guardando ? "Guardando..." : documentoEditando ? "Guardar cambios" : "Guardar en expediente"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Visor integrado de PDF e Imágenes */}
      <Dialog open={visorAbierto} onOpenChange={setVisorAbierto}>
        <DialogContent className="max-w-4xl h-[85vh] flex flex-col">
          <DialogHeader className="shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
              <div>
                <DialogTitle>{visorTipoNombre}</DialogTitle>
                <DialogDescription>
                  {visorDoc?.nombre_original || "Archivo adjunto"}
                  {visorDoc?.fecha_documento ? ` · Fecha: ${formatearFecha(visorDoc.fecha_documento)}` : ""}
                </DialogDescription>
              </div>
              {visorDoc && (
                <div className="flex items-center gap-2">
                  {visorUrl && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => window.open(visorUrl, "_blank", "noopener,noreferrer")}
                    >
                      <ExternalLink className="h-4 w-4 mr-1" />
                      Pestaña nueva
                    </Button>
                  )}
                  <Button
                    variant="default"
                    size="sm"
                    onClick={() => handleDescargarArchivo(visorDoc)}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    Descargar
                  </Button>
                </div>
              )}
            </div>
          </DialogHeader>

          <div className="flex-1 min-h-0 rounded-md border bg-muted/30 overflow-hidden flex items-center justify-center">
            {cargandoVisor || !visorUrl ? (
              <p className="text-sm text-muted-foreground">Cargando vista previa...</p>
            ) : esImagenVisor ? (
              <img
                src={visorUrl}
                alt={visorDoc?.nombre_original || visorTipoNombre}
                className="max-h-full max-w-full object-contain p-2"
              />
            ) : (
              <iframe
                src={visorUrl}
                title={visorTipoNombre}
                className="w-full h-full border-0"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmación elegante para eliminar */}
      <ConfirmDialog
        open={Boolean(docParaEliminar)}
        onOpenChange={(open) => {
          if (!open) setDocParaEliminar(null);
        }}
        title="¿Eliminar registro del expediente?"
        description={`Se eliminará "${docParaEliminar?.nombre_original || "este registro"}" de forma permanente.`}
        confirmText="Sí, eliminar"
        onConfirm={confirmarEliminarDocumento}
      />
    </PageContainer>
  );
};

export default ExpedienteUsuario;
