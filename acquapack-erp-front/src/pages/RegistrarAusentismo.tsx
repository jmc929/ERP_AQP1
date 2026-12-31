import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarOff,
  Check,
  CheckCircle2,
  Clock,
  FileText,
  FileUp,
  Loader2,
  Lock,
  RotateCcw,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { getStoredUser } from "@/lib/auth";
import { API_BASE_URL } from "@/config/api";

interface MotivoAusentismo {
  id_motivo_ausentismo: number;
  nombre: string;
  activo: boolean;
}

type ModalidadAusentismo = "DIAS" | "HORAS" | null;

const MAX_PDF_FILES = 10;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

function formatearTamano(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function calcularDias(desde: string, hasta: string): number | null {
  if (!desde || !hasta) return null;
  const d1 = new Date(`${desde}T00:00:00Z`);
  const d2 = new Date(`${hasta}T00:00:00Z`);
  if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) {
    return null;
  }
  return Math.round((d2.getTime() - d1.getTime()) / (24 * 60 * 60 * 1000)) + 1;
}

function calcularMinutos(
  fechaDesde: string,
  horaDesde: string,
  fechaHasta: string,
  horaHasta: string
): number | null {
  if (!fechaDesde || !horaDesde || !fechaHasta || !horaHasta) return null;
  const inicio = new Date(`${fechaDesde}T${horaDesde}:00Z`);
  const fin = new Date(`${fechaHasta}T${horaHasta}:00Z`);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fin.getTime()) || fin <= inicio) {
    return null;
  }
  return Math.round((fin.getTime() - inicio.getTime()) / 60_000);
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

interface PasoHeaderProps {
  numero: number;
  titulo: string;
  subtitulo?: string;
  completado: boolean;
  extra?: React.ReactNode;
}

