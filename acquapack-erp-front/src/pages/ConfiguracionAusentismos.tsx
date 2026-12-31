import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Check,
  Cog,
  Edit,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import FormCard from "@/components/FormCard";
import TableCard from "@/components/TableCard";
import SoloSuperAdmin from "@/components/SoloSuperAdmin";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { TableCell, TableRow } from "@/components/ui/table";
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
import { API_BASE_URL } from "@/config/api";

interface MotivoAusentismo {
  id_motivo_ausentismo: number;
  nombre: string;
  activo: boolean;
  total_ausentismos?: number;
}

const ConfiguracionAusentismos = () => {
  const { toast } = useToast();

  const [motivos, setMotivos] = useState<MotivoAusentismo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [guardandoNuevo, setGuardandoNuevo] = useState(false);

  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [editandoNombre, setEditandoNombre] = useState("");
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);

  const [motivoAEliminar, setMotivoAEliminar] = useState<MotivoAusentismo | null>(null);
  const [eliminando, setEliminando] = useState(false);

  const cargarMotivos = useCallback(async () => {
    try {
      setCargando(true);
      const res = await fetch(`${API_BASE_URL}/api/ausentismo/motivos?incluir_inactivos=1`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudieron cargar los motivos");
      }
      setMotivos(data.motivos || []);
    } catch (error) {
      toast({
        title: "Error al cargar",
        description: error instanceof Error ? error.message : "Error de conexión",
        variant: "destructive",
      });
    } finally {
      setCargando(false);
    }
  }, [toast]);

  useEffect(() => {
    void cargarMotivos();
  }, [cargarMotivos]);

  const handleCrearMotivo = async (event: React.FormEvent) => {
    event.preventDefault();
    const limpio = nuevoNombre.trim();
    if (!limpio) {
      toast({
        title: "Nombre requerido",
        description: "Escribe el nombre del motivo de ausentismo.",
        variant: "destructive",
      });
      return;
    }

    try {
      setGuardandoNuevo(true);
      const res = await fetch(`${API_BASE_URL}/api/ausentismo/motivos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: limpio, activo: true }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudo crear el motivo");
      }

      toast({
        title: "Motivo agregado",
        description: `"${limpio}" ya está disponible en el formulario de ausentismos.`,
      });
      setNuevoNombre("");
      await cargarMotivos();
    } catch (error) {
      toast({
        title: "No se pudo crear",
        description: error instanceof Error ? error.message : "Error inesperado",
        variant: "destructive",
      });
    } finally {
      setGuardandoNuevo(false);
    }
  };

  const iniciarEdicion = (motivo: MotivoAusentismo) => {
    setEditandoId(motivo.id_motivo_ausentismo);
    setEditandoNombre(motivo.nombre);
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setEditandoNombre("");
  };

  const guardarEdicion = async (motivo: MotivoAusentismo) => {
    const limpio = editandoNombre.trim();
    if (!limpio) {
      toast({
        title: "Nombre requerido",
        description: "El nombre del motivo no puede estar vacío.",
        variant: "destructive",
      });
      return;
    }

    try {
      setGuardandoEdicion(true);
      const res = await fetch(
        `${API_BASE_URL}/api/ausentismo/motivos/${motivo.id_motivo_ausentismo}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ nombre: limpio, activo: motivo.activo }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudo actualizar el motivo");
      }

      toast({ title: "Motivo actualizado", description: `Guardado como "${limpio}".` });
      cancelarEdicion();
      await cargarMotivos();
    } catch (error) {
      toast({
        title: "Error al actualizar",
        description: error instanceof Error ? error.message : "Error inesperado",
        variant: "destructive",
      });
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const toggleActivo = async (motivo: MotivoAusentismo, nuevoEstado: boolean) => {
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/ausentismo/motivos/${motivo.id_motivo_ausentismo}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activo: nuevoEstado }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudo cambiar el estado del motivo");
      }

      setMotivos((prev) =>
        prev.map((m) =>
          m.id_motivo_ausentismo === motivo.id_motivo_ausentismo
            ? { ...m, activo: nuevoEstado }
            : m
        )
      );
      toast({
        title: nuevoEstado ? "Motivo activado" : "Motivo desactivado",
        description: nuevoEstado
          ? `"${motivo.nombre}" volverá a mostrarse en el formulario.`
          : `"${motivo.nombre}" ya no aparecerá para nuevos registros.`,
      });
    } catch (error) {
      toast({
        title: "Error al cambiar estado",
        description: error instanceof Error ? error.message : "Error inesperado",
        variant: "destructive",
      });
    }
  };

  const confirmarEliminarMotivo = async () => {
    if (!motivoAEliminar) return;
    try {
      setEliminando(true);
      const res = await fetch(
        `${API_BASE_URL}/api/ausentismo/motivos/${motivoAEliminar.id_motivo_ausentismo}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudo eliminar el motivo");
      }

      toast({
        title: "Motivo eliminado",
        description: `"${motivoAEliminar.nombre}" fue eliminado permanentemente.`,
      });
      setMotivoAEliminar(null);
      await cargarMotivos();
    } catch (error) {
      toast({
        title: "No se pudo eliminar",
        description: error instanceof Error ? error.message : "Error inesperado",
        variant: "destructive",
      });
    } finally {
      setEliminando(false);
    }
  };

  const headers = ["Motivo", "Estado", "Registros asociados", "Acciones"];

  return (
    <PageContainer className="max-w-4xl mx-auto">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
          <Cog className="h-6 w-6" />
        </div>
        <div>
          <PageTitle title="Configuración de Ausentismos" />
          <p className="text-sm text-muted-foreground -mt-1">
            Administra los motivos disponibles para registrar ausentismos.
          </p>
        </div>
      </div>

      <FormCard title="Agregar nuevo motivo">
        <form onSubmit={handleCrearMotivo} className="flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1 w-full space-y-1.5">
            <Label htmlFor="nuevo-motivo">Nombre del motivo</Label>
            <Input
              id="nuevo-motivo"
              value={nuevoNombre}
              onChange={(e) => setNuevoNombre(e.target.value)}
              placeholder="Ej. Licencia de maternidad, Calamidad doméstica..."
              maxLength={120}
              className="h-11 text-base"
            />
          </div>
          <Button
            type="submit"
            disabled={guardandoNuevo}
            className="w-full sm:w-auto h-11 gap-2 px-5"
          >
            {guardandoNuevo ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            Agregar motivo
          </Button>
        </form>
      </FormCard>

      <TableCard
        headers={headers}
        emptyMessage={
          cargando
            ? "Cargando motivos..."
            : motivos.length === 0
              ? "No hay motivos registrados."
              : undefined
        }
      >
        {motivos.map((motivo) => {
          const enEdicion = editandoId === motivo.id_motivo_ausentismo;
          const tieneRegistros = (motivo.total_ausentismos || 0) > 0;

          return (
            <TableRow key={motivo.id_motivo_ausentismo}>
              <TableCell className="font-medium border-r border-border">
                {enEdicion ? (
                  <Input
                    value={editandoNombre}
                    onChange={(e) => setEditandoNombre(e.target.value)}
                    maxLength={120}
                    className="h-9 max-w-sm"
                    autoFocus
                  />
                ) : (
                  <span className={!motivo.activo ? "text-muted-foreground line-through" : ""}>
                    {motivo.nombre}
                  </span>
                )}
              </TableCell>
              <TableCell className="border-r border-border whitespace-nowrap">
                <div className="flex items-center gap-2">
                  <Switch
                    checked={motivo.activo}
                    onCheckedChange={(checked) => void toggleActivo(motivo, checked)}
                    aria-label={`Cambiar estado de ${motivo.nombre}`}
                  />
                  <Badge variant={motivo.activo ? "default" : "secondary"}>
                    {motivo.activo ? "Activo" : "Inactivo"}
                  </Badge>
                </div>
              </TableCell>
              <TableCell className="border-r border-border whitespace-nowrap">
                <Badge variant="outline">{motivo.total_ausentismos ?? 0}</Badge>
              </TableCell>
              <TableCell className="whitespace-nowrap">
                <div className="flex items-center gap-1.5">
                  {enEdicion ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        disabled={guardandoEdicion}
                        onClick={() => void guardarEdicion(motivo)}
                        className="h-8 gap-1"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Guardar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={guardandoEdicion}
                        onClick={cancelarEdicion}
                        className="h-8"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => iniciarEdicion(motivo)}
                        title="Editar nombre"
                        className="h-8"
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <SoloSuperAdmin>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={tieneRegistros}
                          onClick={() => setMotivoAEliminar(motivo)}
                          title={
                            tieneRegistros
                              ? "No se puede eliminar porque ya tiene ausentismos registrados; puedes desactivarlo."
                              : "Eliminar motivo permanentemente"
                          }
                          className="h-8 text-destructive hover:text-destructive hover:bg-destructive/10 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </SoloSuperAdmin>
                    </>
                  )}
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableCard>

      {/* Modal de confirmación crítica (MAYÚSCULAS Y ROJO) solo para Super Administrador */}
      <AlertDialog
        open={Boolean(motivoAEliminar)}
        onOpenChange={(open) => {
          if (!open && !eliminando) setMotivoAEliminar(null);
        }}
      >
        <AlertDialogContent className="border-2 border-red-600 dark:border-red-500">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600 dark:text-red-400 font-extrabold uppercase tracking-wide text-lg">
              <AlertTriangle className="h-6 w-6 flex-shrink-0" />
              ¡ELIMINACIÓN PERMANENTE DE MOTIVO!
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-3 pt-2">
                <div className="rounded-lg border-2 border-red-600/80 bg-red-50 dark:bg-red-950/60 p-3.5">
                  <p className="text-sm font-extrabold uppercase tracking-wide text-red-700 dark:text-red-300 leading-relaxed">
                    ¡ATENCIÓN! SE ELIMINARÁ PERMANENTEMENTE EL MOTIVO &quot;
                    {motivoAEliminar?.nombre}&quot;. ESTA ACCIÓN NO SE PUEDE DESHACER.
                  </p>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={eliminando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={eliminando}
              onClick={(e) => {
                e.preventDefault();
                void confirmarEliminarMotivo();
              }}
              className="bg-red-600 text-white hover:bg-red-700 font-extrabold uppercase tracking-wide"
            >
              {eliminando ? "ELIMINANDO..." : "SÍ, ELIMINAR PERMANENTEMENTE"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </PageContainer>
  );
};

export default ConfiguracionAusentismos;
