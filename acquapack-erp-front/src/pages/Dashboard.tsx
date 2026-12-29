import { useState, useEffect, useRef } from "react";
import { useNavigate, Outlet, useLocation } from "react-router-dom";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { User, ShoppingCart, TrendingUp, Package, DollarSign, Settings, LogOut, Home, Search, Box, Users, CheckSquare, BookOpen, Edit, Cog, Tag, Archive, FileText, StickyNote, Menu, Receipt, Factory, Plus, Wallet, Sun, Moon, ChevronLeft, ChevronRight, ChevronDown, Timer, BarChart3, ClipboardList, MinusCircle, CalendarOff, HardHat, HeartHandshake, FileSignature } from "lucide-react";
import ModuleCard from "@/components/ModuleCard";
import DashboardHome from "@/components/DashboardHome";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useIsMobile } from "@/hooks/use-mobile";
import { clearAuthSession, isSuperAdminUser } from "@/lib/auth";
import { API_BASE_URL } from "@/config/api";

type Module = "gestion-humana" | "produccion" | "inventario" | "compras" | "ventas" | "cajas" | "gestion-tareas" | "notas" | "documentos" | "conteo-inventario" | null;

interface ModuleOption {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  path: string;
  badge?: string;
  children?: ModuleOption[];
}

interface SearchResult {
  type: "module" | "option";
  moduleId: Module;
  optionIndex?: number;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  path?: string;
}

const modules = [
  { id: "gestion-humana" as Module, name: "Gestión Humana", icon: Users },
  { id: "produccion" as Module, name: "Producción", icon: Factory },
  { id: "conteo-inventario" as Module, name: "Conteo Fin de Año", icon: ClipboardList },
  { id: "inventario" as Module, name: "Inventario y Productos", icon: Package },
  { id: "compras" as Module, name: "Compras", icon: ShoppingCart },
  { id: "ventas" as Module, name: "Ventas", icon: TrendingUp },
  { id: "cajas" as Module, name: "Cajas", icon: Wallet },
  { id: "gestion-tareas" as Module, name: "Gestión de Tareas", icon: CheckSquare },
  { id: "notas" as Module, name: "Notas", icon: StickyNote },
  { id: "documentos" as Module, name: "Documentos", icon: FileText },
];