const PasoHeader = ({ numero, titulo, subtitulo, completado, extra }: PasoHeaderProps) => (
  <div className="flex items-start justify-between gap-2 mb-3">
    <div className="flex items-start gap-2.5 min-w-0">
      <div
        className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors ${
          completado
            ? "bg-emerald-600 text-white"
            : "bg-primary text-primary-foreground"
        }`}
      >
        {completado ? <Check className="h-4 w-4" /> : numero}
      </div>
      <div className="min-w-0">
        <h3 className="text-sm sm:text-base font-semibold text-foreground leading-tight">
          {titulo}
        </h3>
        {subtitulo && (
          <p className="text-xs text-muted-foreground mt-0.5">{subtitulo}</p>
        )}
      </div>
    </div>
    {extra && <div className="flex-shrink-0">{extra}</div>}
  </div>
);

const RegistrarAusentismo = () => {
  const { toast } = useToast();
  const usuario = useMemo(() => getStoredUser(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const paso2Ref = useRef<HTMLDivElement>(null);
  const paso3Ref = useRef<HTMLDivElement>(null);
  const paso4Ref = useRef<HTMLDivElement>(null);

  const [motivos, setMotivos] = useState<MotivoAusentismo[]>([]);
  const [cargandoMotivos, setCargandoMotivos] = useState(true);

  const [modalidad, setModalidad] = useState<ModalidadAusentismo>(null);
  const [fechaDesde, setFechaDesde] = useState("");
  const [horaDesde, setHoraDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [horaHasta, setHoraHasta] = useState("");
  const [idMotivo, setIdMotivo] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [archivosPdf, setArchivosPdf] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);

  const incluyeHoras = modalidad === "HORAS";

  const nombreTrabajador = useMemo(() => {
    const partes = [usuario?.nombre, usuario?.apellido].filter(Boolean).join(" ").trim();
    return partes || "Usuario en sesión";
  }, [usuario]);

  const diasCalculados = useMemo(
    () => (modalidad === "DIAS" ? calcularDias(fechaDesde, fechaHasta) : null),
    [modalidad, fechaDesde, fechaHasta]
  );

  const minutosCalculados = useMemo(
    () =>
      modalidad === "HORAS"
        ? calcularMinutos(fechaDesde, horaDesde, fechaHasta, horaHasta)
        : null,
    [modalidad, fechaDesde, horaDesde, fechaHasta, horaHasta]
  );

  const rangoFechasInvalido = useMemo(() => {
    if (!fechaDesde || !fechaHasta) return false;
    if (fechaHasta < fechaDesde) return true;
    if (modalidad === "HORAS" && horaDesde && horaHasta) {
      return calcularMinutos(fechaDesde, horaDesde, fechaHasta, horaHasta) === null;
    }
    return false;
  }, [modalidad, fechaDesde, horaDesde, fechaHasta, horaHasta]);

  const etiquetaDuracion = useMemo(() => {
    if (modalidad === "HORAS" && minutosCalculados !== null) {
      return formatearMinutos(minutosCalculados);
    }
    if (modalidad === "DIAS" && diasCalculados !== null) {
      return `${diasCalculados} ${diasCalculados === 1 ? "día" : "días"}`;
    }
    return null;
  }, [modalidad, minutosCalculados, diasCalculados]);

  // Estado de desbloqueo progresivo paso a paso (en la misma pantalla)
  const paso1Completo = modalidad !== null;
  const inicioPaso2Completo =
    modalidad === "DIAS"
      ? Boolean(fechaDesde)
      : modalidad === "HORAS"
        ? Boolean(fechaDesde && horaDesde)
        : false;
  const paso2Completo =
    paso1Completo &&
    !rangoFechasInvalido &&
    (modalidad === "DIAS"
      ? Boolean(fechaDesde && fechaHasta)
      : Boolean(fechaDesde && horaDesde && fechaHasta && horaHasta && minutosCalculados !== null));
  const paso3Completo = paso2Completo && Boolean(idMotivo);

  const pasoActualNumero = !paso1Completo
    ? 1
    : !paso2Completo
      ? 2
      : !paso3Completo
        ? 3
        : 4;

  // Desplazamiento suave al desbloquear cada nuevo paso (muy cómodo en celular)
  const pasoAnteriorRef = useRef<number>(1);
  useEffect(() => {
    if (pasoActualNumero > pasoAnteriorRef.current) {
      const targetRef =
        pasoActualNumero === 2
          ? paso2Ref
          : pasoActualNumero === 3
            ? paso3Ref
            : pasoActualNumero === 4
              ? paso4Ref
              : null;
      if (targetRef?.current) {
        window.setTimeout(() => {
          targetRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 120);
      }
    }
    pasoAnteriorRef.current = pasoActualNumero;
  }, [pasoActualNumero]);

  useEffect(() => {
    let mounted = true;
    const cargarMotivos = async () => {
      try {
        setCargandoMotivos(true);
        const res = await fetch(`${API_BASE_URL}/api/ausentismo/motivos`);
        const data = await res.json();
        if (mounted && res.ok && data.success) {
          setMotivos(data.motivos || []);
        } else if (mounted) {
          throw new Error(data.message || "No se pudieron cargar los motivos");
        }
      } catch (error) {
        if (mounted) {
          toast({
            title: "Error al cargar motivos",
            description: error instanceof Error ? error.message : "Intenta recargar la página",
            variant: "destructive",
          });
        }
      } finally {
        if (mounted) setCargandoMotivos(false);
      }
    };

    void cargarMotivos();
    return () => {
      mounted = false;
    };
  }, [toast]);

  const handleSeleccionarModalidad = (nuevaModalidad: "DIAS" | "HORAS") => {
    setModalidad(nuevaModalidad);
    if (nuevaModalidad === "DIAS") {
      setHoraDesde("");
      setHoraHasta("");
    }
  };

  const handleSeleccionarPdfs = (event: React.ChangeEvent<HTMLInputElement>) => {
    const seleccionados = Array.from(event.target.files || []);
    if (seleccionados.length === 0) return;

    const validos: File[] = [];
    const errores: string[] = [];

    for (const file of seleccionados) {
      const esPdf =
        file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (!esPdf) {
        errores.push(`"${file.name}" no es un archivo PDF`);
        continue;
      }
      if (file.size > MAX_PDF_BYTES) {
        errores.push(`"${file.name}" supera el límite de 10 MB`);
        continue;
      }
      const yaExiste = archivosPdf.some(
        (prev) =>
          prev.name === file.name &&
          prev.size === file.size &&
          prev.lastModified === file.lastModified
      );
      if (!yaExiste) {
        validos.push(file);
      }
    }

    if (archivosPdf.length + validos.length > MAX_PDF_FILES) {
      errores.push(`Puedes adjuntar máximo ${MAX_PDF_FILES} archivos PDF por registro`);
    }

    if (errores.length > 0) {
      toast({
        title: "Revisa los archivos seleccionados",
        description: errores[0],
        variant: "destructive",
      });
    }

    const disponibles = Math.max(0, MAX_PDF_FILES - archivosPdf.length);
    if (validos.length > 0 && disponibles > 0) {
      setArchivosPdf((prev) => [...prev, ...validos.slice(0, disponibles)]);
    }

    event.target.value = "";
  };

  const quitarPdf = (index: number) => {
    setArchivosPdf((prev) => prev.filter((_, idx) => idx !== index));
  };

  const limpiarFormulario = () => {
    setModalidad(null);
    setFechaDesde("");
    setHoraDesde("");
    setFechaHasta("");
    setHoraHasta("");
    setIdMotivo("");
    setObservaciones("");
    setArchivosPdf([]);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!paso3Completo) {
      toast({
        title: "Completa los pasos anteriores",
        description: "Verifica el tipo de ausencia, las fechas/horas y el motivo.",
        variant: "destructive",
      });
      return;
    }

    try {
      setEnviando(true);
      const formData = new FormData();
      formData.append("fecha_desde", fechaDesde);
      formData.append("fecha_hasta", fechaHasta);
      formData.append("incluye_horas", String(incluyeHoras));
      if (incluyeHoras) {
        formData.append("hora_desde", horaDesde);
        formData.append("hora_hasta", horaHasta);
      }
      formData.append("id_motivo_ausentismo", idMotivo);
      if (observaciones.trim()) {
        formData.append("observaciones", observaciones.trim());
      }
      for (const archivo of archivosPdf) {
        formData.append("archivos", archivo);
      }

      const response = await fetch(`${API_BASE_URL}/api/ausentismo`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.success) {
        throw new Error(data.message || "No se pudo registrar el ausentismo");
      }

      toast({
        title: "Ausentismo registrado",
        description:
          archivosPdf.length > 0
            ? `Tu reporte fue guardado con ${archivosPdf.length} archivo(s) PDF.`
            : "Tu reporte de ausentismo fue guardado correctamente.",
      });
      limpiarFormulario();
    } catch (error) {
      toast({
        title: "Error al registrar",
        description: error instanceof Error ? error.message : "Intenta nuevamente",
        variant: "destructive",
      });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <PageContainer className="max-w-2xl mx-auto pb-10">
      {/* Encabezado */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
            <CalendarOff className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <PageTitle title="Registrar Ausentismo" />
            <p className="text-xs sm:text-sm text-muted-foreground -mt-1">
              Completa cada paso para desbloquear el siguiente.
            </p>
          </div>
        </div>

        {paso1Completo && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={limpiarFormulario}
            disabled={enviando}
            className="gap-1.5 text-xs text-muted-foreground flex-shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar
          </Button>
        )}
      </div>

      {/* Barra de progreso paso a paso */}
      <div className="flex items-center gap-2">
        {[1, 2, 3, 4].map((num) => {
          const completado =
            (num === 1 && paso1Completo) ||
            (num === 2 && paso2Completo) ||
            (num === 3 && paso3Completo);
          const activo = num === pasoActualNumero;
          return (
            <div
              key={num}
              className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                completado
                  ? "bg-emerald-500"
                  : activo
                    ? "bg-primary"
                    : "bg-muted"
              }`}
            />
          );
        })}
      </div>

      {/* Tarjeta fija de Trabajador (solo lectura) */}
      <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-xs font-semibold uppercase tracking-wide text-primary flex items-center gap-1.5">
            <UserCheck className="h-4 w-4" />
            Trabajador
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground bg-background/80 px-2 py-0.5 rounded-full border border-border">
            <Lock className="h-3 w-3" />
            No modificable
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <p className="text-base sm:text-lg font-semibold text-foreground break-words">
            {nombreTrabajador}
          </p>
          {usuario?.documento && (
            <span className="text-xs sm:text-sm text-muted-foreground font-mono">
              Doc: {usuario.documento}
            </span>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* PASO 1: Elegir si es por días completos o por horas */}
        <Card className="border-border/80 shadow-sm">
          <CardContent className="p-4 sm:p-5">
            <PasoHeader
              numero={1}
              titulo="¿Tu ausentismo es por días o por horas?"
              subtitulo="Selecciona una opción para continuar."
              completado={paso1Completo}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSeleccionarModalidad("DIAS")}
                className={`relative rounded-xl border-2 p-4 text-left transition-all flex items-start gap-3 ${
                  modalidad === "DIAS"
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <div
                  className={`h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    modalidad === "DIAS"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm sm:text-base text-foreground">
                    Por días completos
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Incapacidades o ausencias de 1 o varios días completos.
                  </p>
                </div>
                {modalidad === "DIAS" && (
                  <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSeleccionarModalidad("HORAS")}
                className={`relative rounded-xl border-2 p-4 text-left transition-all flex items-start gap-3 ${
                  modalidad === "HORAS"
                    ? "border-primary bg-primary/5 shadow-sm"
                    : "border-border hover:border-primary/40 hover:bg-muted/30"
                }`}
              >
                <div
                  className={`h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                    modalidad === "HORAS"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <Clock className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm sm:text-base text-foreground">
                    Por horas (hora exacta)
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Permisos por horas, citas médicas, turno nocturno o días + horas.
                  </p>
                </div>
                {modalidad === "HORAS" && (
                  <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
                )}
              </button>
            </div>
          </CardContent>
        </Card>

        {/* PASO 2: Fechas (y horas si aplica) — se desbloquea al elegir Paso 1 */}
        {paso1Completo && (
          <div
            ref={paso2Ref}
            className="animate-in fade-in slide-in-from-top-3 duration-300"
          >
            <Card className="border-border/80 shadow-sm">
              <CardContent className="p-4 sm:p-5 space-y-4">
                <PasoHeader
                  numero={2}
                  titulo={
                    modalidad === "HORAS"
                      ? "Indica el inicio y el fin con hora exacta"
                      : "Selecciona las fechas del ausentismo"
                  }
                  subtitulo={
                    modalidad === "HORAS"
                      ? "Primero pon cuándo inicia y luego se habilita cuándo termina."
                      : "Primero elige la fecha desde y luego se habilita la fecha hasta."
                  }
                  completado={paso2Completo}
                  extra={
                    etiquetaDuracion ? (
                      <Badge
                        variant="secondary"
                        className="px-2.5 py-1 text-xs sm:text-sm font-semibold bg-primary/10 text-primary border border-primary/20"
                      >
                        {modalidad === "HORAS" ? (
                          <Clock className="h-3.5 w-3.5 mr-1" />
                        ) : (
                          <CalendarDays className="h-3.5 w-3.5 mr-1" />
                        )}
                        {etiquetaDuracion}
                      </Badge>
                    ) : undefined
                  }
                />

                {modalidad === "DIAS" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="fecha-desde" className="text-sm font-medium">
                        Fecha desde <span className="text-destructive">*</span>
                      </Label>
                      <Input
                        id="fecha-desde"
                        type="date"
                        value={fechaDesde}
                        onChange={(e) => {
                          const nuevaDesde = e.target.value;
                          setFechaDesde(nuevaDesde);
                          if (!nuevaDesde) {
                            setFechaHasta("");
                          } else if (fechaHasta && fechaHasta < nuevaDesde) {
                            setFechaHasta(nuevaDesde);
                          }
                        }}
                        required
                        className="h-11 text-base"
                      />
                    </div>

                    {inicioPaso2Completo && (
                      <div className="space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
                        <Label htmlFor="fecha-hasta" className="text-sm font-medium">
                          Fecha hasta <span className="text-destructive">*</span>
                        </Label>
                        <Input
                          id="fecha-hasta"
                          type="date"
                          min={fechaDesde || undefined}
                          value={fechaHasta}
                          onChange={(e) => setFechaHasta(e.target.value)}
                          required
                          className={`h-11 text-base ${
                            rangoFechasInvalido
                              ? "border-destructive focus-visible:ring-destructive"
                              : ""
                          }`}
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Sub-bloque Inicio */}
                    <div className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Inicio (Desde)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="fecha-desde" className="text-sm font-medium">
                            Fecha desde <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="fecha-desde"
                            type="date"
                            value={fechaDesde}
                            onChange={(e) => {
                              const nuevaDesde = e.target.value;
                              setFechaDesde(nuevaDesde);
                              if (!nuevaDesde) {
                                setFechaHasta("");
                              } else if (!fechaHasta || fechaHasta < nuevaDesde) {
                                setFechaHasta(nuevaDesde);
                              }
                            }}
                            required
                            className="h-11 text-base"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="hora-desde" className="text-sm font-medium">
                            Hora desde <span className="text-destructive">*</span>
                          </Label>
                          <Input
                            id="hora-desde"
                            type="time"
                            value={horaDesde}
                            onChange={(e) => setHoraDesde(e.target.value)}
                            disabled={!fechaDesde}
                            required
                            className="h-11 text-base"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Sub-bloque Fin — se desbloquea al completar Fecha y Hora desde */}
                    {inicioPaso2Completo && (
                      <div className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Fin (Hasta)
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <Label htmlFor="fecha-hasta" className="text-sm font-medium">
                              Fecha hasta <span className="text-destructive">*</span>
                            </Label>
                            <Input
                              id="fecha-hasta"
                              type="date"
                              min={fechaDesde || undefined}
                              value={fechaHasta}
                              onChange={(e) => setFechaHasta(e.target.value)}
                              required
                              className={`h-11 text-base ${
                                rangoFechasInvalido
                                  ? "border-destructive focus-visible:ring-destructive"
                                  : ""
                              }`}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label htmlFor="hora-hasta" className="text-sm font-medium">
                              Hora hasta <span className="text-destructive">*</span>
                            </Label>
                            <Input
                              id="hora-hasta"
                              type="time"
                              value={horaHasta}
                              onChange={(e) => setHoraHasta(e.target.value)}
                              required
                              className={`h-11 text-base ${
                                rangoFechasInvalido
                                  ? "border-destructive focus-visible:ring-destructive"
                                  : ""
                              }`}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {rangoFechasInvalido && (
                  <p className="text-xs text-destructive font-medium">
                    {modalidad === "HORAS"
                      ? "La fecha y hora de fin deben ser posteriores a la fecha y hora de inicio."
                      : "La fecha hasta debe ser igual o posterior a la fecha desde."}
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* PASO 3: Motivo del ausentismo — se desbloquea al completar Paso 2 */}
        {paso2Completo && (
          <div
            ref={paso3Ref}
            className="animate-in fade-in slide-in-from-top-3 duration-300"
          >
            <Card className="border-border/80 shadow-sm">
              <CardContent className="p-4 sm:p-5">
                <PasoHeader
                  numero={3}
                  titulo="Selecciona el motivo del ausentismo"
                  subtitulo="Toca la opción que corresponda a tu ausencia."
                  completado={paso3Completo}
                />

                {cargandoMotivos ? (
                  <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Cargando motivos...
                  </div>
                ) : motivos.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">
                    No hay motivos activos configurados. Contacta a Gestión Humana.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {motivos.map((motivo) => {
                      const seleccionado = idMotivo === String(motivo.id_motivo_ausentismo);
                      return (
                        <button
                          key={motivo.id_motivo_ausentismo}
                          type="button"
                          onClick={() => setIdMotivo(String(motivo.id_motivo_ausentismo))}
                          className={`rounded-xl border-2 px-4 py-3.5 text-left transition-all flex items-center justify-between gap-2 ${
                            seleccionado
                              ? "border-primary bg-primary/5 text-primary shadow-sm font-semibold"
                              : "border-border hover:border-primary/40 hover:bg-muted/30 text-foreground font-medium"
                          }`}
                        >
                          <span className="text-sm sm:text-base break-words">
                            {motivo.nombre}
                          </span>
                          {seleccionado && (
                            <CheckCircle2 className="h-5 w-5 text-primary flex-shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* PASO 4: Observaciones, Soportes PDF (opcionales) y Enviar — se desbloquea al completar Paso 3 */}
        {paso3Completo && (
          <div
            ref={paso4Ref}
            className="animate-in fade-in slide-in-from-top-3 duration-300"
          >
            <Card className="border-border/80 shadow-sm">
              <CardContent className="p-4 sm:p-5 space-y-5">
                <PasoHeader
                  numero={4}
                  titulo="Observaciones y soportes PDF"
                  subtitulo="Ambos campos son opcionales. Cuando estés listo, envía tu reporte."
                  completado={false}
                />

                {/* Observaciones */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="observaciones-ausentismo" className="text-sm font-medium">
                      Observaciones{" "}
                      <span className="text-xs font-normal text-muted-foreground">(Opcional)</span>
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      {observaciones.length}/2000
                    </span>
                  </div>
                  <Textarea
                    id="observaciones-ausentismo"
                    value={observaciones}
                    onChange={(e) => setObservaciones(e.target.value.slice(0, 2000))}
                    placeholder="Agrega detalles adicionales si lo consideras necesario..."
                    rows={3}
                    className="text-base resize-y min-h-[92px]"
                  />
                </div>

                {/* Soportes PDF múltiples */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <Label className="text-sm font-medium">
                      Soportes en PDF{" "}
                      <span className="text-xs font-normal text-muted-foreground">
                        (Opcional · Puedes subir varios)
                      </span>
                    </Label>
                    <span className="text-xs text-muted-foreground">
                      {archivosPdf.length}/{MAX_PDF_FILES} archivos
                    </span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    multiple
                    onChange={handleSeleccionarPdfs}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={enviando || archivosPdf.length >= MAX_PDF_FILES}
                    className="w-full rounded-xl border-2 border-dashed border-border hover:border-primary/60 hover:bg-primary/5 transition-colors p-4 sm:p-5 text-center flex flex-col items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="h-10 w-10 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                      <FileUp className="h-5 w-5" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm sm:text-base font-medium text-foreground">
                        {archivosPdf.length > 0
                          ? "Toca aquí para agregar más archivos PDF"
                          : "Toca aquí para subir uno o varios PDF"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Solo formato .PDF · Máximo 10 MB por archivo
                      </p>
                    </div>
                  </button>

                  {archivosPdf.length > 0 && (
                    <ul className="space-y-2 pt-1">
                      {archivosPdf.map((file, index) => (
                        <li
                          key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="h-9 w-9 rounded-lg bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center flex-shrink-0">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">
                                {file.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                PDF · {formatearTamano(file.size)}
                              </p>
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            onClick={() => quitarPdf(index)}
                            disabled={enviando}
                            aria-label={`Quitar ${file.name}`}
                            className="h-9 w-9 flex-shrink-0 text-muted-foreground hover:text-destructive"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Botón enviar */}
                <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 border-t border-border/60">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={limpiarFormulario}
                    disabled={enviando}
                    className="w-full sm:w-auto h-11"
                  >
                    Reiniciar
                  </Button>
                  <Button
                    type="submit"
                    disabled={enviando}
                    className="w-full sm:w-auto sm:min-w-[230px] h-12 text-base font-semibold gap-2"
                  >
                    {enviando ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Guardando...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Registrar Ausentismo
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </form>
    </PageContainer>
  );
};

export default RegistrarAusentismo;
