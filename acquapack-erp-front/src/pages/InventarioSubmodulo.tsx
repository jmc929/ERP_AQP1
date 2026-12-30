import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Edit,
  Archive,
  Cog,
  Tag,
  Package,
  Plus,
  MinusCircle,
  BarChart3,
} from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import ModuleCard from "@/components/ModuleCard";
import { Button } from "@/components/ui/button";
import { usePermisos } from "@/hooks/use-permisos";

interface SubmoduloOption {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
}

const SUBMODULOS: Record<
  "productos" | "bodegas" | "conteo",
  { titulo: string; opciones: SubmoduloOption[] }
> = {
  productos: {
    titulo: "Productos",
    opciones: [
      { title: "Catálogo General", icon: BookOpen, path: "/dashboard/productos/catalogo-general" },
      { title: "Crear / Editar Productos", icon: Edit, path: "/dashboard/productos/crear-editar" },
      { title: "Ver Productos Archivados", icon: Archive, path: "/dashboard/productos/archivados" },
      { title: "Configuración de Productos", icon: Cog, path: "/dashboard/productos/configuracion" },
      { title: "Etiqueta y Códigos", icon: Tag, path: "/dashboard/productos/etiqueta-codigos" },
    ],
  },
  bodegas: {
    titulo: "Bodegas",
    opciones: [
      { title: "Ver Inventario (Bodegas)", icon: Package, path: "/dashboard/inventario/ver-inventario" },
      { title: "Traslados entre Bodegas", icon: Package, path: "/dashboard/inventario/traslados-bodegas" },
      { title: "Gestionar Bodegas", icon: Package, path: "/dashboard/inventario/gestionar-bodegas" },
    ],
  },
  conteo: {
    titulo: "Conteo Fin de Año",
    opciones: [
      { title: "Contar Inventario", icon: Plus, path: "/dashboard/conteo/contar" },
      { title: "Corregir Conteo (Restar)", icon: MinusCircle, path: "/dashboard/conteo/corregir" },
      { title: "Resultados y Excel", icon: BarChart3, path: "/dashboard/conteo/resultados" },
    ],
  },
};

interface InventarioSubmoduloProps {
  tipo: "productos" | "bodegas" | "conteo";
}

const InventarioSubmodulo = ({ tipo }: InventarioSubmoduloProps) => {
  const navigate = useNavigate();
  const { puedeAccederRuta } = usePermisos();
  const config = SUBMODULOS[tipo];
  const opcionesVisibles = config.opciones.filter((option) =>
    puedeAccederRuta(option.path)
  );

  return (
    <PageContainer>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-2">
        <PageTitle title={config.titulo} />
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate("/dashboard", { state: { selectedModule: "inventario" } })
          }
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a Inventario y Productos
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {opcionesVisibles.map((option) => (
          <ModuleCard
            key={option.path}
            title={option.title}
            icon={option.icon}
            onClick={() => navigate(option.path)}
          />
        ))}
      </div>
    </PageContainer>
  );
};

export default InventarioSubmodulo;