const moduleOptions: Record<Exclude<Module, null>, ModuleOption[]> = {
  "gestion-humana": [
    {
      title: "Usuarios",
      icon: Users,
      path: "/dashboard/gestion-humana/usuarios",
      children: [
        { title: "Crear Usuarios", icon: Users, path: "/dashboard/usuarios/crear-usuarios" },
        { title: "Ver Usuarios", icon: Users, path: "/dashboard/usuarios/ver-usuarios" },
        { title: "Configuración de Usuarios", icon: Cog, path: "/dashboard/usuarios/configuracion" },
      ],
    },
    {
      title: "Nómina",
      icon: Receipt,
      path: "/dashboard/gestion-humana/nomina",
      children: [
        { title: "Hacer Nómina", icon: Receipt, path: "/dashboard/nomina/hacer-nomina" },
        { title: "Ver Nóminas", icon: Receipt, path: "/dashboard/nomina/ver-nominas" },
        { title: "Configuración de Nómina", icon: Cog, path: "/dashboard/nomina/configuracion" },
      ],
    },
    { title: "Ausentismo", icon: CalendarOff, path: "/dashboard/gestion-humana/ausentismo", badge: "En construcción" },
    { title: "SST", icon: HardHat, path: "/dashboard/gestion-humana/sst", badge: "En construcción" },
    { title: "Bienestar", icon: HeartHandshake, path: "/dashboard/gestion-humana/bienestar", badge: "En construcción" },
    { title: "Contratación", icon: FileSignature, path: "/dashboard/gestion-humana/contratacion", badge: "En construcción" },
  ],
  produccion: [
    { title: "Agregar Producción", icon: Plus, path: "/dashboard/produccion/agregar" },
    { title: "Agregar Paro de Máquina", icon: Timer, path: "/dashboard/produccion/paro-maquina" },
    { title: "Ver Producción", icon: Factory, path: "/dashboard/produccion/ver" },
    { title: "Informes de Producción", icon: BarChart3, path: "/dashboard/produccion/informes" },
    { title: "Ver Paros", icon: Timer, path: "/dashboard/produccion/ver-paros" },
    { title: "Corregir Producción", icon: Factory, path: "/dashboard/produccion/corregir" },
    { title: "Configuración de Producción", icon: Cog, path: "/dashboard/produccion/configuracion" },
  ],
  "conteo-inventario": [
    { title: "Contar Inventario", icon: Plus, path: "/dashboard/conteo/contar" },
    { title: "Corregir Conteo (Restar)", icon: MinusCircle, path: "/dashboard/conteo/corregir" },
    { title: "Resultados y Excel", icon: BarChart3, path: "/dashboard/conteo/resultados" },
  ],
  inventario: [
    {
      title: "Productos",
      icon: Box,
      path: "/dashboard/inventario/productos",
      children: [
        { title: "Catálogo General", icon: BookOpen, path: "/dashboard/productos/catalogo-general" },
        { title: "Crear / Editar Productos", icon: Edit, path: "/dashboard/productos/crear-editar" },
        { title: "Ver Productos Archivados", icon: Archive, path: "/dashboard/productos/archivados" },
        { title: "Configuración de Productos", icon: Cog, path: "/dashboard/productos/configuracion" },
        { title: "Etiqueta y Códigos", icon: Tag, path: "/dashboard/productos/etiqueta-codigos" },
      ],
    },
    {
      title: "Bodegas",
      icon: Package,
      path: "/dashboard/inventario/bodegas",
      children: [
        { title: "Ver Inventario (Bodegas)", icon: Package, path: "/dashboard/inventario/ver-inventario" },
        { title: "Traslados entre Bodegas", icon: Package, path: "/dashboard/inventario/traslados-bodegas" },
        { title: "Gestionar Bodegas", icon: Package, path: "/dashboard/inventario/gestionar-bodegas" },
      ],
    },
    { title: "Ver Costos por Productos", icon: DollarSign, path: "/dashboard/costos/ver-costos" },
    {
      title: "Conteo Fin de Año",
      icon: ClipboardList,
      path: "/dashboard/inventario/conteo",
      children: [
        { title: "Contar Inventario", icon: Plus, path: "/dashboard/conteo/contar" },
        { title: "Corregir Conteo (Restar)", icon: MinusCircle, path: "/dashboard/conteo/corregir" },
        { title: "Resultados y Excel", icon: BarChart3, path: "/dashboard/conteo/resultados" },
      ],
    },
  ],
  compras: [
    { title: "Ingresar Factura", icon: ShoppingCart, path: "/dashboard/compras/ingresar-factura" },
    { title: "Ver Factura", icon: ShoppingCart, path: "/dashboard/compras/ver-factura" },
    { title: "Gestionar Proveedores", icon: User, path: "/dashboard/compras/gestionar-proveedores" },
    { title: "Configuración de Proveedores", icon: Cog, path: "/dashboard/compras/configuracion-proveedores" },
    { title: "Productos x Proveedor", icon: Package, path: "/dashboard/compras/productos-x-proveedor" },
  ],
  ventas: [
    { title: "Venta de Producto", icon: TrendingUp, path: "/dashboard/ventas/venta-producto" },
    { title: "Ver Ventas", icon: TrendingUp, path: "/dashboard/ventas/ver-ventas" },
    { title: "Gestionar Clientes", icon: User, path: "/dashboard/clientes/gestionar-clientes" },
    { title: "Configuración de Clientes", icon: Cog, path: "/dashboard/clientes/configuracion-clientes" },
  ],
  cajas: [
    { title: "Ver Cajas", icon: Wallet, path: "/dashboard/cajas/ver-cajas" },
    { title: "Hacer Movimientos", icon: Plus, path: "/dashboard/cajas/hacer-movimientos" },
    { title: "Configuración de Cajas", icon: Cog, path: "/dashboard/cajas/configuracion" },
  ],
  "gestion-tareas": [],
  notas: [],
  documentos: [],
};

// Sub-opciones anidadas (derivadas de moduleOptions para búsqueda global y breadcrumb)
const nestedModuleOptions: Array<{
  moduleId: Exclude<Module, null>;
  parentPath: string;
  option: ModuleOption;
}> = (Object.entries(moduleOptions) as Array<[Exclude<Module, null>, ModuleOption[]]>).flatMap(
  ([moduleId, options]) =>
    options.flatMap((opt) =>
      (opt.children || []).map((child) => ({
        moduleId,
        parentPath: opt.path,
        option: child,
      }))
    )
);

