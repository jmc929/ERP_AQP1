import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import ConfirmDialog from "@/components/ConfirmDialog";
import SoloSuperAdmin from "@/components/SoloSuperAdmin";
import { useToast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/config/api";

interface EliminarRegistroButtonProps {
  /** Ruta del API, por ejemplo `/api/bodegas/5` */
  endpoint: string;
  /** Tipo de registro con artículo, por ejemplo "la bodega" */
  tipo: string;
  nombre: string;
  onEliminado: () => void;
  disabled?: boolean;
  variant?: "ghost" | "outline";
}

/** Botón de eliminación definitiva con confirmación, visible solo para Super Administradores. */
const EliminarRegistroButton = ({
  endpoint,
  tipo,
  nombre,
  onEliminado,
  disabled = false,
  variant = "ghost",
}: EliminarRegistroButtonProps) => {
  const { toast } = useToast();
  const [confirmando, setConfirmando] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  const eliminar = async () => {
    try {
      setEliminando(true);
      const response = await fetch(`${API_BASE_URL}${endpoint}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.message || "No se pudo eliminar el registro");
      }

      toast({ title: "Éxito", description: data.message || "Registro eliminado" });
      onEliminado();
    } catch (error) {
      toast({
        title: "No se pudo eliminar",
        description: error instanceof Error ? error.message : "Error al eliminar",
        variant: "destructive",
      });
    } finally {
      setEliminando(false);
    }
  };

  return (
    <SoloSuperAdmin>
      <Button
        variant={variant}
        size="sm"
        onClick={() => setConfirmando(true)}
        disabled={disabled || eliminando}
        title="Eliminar definitivamente"
        aria-label={`Eliminar ${tipo} ${nombre}`}
        className="text-destructive hover:text-destructive"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
      <ConfirmDialog
        open={confirmando}
        onOpenChange={setConfirmando}
        title={`¿Eliminar ${tipo}?`}
        description={`Se eliminará "${nombre}" de forma permanente. Esta acción no se puede deshacer.`}
        confirmText="Sí, eliminar"
        onConfirm={() => void eliminar()}
      />
    </SoloSuperAdmin>
  );
};

export default EliminarRegistroButton;
