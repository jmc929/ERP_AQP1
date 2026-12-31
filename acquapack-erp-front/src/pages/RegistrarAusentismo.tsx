import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  CalendarOff,
  CheckCircle2,
  Clock,
  FileText,
  FileUp,
  Loader2,
  Lock,
  Send,
  UserCheck,
  X,
} from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { getStoredUser } from "@/lib/auth";
import { API_BASE_URL } from "@/config/api";

interface MotivoAusentismo {
  id_motivo_ausentismo: number;
  nombre: string;
  activo: boolean;
}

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

const RegistrarAusentismo = () => {
  const { toast } = useToast();
  const usuario = useMemo(() => getStoredUser(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [motivos, setMotivos] = useState<MotivoAusentismo[]>([]);
  const [cargandoMotivos, setCargandoMotivos] = useState(true);

  const [incluyeHoras, setIncluyeHoras] = useState(false);
  const [fechaDesde, setFechaDesde] = useState("");
  const [horaDesde, setHoraDesde] = useState("");
  const [fechaHasta, setFechaHasta] = useState("");
  const [horaHasta, setHoraHasta] = useState("");
  const [idMotivo, setIdMotivo] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [archivosPdf, setArchivosPdf] = useState<File[]>([]);
  const [enviando, setEnviando] = useState(false);

  const nombreTrabajador = useMemo(() => {
    const partes = [usuario?.nombre, usuario?.apellido].filter(Boolean).join(" ").trim();
    return partes || "Usuario en sesión";
  }, [usuario]);

  const diasCalculados = useMemo(
    () => (incluyeHoras ? null : calcularDias(fechaDesde, fechaHasta)),
    [incluyeHoras, fechaDesde, fechaHasta]
  );

  const minutosCalculados = useMemo(
    () =>
      incluyeHoras ? calcularMinutos(fechaDesde, horaDesde, fechaHasta, horaHasta) : null,
    [incluyeHoras, fechaDesde, horaDesde, fechaHasta, horaHasta]
  );

  const rangoFechasInvalido = useMemo(() => {
    if (!fechaDesde || !fechaHasta) return false;
    if (fechaHasta < fechaDesde) return true;
    if (incluyeHoras && horaDesde && horaHasta) {
      return calcularMinutos(fechaDesde, horaDesde, fechaHasta, horaHasta) === null;
    }
    return false;
  }, [incluyeHoras, fechaDesde, horaDesde, fechaHasta, horaHasta]);

  const etiquetaDuracion = useMemo(() => {
    if (incluyeHoras && minutosCalculados !== null) {
      return formatearMinutos(minutosCalculados);
    }
    if (!incluyeHoras && diasCalculados !== null) {
      return `${diasCalculados} ${diasCalculados === 1 ? "día" : "días"}`;
    }
    return null;
  }, [incluyeHoras, minutosCalculados, diasCalculados]);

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

    // Permitir volver a seleccionar el mismo archivo si se eliminó
    event.target.value = "";
  };

  const quitarPdf = (index: number) => {
    setArchivosPdf((prev) => prev.filter((_, idx) => idx !== index));
  };

  const limpiarFormulario = () => {
    setIncluyeHoras(false);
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

    if (!fechaDesde || !fechaHasta) {
      toast({
        title: "Fechas incompletas",
        description: "Debes seleccionar la fecha desde y la fecha hasta.",
        variant: "destructive",
      });
      return;
    }

    if (incluyeHoras && (!horaDesde || !horaHasta)) {
      toast({
        title: "Horas incompletas",
        description: "Debes indicar tanto la hora de inicio como la hora de fin.",
        variant: "destructive",
      });
      return;
    }

    if (rangoFechasInvalido) {
      toast({
        title: "Rango inválido",
        description: incluyeHoras
          ? "La fecha y hora de fin deben ser posteriores a la fecha y hora de inicio."
          : "La fecha hasta no puede ser anterior a la fecha desde.",
        variant: "destructive",
      });
      return;
    }

    if (!idMotivo) {
      toast({
        title: "Motivo requerido",
        description: "Selecciona el motivo del ausentismo.",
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
    <PageContainer className="max-w-3xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
          <CalendarOff className="h-6 w-6" />
        </div>
        <div>
          <PageTitle title="Registrar Ausentismo" />
          <p className="text-sm text-muted-foreground -mt-1">
            Reporta tu ausencia con las fechas, el motivo y los soportes PDF si cuentas con ellos.
          </p>
        </div>
      </div>

      <Card className="border-border/80 shadow-sm overflow-hidden">
        <CardHeader className="bg-muted/35 border-b border-border/60 pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-lg">Formulario de Ausentismo</CardTitle>
              <CardDescription className="mt-0.5">
                Los campos marcados con <span className="text-destructive font-semibold">*</span> son obligatorios.
              </CardDescription>
            </div>
            {etiquetaDuracion && (
              <Badge
                variant="secondary"
                className="w-fit px-3 py-1.5 text-sm font-semibold bg-primary/10 text-primary border border-primary/20"
              >
                {incluyeHoras ? (
                  <Clock className="h-4 w-4 mr-1.5" />
                ) : (
                  <CalendarDays className="h-4 w-4 mr-1.5" />
                )}
                {etiquetaDuracion}
              </Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Trabajador (solo lectura, tomado automáticamente de la sesión) */}
            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 sm:p-4">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <Label className="text-xs font-semibold uppercase tracking-wide text-primary flex items-center gap-1.5">
                  <UserCheck className="h-4 w-4" />
                  Trabajador
                </Label>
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

            {/* Selector de modalidad: Días completos vs Con hora exacta */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Tipo de duración</Label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-muted/60 border border-border">
                <button
                  type="button"
                  onClick={() => {
                    setIncluyeHoras(false);
                    setHoraDesde("");
                    setHoraHasta("");
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-all ${
                    !incluyeHoras
                      ? "bg-background text-primary shadow-sm border border-border/80"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <CalendarDays className="h-4 w-4 flex-shrink-0" />
                  <span>Días completos</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIncluyeHoras(true)}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-all ${
                    incluyeHoras
                      ? "bg-background text-primary shadow-sm border border-border/80"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Clock className="h-4 w-4 flex-shrink-0" />
                  <span>Con hora exacta</span>
                </button>
              </div>
              {incluyeHoras && (
                <p className="text-xs text-muted-foreground">
                  Ideal para permisos por horas, turno nocturno o ausencias que inician o terminan a
                  una hora específica.
                </p>
              )}
            </div>

            {/* Rango de fechas (y horas cuando aplica) */}
            {!incluyeHoras ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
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
                      if (nuevaDesde && (!fechaHasta || fechaHasta < nuevaDesde)) {
                        setFechaHasta(nuevaDesde);
                      }
                    }}
                    required
                    className="h-11 text-base"
                  />
                </div>

                <div className="space-y-2">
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
                      rangoFechasInvalido ? "border-destructive focus-visible:ring-destructive" : ""
                    }`}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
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
                          if (nuevaDesde && (!fechaHasta || fechaHasta < nuevaDesde)) {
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
                        required
                        className="h-11 text-base"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-3">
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
              </div>
            )}

            {rangoFechasInvalido && (
              <p className="text-xs text-destructive font-medium -mt-2">
                {incluyeHoras
                  ? "La fecha y hora de fin deben ser posteriores a la fecha y hora de inicio."
                  : "La fecha hasta debe ser igual o posterior a la fecha desde."}
              </p>
            )}

            {/* Motivo */}
            <div className="space-y-2">
              <Label htmlFor="motivo-ausentismo" className="text-sm font-medium">
                Motivo del ausentismo <span className="text-destructive">*</span>
              </Label>
              <Select
                value={idMotivo}
                onValueChange={setIdMotivo}
                disabled={cargandoMotivos || motivos.length === 0}
              >
                <SelectTrigger id="motivo-ausentismo" className="h-11 text-base">
                  <SelectValue
                    placeholder={
                      cargandoMotivos
                        ? "Cargando motivos..."
                        : motivos.length === 0
                          ? "No hay motivos activos disponibles"
                          : "Selecciona un motivo"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {motivos.map((motivo) => (
                    <SelectItem
                      key={motivo.id_motivo_ausentismo}
                      value={String(motivo.id_motivo_ausentismo)}
                      className="py-2.5 text-base"
                    >
                      {motivo.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Observaciones (opcional) */}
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
                placeholder="Agrega detalles adicionales si lo consideras necesario (ej. número de incapacidad, horario del permiso, etc.)"
                rows={3}
                className="text-base resize-y min-h-[96px]"
              />
            </div>

            {/* Soportes PDF (opcionales, múltiples) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-1">
                <Label className="text-sm font-medium">
                  Soportes en PDF{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (Opcional · Puedes subir varios archivos PDF)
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
                className="w-full rounded-xl border-2 border-dashed border-border hover:border-primary/60 hover:bg-primary/5 transition-colors p-5 text-center flex flex-col items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <div className="h-11 w-11 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                  <FileUp className="h-5 w-5" />
                </div>
                <div className="space-y-0.5">
                  <p className="text-sm sm:text-base font-medium text-foreground">
                    {archivosPdf.length > 0
                      ? "Toca aquí para agregar más archivos PDF"
                      : "Toca aquí para seleccionar uno o varios PDF"}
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

            {/* Acciones */}
            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 border-t border-border/60">
              <Button
                type="button"
                variant="outline"
                onClick={limpiarFormulario}
                disabled={enviando}
                className="w-full sm:w-auto h-11"
              >
                Limpiar
              </Button>
              <Button
                type="submit"
                disabled={enviando || rangoFechasInvalido || cargandoMotivos}
                className="w-full sm:w-auto sm:min-w-[220px] h-11 text-base font-semibold gap-2"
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
          </form>
        </CardContent>
      </Card>

      <div className="flex items-start gap-2.5 text-xs text-muted-foreground px-1">
        <CheckCircle2 className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
        <p>
          Tu registro queda asociado automáticamente a tu cuenta y será revisado por el equipo de
          Gestión Humana y SST.
        </p>
      </div>
    </PageContainer>
  );
};

export default RegistrarAusentismo;
