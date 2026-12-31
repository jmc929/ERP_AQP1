import { useNavigate } from "react-router-dom";
import { ArrowLeft, Users, Cog, Receipt, CalendarOff, Plus } from "lucide-react";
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
  "usuarios" | "nomina" | "ausentismo",
  { titulo: string; opciones: SubmoduloOption[] }
> = {
  usuarios: {
    titulo: "Usuarios",
    opciones: [
      { title: "Crear Usuarios", icon: Users, path: "/dashboard/usuarios/crear-usuarios" },
      { title: "Ver Usuarios", icon: Users, path: "/dashboard/usuarios/ver-usuarios" },
      { title: "Configuración de Usuarios", icon: Cog, path: "/dashboard/usuarios/configuracion" },
    ],
  },
  nomina: {
    titulo: "Nómina",
    opciones: [
      { title: "Hacer Nómina", icon: Receipt, path: "/dashboard/nomina/hacer-nomina" },
      { title: "Ver Nóminas", icon: Receipt, path: "/dashboard/nomina/ver-nominas" },
      { title: "Configuración de Nómina", icon: Cog, path: "/dashboard/nomina/configuracion" },
    ],
  },
  ausentismo: {
    titulo: "Ausentismo",
    opciones: [
      { title: "Registrar Ausentismo", icon: Plus, path: "/dashboard/ausentismo/registrar" },
      { title: "Ver Ausentismos", icon: CalendarOff, path: "/dashboard/ausentismo/ver" },
      { title: "Configuración de Ausentismos", icon: Cog, path: "/dashboard/ausentismo/configuracion" },
    ],
  },
};

interface GestionHumanaSubmoduloProps {
  tipo: "usuarios" | "nomina" | "ausentismo";
}

const GestionHumanaSubmodulo = ({ tipo }: GestionHumanaSubmoduloProps) => {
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
            navigate("/dashboard", { state: { selectedModule: "gestion-humana" } })
          }
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a Gestión Humana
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

export default GestionHumanaSubmodulo;
