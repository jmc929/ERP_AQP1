import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FolderOpen,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

interface Pendiente {
  tipo: string;
  mensaje: string;
  prioridad: "alta" | "media" | "baja";
  etapa?: "INGRESO" | "VIGENCIA" | "EGRESO";
  categoria?: string;
}

interface AlertaUsuario {
  id_usuarios: number;
  documento: string;
  nombre: string;
  apellido: string;
  nombre_completo: string;
  estado_nombre?: string | null;
  en_egreso?: boolean;
  pendientes: Pendiente[];
  total_pendientes: number;
}

interface UsuarioAlertasCardProps {
  alertas: AlertaUsuario[];
}

const PRIORIDAD_ORDEN: Record<string, number> = { alta: 0, media: 1, baja: 2 };
const MAX_CHIPS_VISIBLES = 4;

const UsuarioAlertasCard = ({ alertas }: UsuarioAlertasCardProps) => {
  const navigate = useNavigate();
  const [alertasOcultas, setAlertasOcultas] = useState<Set<number>>(new Set());
  const [usuariosExpandidos, setUsuariosExpandidos] = useState<Set<number>>(new Set());
  const [desplegado, setDesplegado] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<"todos" | "activos" | "egreso">("todos");

  if (!alertas || alertas.length === 0) {
    return (
      <Card>
        <CardHeader className="py-4">
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            Alertas Documentales de Usuarios
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground text-center py-2 text-sm">
            ¡Excelente! Todos los usuarios tienen su expediente documental al día.
          </p>
        </CardContent>
      </Card>
    );
  }

  const ocultarAlerta = (idUsuario: number) => {
    setAlertasOcultas((prev) => new Set(prev).add(idUsuario));
  };

  const toggleExpandirUsuario = (idUsuario: number) => {
    setUsuariosExpandidos((prev) => {
      const next = new Set(prev);
      if (next.has(idUsuario)) next.delete(idUsuario);
      else next.add(idUsuario);
      return next;
    });
  };

  const alertasNoOcultas = alertas.filter((a) => !alertasOcultas.has(a.id_usuarios));
  const totalActivosConAlerta = alertasNoOcultas.filter((a) => !a.en_egreso).length;
  const totalEgresoConAlerta = alertasNoOcultas.filter((a) => Boolean(a.en_egreso)).length;

  const alertasVisibles = alertasNoOcultas.filter((a) => {
    if (filtroTipo === "activos") return !a.en_egreso;
    if (filtroTipo === "egreso") return Boolean(a.en_egreso);
    return true;
  });

  const alertasAlta = alertasVisibles.filter((a) => a.pendientes.some((p) => p.prioridad === "alta"));
  const alertasMedia = alertasVisibles.filter(
    (a) =>
      a.pendientes.some((p) => p.prioridad === "media") &&
      !a.pendientes.some((p2) => p2.prioridad === "alta")
  );
  const alertasBaja = alertasVisibles.filter(
    (a) => !a.pendientes.some((p) => p.prioridad === "alta" || p.prioridad === "media")
  );

  const getPrioridadColor = (prioridad: string) => {
    switch (prioridad) {
      case "alta":
        return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30";
      case "media":
        return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30";
      default:
        return "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30";
    }
  };

  const getPrioridadIcon = (prioridad: string) => {
    if (prioridad === "alta") return <AlertTriangle className="h-3.5 w-3.5 shrink-0" />;
    return <Clock className="h-3.5 w-3.5 shrink-0" />;
  };

  const renderUsuarioAlertaCard = (
    alerta: AlertaUsuario,
    borderClass: string,
    badgeVariant: "destructive" | "outline"
  ) => {
    const pendientesOrdenados = [...alerta.pendientes].sort(
      (a, b) => (PRIORIDAD_ORDEN[a.prioridad] ?? 3) - (PRIORIDAD_ORDEN[b.prioridad] ?? 3)
    );
    const expandido = usuariosExpandidos.has(alerta.id_usuarios);
    const mostrados = expandido
      ? pendientesOrdenados
      : pendientesOrdenados.slice(0, MAX_CHIPS_VISIBLES);
    const ocultosCount = pendientesOrdenados.length - mostrados.length;

    return (
      <Card key={alerta.id_usuarios} className={`border-l-4 ${borderClass} relative`}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => ocultarAlerta(alerta.id_usuarios)}
          className="absolute top-2 right-2 h-6 w-6 p-0 text-muted-foreground"
          title="Ocultar temporalmente"
        >
          <X className="h-4 w-4" />
        </Button>

        <CardContent className="py-3.5 px-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex-1 pr-6 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h4 className="font-semibold text-sm">{alerta.nombre_completo}</h4>
                <span className="text-xs text-muted-foreground">Doc: {alerta.documento}</span>
                {alerta.en_egreso ? (
                  <Badge variant="outline" className="text-[11px] border-purple-500/50 text-purple-700 dark:text-purple-400 bg-purple-500/10">
                    Egreso pendiente
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[11px] font-normal">
                    Activo
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {mostrados.map((pendiente, idx) => (
                  <Badge
                    key={`${pendiente.tipo}-${idx}`}
                    variant="outline"
                    className={`text-xs font-normal ${getPrioridadColor(pendiente.prioridad)}`}
                  >
                    {getPrioridadIcon(pendiente.prioridad)}
                    <span className="ml-1">{pendiente.mensaje}</span>
                  </Badge>
                ))}

                {ocultosCount > 0 && (
                  <button
                    type="button"
                    onClick={() => toggleExpandirUsuario(alerta.id_usuarios)}
                    className="text-xs px-2.5 py-0.5 rounded-full border bg-muted/60 hover:bg-muted font-medium transition-colors"
                  >
                    +{ocultosCount} más
                  </button>
                )}

                {expandido && pendientesOrdenados.length > MAX_CHIPS_VISIBLES && (
                  <button
                    type="button"
                    onClick={() => toggleExpandirUsuario(alerta.id_usuarios)}
                    className="text-xs px-2.5 py-0.5 rounded-full border bg-muted/60 hover:bg-muted text-muted-foreground transition-colors"
                  >
                    Ver menos
                  </button>
                )}
              </div>
            </div>

            <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0 pr-6 sm:pr-5">
              <Badge variant={badgeVariant} className="text-xs">
                {alerta.total_pendientes} pendiente{alerta.total_pendientes > 1 ? "s" : ""}
              </Badge>
              <Button
                variant="default"
                size="sm"
                className="h-8 text-xs"
                onClick={() => navigate(`/dashboard/usuarios/expediente/${alerta.id_usuarios}`)}
              >
                <FolderOpen className="h-3.5 w-3.5 mr-1.5" />
                Ir al Expediente
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader
          role="button"
          tabIndex={0}
          aria-expanded={desplegado}
          onClick={() => setDesplegado((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setDesplegado((prev) => !prev);
            }
          }}
          className="py-4 cursor-pointer select-none transition-colors hover:bg-muted/50 rounded-t-lg"
        >
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="flex items-center gap-2 flex-wrap text-base sm:text-lg">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              <span>Alertas Documentales de Usuarios</span>
              {alertasAlta.length > 0 && (
                <Badge variant="destructive" className="text-xs">
                  {alertasAlta.length} alta{alertasAlta.length > 1 ? "s" : ""}
                </Badge>
              )}
              {alertasMedia.length > 0 && (
                <Badge variant="outline" className="text-xs border-amber-500/50 text-amber-700 dark:text-amber-400 bg-amber-500/10">
                  {alertasMedia.length} media{alertasMedia.length > 1 ? "s" : ""}
                </Badge>
              )}
              <Badge variant="secondary" className="text-xs">
                {alertasNoOcultas.length} usuario{alertasNoOcultas.length !== 1 ? "s" : ""}
              </Badge>
            </CardTitle>
            <div className="flex items-center gap-1 text-sm text-muted-foreground shrink-0">
              <span>{desplegado ? "Ocultar" : "Revisar alertas"}</span>
              {desplegado ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
            </div>
          </div>
        </CardHeader>

        {desplegado && (
          <CardContent className="space-y-4 border-t pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={filtroTipo === "todos" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setFiltroTipo("todos")}
                >
                  Todos ({alertasNoOcultas.length})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={filtroTipo === "activos" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setFiltroTipo("activos")}
                >
                  Activos ({totalActivosConAlerta})
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={filtroTipo === "egreso" ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setFiltroTipo("egreso")}
                >
                  En Egreso ({totalEgresoConAlerta})
                </Button>
              </div>
            </div>

            <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
              {alertasAlta.map((alerta) =>
                renderUsuarioAlertaCard(alerta, "border-l-rose-500", "destructive")
              )}
              {alertasMedia.map((alerta) =>
                renderUsuarioAlertaCard(alerta, "border-l-amber-500", "outline")
              )}
              {alertasBaja.map((alerta) =>
                renderUsuarioAlertaCard(alerta, "border-l-sky-500", "outline")
              )}
            </div>
          </CardContent>
        )}
      </Card>
    </div>
  );
};

export default UsuarioAlertasCard;