const Dashboard = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [selectedModule, setSelectedModule] = useState<Module>(null);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [expandedSubmodules, setExpandedSubmodules] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => localStorage.getItem("sidebar-collapsed") === "true");
  const searchRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const isCollapsed = isSidebarCollapsed && !isMobile;
  const [userRoles, setUserRoles] = useState<number[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [permitirCorreccionOperarios, setPermitirCorreccionOperarios] = useState(false);
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains("dark"));

  const toggleDarkMode = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  useEffect(() => {
    const usuarioStr = localStorage.getItem("usuario");
    if (usuarioStr) {
      try {
        const usuario = JSON.parse(usuarioStr);
        setIsSuperAdmin(isSuperAdminUser(usuario));
        if (usuario.roles) {
          setUserRoles(usuario.roles.map((r: any) => r.id_rol));
        }
      } catch (e) {
        console.error("Error parsing user from localStorage", e);
      }
    }
  }, []);

  const isSpecialProductionRole = !isSuperAdmin && userRoles.some(rolId => [8, 9, 10, 11].includes(rolId));

  // Cargar configuración del módulo provisional de conteo (permiso dinámico de restar para operarios)
  useEffect(() => {
    let mounted = true;
    const cargarConfigConteo = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/conteo-inventario/config`);
        const data = await res.json();
        if (mounted && res.ok && data.success) {
          setPermitirCorreccionOperarios(Boolean(data.config?.permitir_correccion_operarios));
        }
      } catch {
        // Silencioso si el endpoint aún no está disponible
      }
    };

    cargarConfigConteo();

    const handleConfigUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ permitir_correccion_operarios?: boolean }>;
      if (typeof custom.detail?.permitir_correccion_operarios === "boolean") {
        setPermitirCorreccionOperarios(custom.detail.permitir_correccion_operarios);
      }
    };

    window.addEventListener("conteo-config-updated", handleConfigUpdated);
    return () => {
      mounted = false;
      window.removeEventListener("conteo-config-updated", handleConfigUpdated);
    };
  }, []);

  // Redirigir si intenta acceder a rutas no permitidas en rol de produccion especial
  useEffect(() => {
    const allowedPaths = [
      "/dashboard",
      "/dashboard/produccion/agregar",
      "/dashboard/produccion/paro-maquina",
      "/dashboard/conteo/contar",
      ...(permitirCorreccionOperarios ? ["/dashboard/conteo/corregir"] : []),
    ];
    if (isSpecialProductionRole && !allowedPaths.includes(location.pathname)) {
      navigate("/dashboard", { replace: true });
    }
  }, [isSpecialProductionRole, permitirCorreccionOperarios, location.pathname, navigate]);

  // Autoseleccionar modulo de produccion si tiene rol especial y no hay modulo elegido
  useEffect(() => {
    if (isSpecialProductionRole && location.pathname === "/dashboard" && !selectedModule) {
      setSelectedModule("produccion");
    }
  }, [isSpecialProductionRole, location.pathname, selectedModule]);

  // Mapeo de rutas a módulos y opciones
  const routeToModuleAndOption = (pathname: string): { module: Module; option: string | null } => {
    const fullPath = pathname + location.search;

    if (isSpecialProductionRole && pathname.startsWith("/dashboard/conteo")) {
      const matchConteo = moduleOptions["conteo-inventario"].find((o) => pathname === o.path);
      return { module: "conteo-inventario", option: matchConteo?.title ?? null };
    }

    for (const [moduleId, options] of Object.entries(moduleOptions)) {
      if (!isSpecialProductionRole && moduleId === "conteo-inventario") continue;
      for (const option of options) {
        if (fullPath === option.path) {
          return { module: moduleId as Module, option: option.title };
        }
      }
    }
    for (const entry of nestedModuleOptions) {
      if (pathname === entry.option.path) {
        return { module: entry.moduleId, option: entry.option.title };
      }
    }
    if (
      pathname.startsWith("/dashboard/usuarios") ||
      pathname.startsWith("/dashboard/nomina") ||
      pathname.startsWith("/dashboard/gestion-humana")
    ) {
      return { module: "gestion-humana", option: null };
    }
    if (
      pathname.startsWith("/dashboard/productos") ||
      pathname.startsWith("/dashboard/inventario") ||
      pathname.startsWith("/dashboard/costos") ||
      pathname.startsWith("/dashboard/conteo")
    ) {
      return { module: "inventario", option: null };
    }
    if (pathname.startsWith("/dashboard/clientes") || pathname.startsWith("/dashboard/ventas")) {
      return { module: "ventas", option: null };
    }
    if (pathname.startsWith("/dashboard/documentos")) {
      return { module: "documentos", option: null };
    }
    // Si no coincide exactamente con una opción, buscar el módulo base por la url
    for (const mod of modules) {
      if (pathname.includes(`/${mod.id}`)) {
        return { module: mod.id, option: null };
      }
    }
    return { module: null, option: null };
  };

  // Detectar si estamos en una página de módulo para mantener el módulo seleccionado y desplegado en el sidebar
  useEffect(() => {
    const navState = location.state as { selectedModule?: Module } | null;
    if (location.pathname === "/dashboard" && navState && "selectedModule" in navState) {
      const nextMod = navState.selectedModule ?? null;
      setSelectedModule(nextMod);
      if (nextMod) {
        setExpandedModules((prev) => ({ ...prev, [nextMod]: true }));
      }
      return;
    }
    const { module } = routeToModuleAndOption(location.pathname);
    if (module) {
      setSelectedModule(module);
      setExpandedModules((prev) => (prev[module] ? prev : { ...prev, [module]: true }));
    }
    // Auto-desplegar el submódulo padre si la ruta actual corresponde a una opción anidada
    const nestedMatch = nestedModuleOptions.find(
      (entry) =>
        location.pathname === entry.option.path ||
        (entry.parentPath === "/dashboard/gestion-humana/usuarios" &&
          location.pathname.startsWith("/dashboard/usuarios/"))
    );
    if (nestedMatch) {
      setExpandedSubmodules((prev) =>
        prev[nestedMatch.parentPath] ? prev : { ...prev, [nestedMatch.parentPath]: true }
      );
    }
  }, [location.pathname, location.state, isSpecialProductionRole]);

  const handleLogout = () => {
    // Limpiar la sesión completa (token JWT y usuario)
    clearAuthSession();
    // Redirigir al login
    navigate("/login", { replace: true });
  };




  const getDisplayTitle = () => {
    if (location.pathname === "/dashboard" && !selectedModule) {
      return "ERP ACQUAPACK S.A.S.";
    }
    
    const { module, option } = routeToModuleAndOption(location.pathname);
    
    if (module && option) {
      const moduleName = modules.find(m => m.id === module)?.name || "";
      return `${moduleName.toUpperCase()} / ${option.toUpperCase()}`;
    }
    
    if (selectedModule) {
      const module = modules.find(m => m.id === selectedModule);
      return module?.name.toUpperCase() || "ERP ACQUAPACK S.A.S.";
    }
    
    return "ERP ACQUAPACK S.A.S.";
  };

  const selectModule = (moduleId: Module) => {
    if (!moduleId) return;
    setSelectedModule(moduleId);
    // Si el módulo no tiene opciones, navegar directamente
    if (moduleId === "gestion-tareas" && moduleOptions[moduleId].length === 0) {
      navigate("/dashboard/gestion-tareas");
    } else if (moduleId === "notas" && moduleOptions[moduleId].length === 0) {
      navigate("/dashboard/notas");
    } else if (moduleId === "documentos" && moduleOptions[moduleId].length === 0) {
      navigate("/dashboard/documentos/gestionar");
    } else if (location.pathname !== "/dashboard") {
      // Si estamos en una opción y cambiamos de módulo, volver al dashboard para ver las opciones
      navigate("/dashboard");
    }
  };

  const searchResults = (): SearchResult[] => {
    if (!searchQuery.trim()) return [];

    const query = searchQuery.toLowerCase().trim();
    const results: SearchResult[] = [];

    // Buscar en módulos visibles para el rol
    const filteredSearchModules = isSpecialProductionRole
      ? modules.filter((m) => m.id === "produccion" || m.id === "conteo-inventario")
      : modules.filter((m) => m.id !== "conteo-inventario");

    filteredSearchModules.forEach((module) => {
      if (module.name.toLowerCase().includes(query)) {
        results.push({
          type: "module",
          moduleId: module.id,
          title: module.name,
          icon: module.icon,
        });
      }
    });

    // Buscar en opciones de módulos
    Object.entries(moduleOptions).forEach(([moduleId, options]) => {
      if (isSpecialProductionRole && moduleId !== "produccion" && moduleId !== "conteo-inventario") return;
      if (!isSpecialProductionRole && moduleId === "conteo-inventario") return;

      let filteredOptions = options;
      if (isSpecialProductionRole && moduleId === "produccion") {
        filteredOptions = options.filter((o) => o.title.toLowerCase().includes("agregar"));
      } else if (isSpecialProductionRole && moduleId === "conteo-inventario") {
        filteredOptions = options.filter(
          (o) =>
            o.path === "/dashboard/conteo/contar" ||
            (permitirCorreccionOperarios && o.path === "/dashboard/conteo/corregir")
        );
      }

      filteredOptions.forEach((option, index) => {
        if (option.title.toLowerCase().includes(query)) {
          const module = modules.find((m) => m.id === moduleId);
          if (module) {
            results.push({
              type: "option",
              moduleId: moduleId as Module,
              optionIndex: index,
              title: option.title,
              icon: option.icon,
              path: option.path,
            });
          }
        }
      });
    });

    // Incluir sub-opciones anidadas de Gestión Humana e Inventario y Productos en búsqueda global
    if (!isSpecialProductionRole) {
      nestedModuleOptions.forEach(({ moduleId, option }, index) => {
        if (option.title.toLowerCase().includes(query)) {
          results.push({
            type: "option",
            moduleId,
            optionIndex: index,
            title: option.title,
            icon: option.icon,
            path: option.path,
          });
        }
      });
    }

    return results;
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const handleResultClick = (result: SearchResult) => {
    if (result.type === "module") {
      selectModule(result.moduleId);
    } else {
      setSelectedModule(result.moduleId);
      if (result.path) {
        navigate(result.path);
      } else {
        console.log(`Navegando a: ${result.title}`);
      }
    }
    setSearchQuery("");
  };

  const results = searchResults();

  // Cerrar resultados al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        // No cerrar si hay texto en la b?squeda, solo si se hace clic fuera
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSearchQuery("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const getVisibleOptionsForModule = (moduleId: Exclude<Module, null>): ModuleOption[] => {
    const options = moduleOptions[moduleId] || [];
    if (isSpecialProductionRole && moduleId === "produccion") {
      return options.filter((o) => o.title.toLowerCase().includes("agregar"));
    }
    if (isSpecialProductionRole && moduleId === "conteo-inventario") {
      return options.filter(
        (o) =>
          o.path === "/dashboard/conteo/contar" ||
          (permitirCorreccionOperarios && o.path === "/dashboard/conteo/corregir")
      );
    }
    return options;
  };

  const SidebarContent = () => {
    const allowedModules = isSpecialProductionRole
      ? modules.filter((m) => m.id === "produccion" || m.id === "conteo-inventario")
      : modules.filter((m) => m.id !== "conteo-inventario");

    return (
      <div className={`space-y-2 h-full flex flex-col justify-between ${isCollapsed ? "p-2" : "p-3.5"}`}>
        <div className="space-y-1.5">
          {/* Opción Inicio (ocultar si es rol especial) */}
          {!isSpecialProductionRole && (
            <button
              onClick={() => {
                setSelectedModule(null);
                navigate("/dashboard");
                if (isMobile) setSidebarOpen(false);
              }}
              className={`w-full flex items-center transition-all duration-200 ${
                isCollapsed
                  ? "justify-center p-3 rounded-lg"
                  : "gap-3.5 px-4 py-3 rounded-lg"
              } ${
                selectedModule === null && location.pathname === "/dashboard"
                  ? "bg-sidebar-active text-white shadow-md"
                  : "text-sidebar-text hover:bg-sidebar-hover"
              }`}
              title={isCollapsed ? "Inicio" : undefined}
            >
              <Home className="h-5 w-5 flex-shrink-0" />
              {!isCollapsed && <span className="font-medium text-base">Inicio</span>}
            </button>
          )}

          {allowedModules.map((module) => {
            if (!module.id) return null;
            const visibleOptions = getVisibleOptionsForModule(module.id);
            const hasChildren = visibleOptions.length > 0;
            const isExpanded = Boolean(expandedModules[module.id]);
            const isDirectActive =
              selectedModule === module.id &&
              (!hasChildren || location.pathname === "/dashboard");
            const hasActiveDescendant =
              selectedModule === module.id && hasChildren && location.pathname !== "/dashboard";

            return (
              <div key={module.id}>
                <button
                  onClick={() => {
                    if (!hasChildren) {
                      selectModule(module.id);
                      if (isMobile) setSidebarOpen(false);
                      return;
                    }
                    if (isCollapsed) {
                      selectModule(module.id);
                      return;
                    }
                    const nextExpanded = !isExpanded;
                    setExpandedModules((prev) => ({ ...prev, [module.id!]: nextExpanded }));
                    if (nextExpanded) {
                      setSelectedModule(module.id);
                    }
                  }}
                  className={`w-full flex items-center transition-all duration-200 ${
                    isCollapsed
                      ? "justify-center p-3 rounded-lg"
                      : "gap-3.5 px-4 py-3 rounded-lg"
                  } ${
                    isDirectActive
                      ? "bg-sidebar-active text-white shadow-md"
                      : hasActiveDescendant
                        ? "bg-sidebar-hover text-sky-300 font-semibold"
                        : "text-sidebar-text hover:bg-sidebar-hover"
                  }`}
                  title={isCollapsed ? module.name : undefined}
                  aria-expanded={hasChildren && !isCollapsed ? isExpanded : undefined}
                >
                  <module.icon className="h-5 w-5 flex-shrink-0" />
                  {!isCollapsed && (
                    <>
                      <span className="font-medium text-base flex-1 text-left truncate">
                        {module.name}
                      </span>
                      {hasChildren &&
                        (isExpanded ? (
                          <ChevronDown className="h-4 w-4 flex-shrink-0 opacity-75" />
                        ) : (
                          <ChevronRight className="h-4 w-4 flex-shrink-0 opacity-75" />
                        ))}
                    </>
                  )}
                </button>

                {/* Opciones desplegables de nivel 2 */}
                {!isCollapsed && hasChildren && isExpanded && (
                  <div className="ml-4 mt-1.5 pl-3 border-l border-white/20 space-y-1">
                    {visibleOptions.map((option) => {
                      const subChildren = option.children || [];
                      const hasSubChildren = subChildren.length > 0;
                      const isSubExpanded = Boolean(expandedSubmodules[option.path]);
                      const isOptionActive =
                        location.pathname === option.path ||
                        (option.path === "/dashboard/usuarios/ver-usuarios" &&
                          (location.pathname.startsWith("/dashboard/usuarios/editar-usuarios") ||
                            location.pathname.startsWith("/dashboard/usuarios/expediente")));
                      const hasActiveSubChild =
                        hasSubChildren &&
                        subChildren.some(
                          (c) =>
                            location.pathname === c.path ||
                            (c.path === "/dashboard/usuarios/ver-usuarios" &&
                              (location.pathname.startsWith("/dashboard/usuarios/editar-usuarios") ||
                                location.pathname.startsWith("/dashboard/usuarios/expediente")))
                        );

                      return (
                        <div key={option.path}>
                          <button
                            onClick={() => {
                              if (hasSubChildren) {
                                setExpandedSubmodules((prev) => ({
                                  ...prev,
                                  [option.path]: !isSubExpanded,
                                }));
                                return;
                              }
                              setSelectedModule(module.id);
                              navigate(option.path);
                              if (isMobile) setSidebarOpen(false);
                            }}
                            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm sm:text-[15px] transition-colors ${
                              isOptionActive
                                ? "bg-sidebar-active text-white font-medium shadow-sm"
                                : hasActiveSubChild
                                  ? "bg-sidebar-hover text-sky-300 font-semibold"
                                  : "text-sidebar-text hover:bg-sidebar-hover"
                            }`}
                            aria-expanded={hasSubChildren ? isSubExpanded : undefined}
                          >
                            <option.icon className="h-[18px] w-[18px] flex-shrink-0 opacity-85" />
                            <span className="flex-1 text-left truncate">{option.title}</span>
                            {option.badge && !hasSubChildren && (
                              <span
                                className="h-2.5 w-2.5 rounded-full bg-amber-500 flex-shrink-0"
                                title={option.badge}
                              />
                            )}
                            {hasSubChildren &&
                              (isSubExpanded ? (
                                <ChevronDown className="h-4 w-4 flex-shrink-0 opacity-70" />
                              ) : (
                                <ChevronRight className="h-4 w-4 flex-shrink-0 opacity-70" />
                              ))}
                          </button>

                          {/* Sub-opciones desplegables de nivel 3 (Usuarios, Nómina, Productos, Bodegas, Conteo) */}
                          {hasSubChildren && isSubExpanded && (
                            <div className="ml-3.5 mt-1 pl-3 border-l border-white/15 space-y-1">
                              {subChildren.map((child) => {
                                const isChildActive =
                                  location.pathname === child.path ||
                                  (child.path === "/dashboard/usuarios/ver-usuarios" &&
                                    (location.pathname.startsWith("/dashboard/usuarios/editar-usuarios") ||
                                      location.pathname.startsWith("/dashboard/usuarios/expediente")));

                                return (
                                  <button
                                    key={child.path}
                                    onClick={() => {
                                      setSelectedModule(module.id);
                                      navigate(child.path);
                                      if (isMobile) setSidebarOpen(false);
                                    }}
                                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${
                                      isChildActive
                                        ? "bg-sidebar-active text-white font-medium shadow-sm"
                                        : "text-sidebar-text hover:bg-sidebar-hover"
                                    }`}
                                  >
                                    <child.icon className="h-4 w-4 flex-shrink-0 opacity-80" />
                                    <span className="flex-1 text-left truncate">{child.title}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Botón para contraer/expandir en desktop */}
        {!isMobile && (
          <button
            onClick={() => {
              const newVal = !isSidebarCollapsed;
              setIsSidebarCollapsed(newVal);
              localStorage.setItem("sidebar-collapsed", String(newVal));
            }}
            className={`w-full flex items-center transition-all duration-200 text-sidebar-text hover:bg-sidebar-hover pt-2.5 border-t border-white/15 ${
              isCollapsed
                ? "justify-center p-3 rounded-lg"
                : "gap-3.5 px-4 py-3 rounded-lg"
            }`}
            title={isCollapsed ? "Expandir menú" : "Contraer menú"}
          >
            {isCollapsed ? (
              <ChevronRight className="h-5 w-5 flex-shrink-0" />
            ) : (
              <>
                <ChevronLeft className="h-5 w-5 flex-shrink-0" />
                <span className="font-medium text-base">Contraer menú</span>
              </>
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="h-14 md:h-16 bg-card border-b border-border flex items-center justify-between px-3 md:px-6 shadow-sm gap-2 md:gap-4">
        {/* Bot?n men? m?vil y t?tulo */}
        <div className="flex items-center gap-2 md:gap-4 min-w-0">
          {isMobile && (
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9 flex-shrink-0">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-80 p-0 bg-sidebar-bg border-r border-border overflow-y-auto">
                <SidebarContent />
              </SheetContent>
            </Sheet>
          )}
          <h1 className="text-lg md:text-2xl font-bold text-foreground truncate">{getDisplayTitle()}</h1>
        </div>
        
        {/* Barra de b?squeda - Desktop */}
        {!isMobile ? (
          <div className="flex-1 max-w-md mx-4 min-w-0">
            <div className="relative" ref={searchRef}>
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Buscar en toda la ERP..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                className="pl-10 w-full"
              />
              
              {/* Resultados de b?squeda */}
              {searchQuery.trim() && results.length > 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-md shadow-lg z-50 max-h-96 overflow-y-auto">
                  <div className="p-2">
                    {results.map((result, index) => {
                      const IconComponent = result.icon;
                      return (
                        <button
                          key={index}
                          onClick={() => handleResultClick(result)}
                          className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-accent transition-colors text-left"
                        >
                          <IconComponent className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground">{result.title}</div>
                            <div className="text-xs text-muted-foreground">
                              {result.type === "module" ? "Módulo" : "Opción"}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              
              {searchQuery.trim() && results.length === 0 && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-card border border-border rounded-md shadow-lg z-50 p-4">
                  <p className="text-sm text-muted-foreground text-center">
                    No se encontraron resultados
                  </p>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="relative" ref={searchRef}>
            <Button
              variant="ghost"
              size="icon"
              className="h-9 w-9 flex-shrink-0"
              onClick={() => {
                const input = document.getElementById("mobile-search");
                if (input) {
                  input.focus();
                }
              }}
            >
              <Search className="h-5 w-5" />
            </Button>
            {searchQuery.trim() && (
              <div className="absolute top-full right-0 mt-2 w-80 bg-card border border-border rounded-md shadow-lg z-50 max-h-96 overflow-y-auto">
                <div className="p-2">
                  {results.length > 0 ? (
                    results.map((result, index) => {
                      const IconComponent = result.icon;
                      return (
                        <button
                          key={index}
                          onClick={() => {
                            handleResultClick(result);
                            setSidebarOpen(false);
                          }}
                          className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-accent transition-colors text-left"
                        >
                          <IconComponent className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-foreground">{result.title}</div>
                            <div className="text-xs text-muted-foreground">
                              {result.type === "module" ? "Módulo" : "Opción"}
                            </div>
                          </div>
                        </button>
                      );
                    })
                  ) : (
                    <p className="text-sm text-muted-foreground text-center p-4">
                      No se encontraron resultados
                    </p>
                  )}
                </div>
              </div>
            )}
            <Input
              id="mobile-search"
              type="text"
              placeholder="Buscar..."
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              className="absolute top-0 left-0 w-0 h-0 opacity-0 pointer-events-none"
            />
          </div>
        )}
        
        <div className="flex items-center gap-2 md:gap-3 flex-shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 md:h-10 md:w-10 rounded-full flex items-center justify-center hover:bg-accent transition-colors"
            onClick={toggleDarkMode}
            aria-label="Cambiar tema de color"
          >
            {isDark ? (
              <Sun className="h-4 w-4 md:h-5 md:w-5 text-amber-500 hover:text-amber-600 transition-colors" />
            ) : (
              <Moon className="h-4 w-4 md:h-5 md:w-5 text-slate-700 hover:text-slate-900 transition-colors" />
            )}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Avatar className="h-9 w-9 md:h-10 md:w-10 cursor-pointer hover:ring-2 hover:ring-primary transition-all">
                <AvatarFallback className="bg-primary text-primary-foreground">
                  <User className="h-4 w-4 md:h-5 md:w-5" />
                </AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem className="cursor-pointer">
                <Settings className="mr-2 h-4 w-4" />
                <span>Configuraciones</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive" onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>Cerrar Sesión</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar - Módulos - Solo visible en desktop */}
        {!isMobile && (
          <aside className={`bg-sidebar-bg border-r border-border overflow-y-auto transition-all duration-300 flex-shrink-0 ${isCollapsed ? "w-16" : "w-80"}`}>
            <SidebarContent />
          </aside>
        )}

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          {/* Si hay una ruta anidada, mostrar el Outlet, sino mostrar el contenido del Dashboard */}
          {location.pathname !== "/dashboard" ? (
            <Outlet />
          ) : !selectedModule ? (
            isSpecialProductionRole ? (
              <div className="h-full flex items-center justify-center py-12 md:py-0">
                <p className="text-lg md:text-2xl text-muted-foreground font-light text-center px-4">
                  Seleccione módulo para ver más información
                </p>
              </div>
            ) : (
              <DashboardHome />
            )
          ) : moduleOptions[selectedModule].length === 0 ? (
            (selectedModule === "gestion-tareas" || selectedModule === "notas" || selectedModule === "documentos") ? (
              <Outlet />
            ) : (
              <div className="h-full flex items-center justify-center py-12 md:py-0">
                <p className="text-lg md:text-2xl text-muted-foreground font-light text-center px-4">
                  Este módulo aún no tiene opciones disponibles
                </p>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
              {(isSpecialProductionRole && selectedModule === "produccion"
                ? moduleOptions[selectedModule].filter((o) => o.title.toLowerCase().includes("agregar"))
                : isSpecialProductionRole && selectedModule === "conteo-inventario"
                  ? moduleOptions[selectedModule].filter(
                      (o) =>
                        o.path === "/dashboard/conteo/contar" ||
                        (permitirCorreccionOperarios && o.path === "/dashboard/conteo/corregir")
                    )
                  : moduleOptions[selectedModule]
              ).map((option, index) => {
                const handleClick = () => {
                  navigate(option.path);
                };
                return (
                  <ModuleCard
                    key={index}
                    title={option.title}
                    icon={option.icon}
                    badge={option.badge}
                    onClick={handleClick}
                  />
                );
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
