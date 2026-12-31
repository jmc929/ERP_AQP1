import { ReactNode } from "react";
import { usePermisos } from "@/hooks/use-permisos";

/**
 * Muestra su contenido solo a Super Administradores. Se usa para las acciones de eliminar,
 * que el backend rechaza con 403 para cualquier otro rol sin importar sus permisos.
 */
const SoloSuperAdmin = ({ children }: { children: ReactNode }) => {
  const { esSuperAdmin } = usePermisos();
  return esSuperAdmin ? <>{children}</> : null;
};

export default SoloSuperAdmin;
