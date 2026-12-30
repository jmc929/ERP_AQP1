import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Shield,
  Users,
  Search,
  ChevronDown,
  ChevronRight,
  Save,
  RotateCcw,
  Plus,
  UserPlus,
  UserMinus,
  CheckCircle2,
  Lock,
  HardHat,
  Loader2,
  RefreshCw,
  FolderOpen,
  Home,
  Factory,
  Package,
  ShoppingCart,
  TrendingUp,
  Wallet,
  CheckSquare,
  StickyNote,
  FileText,
  KeyRound,
  Sparkles,
} from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/config/api";
import { getStoredUser } from "@/lib/auth";
import { emitirEventoPermisosActualizados, usePermisos } from "@/hooks/use-permisos";

interface PermisoNodo {
  id_permiso?: number;
  codigo: string;
  codigo_padre: string | null;
  nivel: number;
  nombre: string;
  descripcion?: string | null;
  ruta?: string | null;
  orden: number;
  children: PermisoNodo[];
}

interface RolResumenSimple {
  id_rol: number;
  nombre_rol: string;
}

interface UsuarioDirectorio {
  id_usuarios: number;
  documento: string;
  nombre: string;
  apellido: string;
  correo_electronico?: string | null;
  fecha_egreso?: string | null;
  id_estado?: number;
  estado_nombre: string;
  activo: boolean;
  roles: RolResumenSimple[];
  otros_roles?: RolResumenSimple[];
}

interface RolDetallado {
  id_rol: number;
  nombre: string;
  es_super_admin: boolean;
  es_operario_planta: boolean;
  total_permisos: number;
  permisos: string[];
  total_usuarios: number;
  total_usuarios_activos: number;
  usuarios: UsuarioDirectorio[];
}

const ICONOS_MODULO: Record<string, React.ComponentType<{ className?: string }>> = {
  inicio: Home,
  gestion_humana: Users,
  produccion: Factory,
  inventario: Package,
  compras: ShoppingCart,
  ventas: TrendingUp,
  cajas: Wallet,
  gestion_tareas: CheckSquare,
  notas: StickyNote,
  documentos: FileText,
};

function recolectarCodigosSubarbol(nodo: PermisoNodo): string[] {
  const codigos = [nodo.codigo];
  for (const hijo of nodo.children || []) {
    codigos.push(...recolectarCodigosSubarbol(hijo));
  }
  return codigos;
}

function recolectarHojasSubarbol(nodo: PermisoNodo): string[] {
  if (!nodo.children || nodo.children.length === 0) {
    return [nodo.codigo];
  }
  const hojas: string[] = [];
  for (const hijo of nodo.children) {
    hojas.push(...recolectarHojasSubarbol(hijo));
  }
  return hojas;
}

function normalizarSeleccionArbol(
  codigosActivos: Set<string>,
  arbol: PermisoNodo[]
): Set<string> {
  const siguiente = new Set(codigosActivos);

  const sincronizarNodo = (nodo: PermisoNodo): boolean => {
    if (!nodo.children || nodo.children.length === 0) {
      return siguiente.has(nodo.codigo);
    }
    let algunHijoActivo = false;
    for (const hijo of nodo.children) {
      if (sincronizarNodo(hijo)) {
        algunHijoActivo = true;
      }
    }
    if (algunHijoActivo) {
      siguiente.add(nodo.codigo);
    } else {
      siguiente.delete(nodo.codigo);
    }
    return algunHijoActivo;
  };

  for (const raiz of arbol) {
    sincronizarNodo(raiz);
  }

  return siguiente;
}

function obtenerIniciales(nombre?: string, apellido?: string): string {
  const n = (nombre || "").trim().charAt(0);
  const a = (apellido || "").trim().charAt(0);
  return `${n}${a}`.toUpperCase() || "U";
}

const NivelesAcceso = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { esSuperAdmin, tienePermiso } = usePermisos();
  const usuarioSesion = getStoredUser();

  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [arbol, setArbol] = useState<PermisoNodo[]>([]);
  const [totalCatalogo, setTotalCatalogo] = useState(0);
  const [roles, setRoles] = useState<RolDetallado[]>([]);
  const [usuariosDirectorio, setUsuariosDirectorio] = useState<UsuarioDirectorio[]>([]);

  const [idRolSeleccionado, setIdRolSeleccionado] = useState<number | null>(null);
  const [permisosBorrador, setPermisosBorrador] = useState<Set<string>>(new Set());

  const [busquedaRol, setBusquedaRol] = useState("");
  const [busquedaPermiso, setBusquedaPermiso] = useState("");
  const [busquedaUsuariosRol, setBusquedaUsuariosRol] = useState("");
  const [tabActiva, setTabActiva] = useState<"permisos" | "usuarios">("permisos");

  const [nodosExpandidos, setNodosExpandidos] = useState<Record<string, boolean>>({});

  // Modal: Asignar usuario al rol
  const [modalAsignarAbierto, setModalAsignarAbierto] = useState(false);
  const [busquedaAsignarUsuario, setBusquedaAsignarUsuario] = useState("");
  const [asignandoUsuarioId, setAsignandoUsuarioId] = useState<number | null>(null);

  // ConfirmDialog: Quitar usuario del rol
  const [usuarioParaQuitar, setUsuarioParaQuitar] = useState<UsuarioDirectorio | null>(null);
  const [quitandoUsuario, setQuitandoUsuario] = useState(false);

  // ConfirmDialog: Cambiar de rol con cambios pendientes sin guardar
  const [rolPendienteCambio, setRolPendienteCambio] = useState<RolDetallado | null>(null);

  // Modal: Crear nuevo rol rápido
  const [modalNuevoRolAbierto, setModalNuevoRolAbierto] = useState(false);
  const [nombreNuevoRol, setNombreNuevoRol] = useState("");
  const [creandoRol, setCreandoRol] = useState(false);

  const cargarDatos = useCallback(
    async (idRolPreferido?: number | null) => {
      try {
        setLoading(true);
        const res = await fetch(`${API_BASE_URL}/api/niveles-acceso`);
        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.message || "No se pudieron cargar los niveles de acceso");
        }

        const arbolRecibido: PermisoNodo[] = data.arbol || [];
        const rolesRecibidos: RolDetallado[] = data.roles || [];

        setArbol(arbolRecibido);
        setTotalCatalogo(Number(data.total_permisos_catalogo) || 0);
        setRoles(rolesRecibidos);
        setUsuariosDirectorio(data.usuarios_directorio || []);

        setIdRolSeleccionado((prevId) => {
          const candidato = idRolPreferido ?? prevId;
          const encontrado = rolesRecibidos.find((r) => r.id_rol === candidato);
          if (encontrado) {
            setPermisosBorrador(new Set(encontrado.permisos));
            return encontrado.id_rol;
          }
          const primero =
            rolesRecibidos.find((r) => !r.es_super_admin) || rolesRecibidos[0] || null;
          if (primero) {
            setPermisosBorrador(new Set(primero.permisos));
            return primero.id_rol;
          }
          return null;
        });
      } catch (error) {
        toast({
          title: "Error al cargar Niveles de Acceso",
          description:
            error instanceof Error ? error.message : "No fue posible consultar los roles",
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    },
    [toast]
  );

  useEffect(() => {
    void cargarDatos();
  }, [cargarDatos]);

  const rolActual = useMemo(
    () => roles.find((r) => r.id_rol === idRolSeleccionado) || null,
    [roles, idRolSeleccionado]
  );

  const permisosOriginalesSet = useMemo(
    () => new Set(rolActual?.permisos || []),
    [rolActual]
  );

  const hayCambiosPendientes = useMemo(() => {
    if (!rolActual || rolActual.es_super_admin) return false;
    if (permisosBorrador.size !== permisosOriginalesSet.size) return true;
    for (const codigo of permisosBorrador) {
      if (!permisosOriginalesSet.has(codigo)) return true;
    }
    return false;
  }, [rolActual, permisosBorrador, permisosOriginalesSet]);

  const aplicarCambioDeRol = (rol: RolDetallado) => {
    setIdRolSeleccionado(rol.id_rol);
    setPermisosBorrador(new Set(rol.permisos));
    setBusquedaUsuariosRol("");
  };

  const seleccionarRol = (rol: RolDetallado) => {
    if (rol.id_rol === idRolSeleccionado) return;
    if (hayCambiosPendientes) {
      setRolPendienteCambio(rol);
      return;
    }
    aplicarCambioDeRol(rol);
  };

  const toggleExpandir = (codigo: string) => {
    setNodosExpandidos((prev) => ({
      ...prev,
      [codigo]: !prev[codigo],
    }));
  };

  const expandirOContraerTodo = (expandir: boolean) => {
    const mapa: Record<string, boolean> = {};
    const recorrer = (nodos: PermisoNodo[]) => {
      for (const n of nodos) {
        if (n.children && n.children.length > 0) {
          mapa[n.codigo] = expandir;
          recorrer(n.children);
        }
      }
    };
    recorrer(arbol);
    setNodosExpandidos(mapa);
  };

  const handleToggleNodo = (nodo: PermisoNodo, nuevoValor: boolean) => {
    if (!rolActual || rolActual.es_super_admin) return;

    const codigosSubarbol = recolectarCodigosSubarbol(nodo);
    const copia = new Set(permisosBorrador);

    if (nuevoValor) {
      for (const c of codigosSubarbol) {
        copia.add(c);
      }
    } else {
      for (const c of codigosSubarbol) {
        copia.delete(c);
      }
    }

    setPermisosBorrador(normalizarSeleccionArbol(copia, arbol));
  };

  const activarSubarbolCompleto = (nodo: PermisoNodo) => {
    if (!rolActual || rolActual.es_super_admin) return;
    const copia = new Set(permisosBorrador);
    for (const c of recolectarCodigosSubarbol(nodo)) {
      copia.add(c);
    }
    setPermisosBorrador(normalizarSeleccionArbol(copia, arbol));
  };

  const marcarTodosLosPermisos = (activar: boolean) => {
    if (!rolActual || rolActual.es_super_admin) return;
    if (!activar) {
      setPermisosBorrador(new Set());
      return;
    }
    const todos = new Set<string>();
    for (const raiz of arbol) {
      for (const c of recolectarCodigosSubarbol(raiz)) {
        todos.add(c);
      }
    }
    setPermisosBorrador(normalizarSeleccionArbol(todos, arbol));
  };

  const handleGuardarPermisos = async () => {
    if (!rolActual || rolActual.es_super_admin) return;
    try {
      setGuardando(true);
      const res = await fetch(
        `${API_BASE_URL}/api/niveles-acceso/roles/${rolActual.id_rol}/permisos`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            permisos: Array.from(permisosBorrador),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "Error al guardar los permisos del rol");
      }

      const permisosGuardados: string[] = data.rol?.permisos || Array.from(permisosBorrador);
      setRoles((prev) =>
        prev.map((r) =>
          r.id_rol === rolActual.id_rol
            ? {
                ...r,
                permisos: permisosGuardados,
                total_permisos: permisosGuardados.length,
              }
            : r
        )
      );
      setPermisosBorrador(new Set(permisosGuardados));
      emitirEventoPermisosActualizados();

      toast({
        title: "Niveles de acceso actualizados",
        description: `Se guardaron los permisos del rol "${rolActual.nombre}" (${permisosGuardados.length} activos).`,
      });
    } catch (error) {
      toast({
        title: "No se pudieron guardar los cambios",
        description:
          error instanceof Error ? error.message : "Error inesperado al guardar permisos",
        variant: "destructive",
      });
    } finally {
      setGuardando(false);
    }
  };

  const handleCrearNuevoRol = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombreLimpio = nombreNuevoRol.trim();
    if (!nombreLimpio) return;

    try {
      setCreandoRol(true);
      const res = await fetch(`${API_BASE_URL}/api/configuracion-usuarios/rol`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombreLimpio }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || data.error || "No se pudo crear el rol");
      }

      const nuevoId = data.rol?.id_rol ?? data.id_rol ?? null;
      toast({
        title: "Rol creado",
        description: `El rol "${nombreLimpio}" fue creado. Ahora puedes encender sus interruptores de acceso.`,
      });
      setNombreNuevoRol("");
      setModalNuevoRolAbierto(false);
      await cargarDatos(nuevoId ? Number(nuevoId) : undefined);
    } catch (error) {
      toast({
        title: "Error al crear rol",
        description: error instanceof Error ? error.message : "Intente nuevamente",
        variant: "destructive",
      });
    } finally {
      setCreandoRol(false);
    }
  };

  const handleAsignarUsuario = async (idUsuario: number) => {
    if (!rolActual) return;
    try {
      setAsignandoUsuarioId(idUsuario);
      const res = await fetch(
        `${API_BASE_URL}/api/niveles-acceso/roles/${rolActual.id_rol}/usuarios`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id_usuarios: idUsuario }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudo asignar el usuario al rol");
      }

      toast({
        title: "Usuario asignado",
        description: data.message,
      });
      emitirEventoPermisosActualizados();
      await cargarDatos(rolActual.id_rol);
    } catch (error) {
      toast({
        title: "Error al asignar usuario",
        description: error instanceof Error ? error.message : "Intente nuevamente",
        variant: "destructive",
      });
    } finally {
      setAsignandoUsuarioId(null);
    }
  };

  const handleConfirmarQuitarUsuario = async () => {
    if (!rolActual || !usuarioParaQuitar) return;
    try {
      setQuitandoUsuario(true);
      const res = await fetch(
        `${API_BASE_URL}/api/niveles-acceso/roles/${rolActual.id_rol}/usuarios/${usuarioParaQuitar.id_usuarios}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || "No se pudo retirar al usuario del rol");
      }

      toast({
        title: "Usuario retirado del rol",
        description: `${usuarioParaQuitar.nombre} ${usuarioParaQuitar.apellido} ya no pertenece al rol "${rolActual.nombre}".`,
      });
      setUsuarioParaQuitar(null);
      emitirEventoPermisosActualizados();
      await cargarDatos(rolActual.id_rol);
    } catch (error) {
      toast({
        title: "No se pudo retirar el usuario",
        description: error instanceof Error ? error.message : "Intente nuevamente",
        variant: "destructive",
      });
    } finally {
      setQuitandoUsuario(false);
    }
  };

  const rolesFiltrados = useMemo(() => {
    const q = busquedaRol.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter(
      (r) =>
        r.nombre.toLowerCase().includes(q) ||
        r.usuarios.some((u) =>
          `${u.nombre} ${u.apellido} ${u.documento}`.toLowerCase().includes(q)
        )
    );
  }, [roles, busquedaRol]);

  const arbolFiltrado = useMemo(() => {
    const q = busquedaPermiso.trim().toLowerCase();
    if (!q) return arbol;

    const filtrarNodo = (nodo: PermisoNodo): PermisoNodo | null => {
      const coincidePropio =
        nodo.nombre.toLowerCase().includes(q) ||
        (nodo.descripcion || "").toLowerCase().includes(q) ||
        nodo.codigo.toLowerCase().includes(q);

      if (coincidePropio) {
        return nodo;
      }

      const hijosFiltrados = (nodo.children || [])
        .map(filtrarNodo)
        .filter((h): h is PermisoNodo => h !== null);

      if (hijosFiltrados.length > 0) {
        return {
          ...nodo,
          children: hijosFiltrados,
        };
      }
      return null;
    };

    return arbol
      .map(filtrarNodo)
      .filter((n): n is PermisoNodo => n !== null);
  }, [arbol, busquedaPermiso]);

  const usuariosDelRolFiltrados = useMemo(() => {
    if (!rolActual) return [];
    const q = busquedaUsuariosRol.trim().toLowerCase();
    if (!q) return rolActual.usuarios;
    return rolActual.usuarios.filter((u) =>
      `${u.nombre} ${u.apellido} ${u.documento} ${u.correo_electronico || ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [rolActual, busquedaUsuariosRol]);

  const candidatosAsignar = useMemo(() => {
    if (!rolActual) return [];
    const idsEnRol = new Set(rolActual.usuarios.map((u) => u.id_usuarios));
    const q = busquedaAsignarUsuario.trim().toLowerCase();

    return usuariosDirectorio
      .filter((u) => !idsEnRol.has(u.id_usuarios))
      .filter((u) => {
        if (!q) return true;
        return `${u.nombre} ${u.apellido} ${u.documento} ${u.correo_electronico || ""}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => Number(b.activo) - Number(a.activo));
  }, [rolActual, usuariosDirectorio, busquedaAsignarUsuario]);

  if (loading && roles.length === 0) {
    return (
      <PageContainer>
        <PageTitle title="Niveles de Acceso" />
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm">Cargando roles, permisos y colaboradores asignados...</p>
        </div>
        {/* Confirmación al cambiar de rol con cambios sin guardar */}
      <ConfirmDialog
        open={Boolean(rolPendienteCambio)}
        onOpenChange={(open) => {
          if (!open) setRolPendienteCambio(null);
        }}
        title="Tienes cambios sin guardar"
        description={
          rolActual && rolPendienteCambio
            ? `Modificaste los interruptores del rol "${rolActual.nombre}" sin guardarlos. ¿Deseas descartar esos cambios y pasar a "${rolPendienteCambio.nombre}"?`
            : ""
        }
        confirmText="Descartar y cambiar de rol"
        cancelText="Seguir editando"
        variant="destructive"
        onConfirm={() => {
          if (rolPendienteCambio) {
            aplicarCambioDeRol(rolPendienteCambio);
            setRolPendienteCambio(null);
          }
        }}
      />
    </PageContainer>
    );
  }

  const puedeGestionarSuperAdmin = !rolActual?.es_super_admin || esSuperAdmin;

  return (
    <PageContainer>
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <PageTitle title="Niveles de Acceso" className="mb-1" />
          <p className="text-sm text-muted-foreground">
            Controla mediante interruptores los módulos, submódulos y pantallas habilitadas para
            cada rol, y consulta o administra los usuarios que pertenecen a él.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => cargarDatos(idRolSeleccionado)}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setModalNuevoRolAbierto(true)}
            className="gap-1.5"
          >
            <Plus className="h-4 w-4" />
            Nuevo Rol
          </Button>
        </div>
      </div>

      {/* Layout Principal: Lista de Roles (Izquierda) + Configuración del Rol (Derecha) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Panel Izquierdo: Roles */}
        <Card className="lg:col-span-4 xl:col-span-3">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                Roles del Sistema
              </CardTitle>
              <Badge variant="secondary" className="text-xs">
                {roles.length}
              </Badge>
            </div>
            <div className="relative pt-1.5">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 mt-0.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder="Buscar rol o empleado..."
                value={busquedaRol}
                onChange={(e) => setBusquedaRol(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </CardHeader>
          <CardContent className="pt-0 space-y-1.5 max-h-[68vh] overflow-y-auto">
            {rolesFiltrados.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-6">
                No se encontraron roles con ese criterio
              </p>
            ) : (
              rolesFiltrados.map((rol) => {
                const seleccionado = rol.id_rol === idRolSeleccionado;
                const IconoRol = rol.es_super_admin
                  ? ShieldCheck
                  : rol.es_operario_planta
                    ? HardHat
                    : Shield;

                return (
                  <button
                    key={rol.id_rol}
                    type="button"
                    onClick={() => seleccionarRol(rol)}
                    className={`w-full text-left p-3 rounded-lg border transition-all ${
                      seleccionado
                        ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/30"
                        : "border-border/60 hover:border-border hover:bg-accent/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`p-1.5 rounded-md shrink-0 ${
                            rol.es_super_admin
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : rol.es_operario_planta
                                ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                : "bg-primary/10 text-primary"
                          }`}
                        >
                          <IconoRol className="h-4 w-4" />
                        </div>
                        <span className="font-semibold text-sm truncate">{rol.nombre}</span>
                      </div>
                      {seleccionado && hayCambiosPendientes && (
                        <span
                          className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0 mt-1"
                          title="Cambios sin guardar"
                        />
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {rol.total_usuarios}{" "}
                        {rol.total_usuarios === 1 ? "usuario" : "usuarios"}
                      </span>
                      <Badge
                        variant="outline"
                        className={`text-[10px] px-1.5 py-0 ${
                          rol.es_super_admin
                            ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10"
                            : rol.total_permisos === 0
                              ? "border-rose-500/40 text-rose-700 dark:text-rose-400 bg-rose-500/10"
                              : ""
                        }`}
                      >
                        {rol.es_super_admin
                          ? "Acceso total"
                          : `${rol.total_permisos}/${totalCatalogo} permisos`}
                      </Badge>
                    </div>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        {/* Panel Derecho: Detalle del Rol Seleccionado */}
        <div className="lg:col-span-8 xl:col-span-9 space-y-4">
          {!rolActual ? (
            <Card>
              <CardContent className="py-16 text-center text-muted-foreground">
                Selecciona un rol en la columna izquierda para configurar sus niveles de acceso.
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Tarjeta Resumen del Rol + Vista rápida de Usuarios en el Rol */}
              <Card className="border-primary/20">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-xl font-bold text-foreground">
                          {rolActual.nombre}
                        </h3>
                        {rolActual.es_super_admin && (
                          <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1">
                            <Lock className="h-3 w-3" />
                            Rol Protegido · Acceso Total
                          </Badge>
                        )}
                        {rolActual.es_operario_planta && (
                          <Badge
                            variant="outline"
                            className="border-amber-500/40 text-amber-700 dark:text-amber-300 bg-amber-500/10 gap-1"
                          >
                            <HardHat className="h-3 w-3" />
                            Perfil Operativo Planta
                          </Badge>
                        )}
                        {hayCambiosPendientes && (
                          <Badge
                            variant="outline"
                            className="border-amber-500 text-amber-700 dark:text-amber-300 bg-amber-500/15"
                          >
                            Cambios sin guardar
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {rolActual.es_super_admin
                          ? `Todos los ${totalCatalogo} permisos están activos permanentemente.`
                          : `${permisosBorrador.size} de ${totalCatalogo} interruptores activos (${
                              totalCatalogo > 0
                                ? Math.round((permisosBorrador.size / totalCatalogo) * 100)
                                : 0
                            }% del ERP).`}
                      </p>
                    </div>

                    {!rolActual.es_super_admin && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!hayCambiosPendientes || guardando}
                          onClick={() => setPermisosBorrador(new Set(rolActual.permisos))}
                          className="gap-1.5"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Descartar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={!hayCambiosPendientes || guardando}
                          onClick={handleGuardarPermisos}
                          className="gap-1.5"
                        >
                          {guardando ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          Guardar Cambios
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Tira rápida de Usuarios dentro de este Rol */}
                  <div className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-wrap min-w-0">
                      <span className="text-xs font-medium text-muted-foreground">
                        Usuarios en este rol ({rolActual.total_usuarios}):
                      </span>
                      {rolActual.usuarios.length === 0 ? (
                        <span className="text-xs italic text-muted-foreground">
                          Ningún usuario asignado todavía
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {rolActual.usuarios.slice(0, 5).map((u) => (
                            <button
                              key={u.id_usuarios}
                              type="button"
                              onClick={() => setTabActiva("usuarios")}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                                u.activo
                                  ? "bg-muted/60 hover:bg-muted border-border text-foreground"
                                  : "bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300"
                              }`}
                              title={`${u.nombre} ${u.apellido} (${u.documento}) - ${u.estado_nombre}`}
                            >
                              <span className="h-4 w-4 rounded-full bg-primary/15 text-primary text-[10px] font-bold inline-flex items-center justify-center">
                                {obtenerIniciales(u.nombre, u.apellido)}
                              </span>
                              <span className="truncate max-w-[130px]">
                                {u.nombre} {u.apellido}
                              </span>
                            </button>
                          ))}
                          {rolActual.usuarios.length > 5 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-xs text-primary"
                              onClick={() => setTabActiva("usuarios")}
                            >
                              +{rolActual.usuarios.length - 5} más
                            </Button>
                          )}
                        </div>
                      )}
                    </div>

                    {puedeGestionarSuperAdmin && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="h-8 text-xs gap-1.5 shrink-0"
                        onClick={() => {
                          setBusquedaAsignarUsuario("");
                          setModalAsignarAbierto(true);
                        }}
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        Asignar Usuario
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Pestañas: Árbol de Interruptores vs Directorio de Usuarios del Rol */}
              <Tabs
                value={tabActiva}
                onValueChange={(v) => setTabActiva(v as "permisos" | "usuarios")}
              >
                <TabsList className="grid w-full sm:w-auto sm:inline-grid grid-cols-2">
                  <TabsTrigger value="permisos" className="gap-2">
                    <KeyRound className="h-4 w-4" />
                    <span>
                      Interruptores de Acceso ({permisosBorrador.size}/{totalCatalogo})
                    </span>
                  </TabsTrigger>
                  <TabsTrigger value="usuarios" className="gap-2">
                    <Users className="h-4 w-4" />
                    <span>Usuarios en este Rol ({rolActual.total_usuarios})</span>
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: ÁRBOL DE INTERRUPTORES POR MÓDULO -> SUBMÓDULO -> PANTALLA */}
                <TabsContent value="permisos" className="space-y-4 mt-4">
                  {/* Barra de herramientas del árbol */}
                  <Card>
                    <CardContent className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Filtrar módulo, submódulo o pantalla..."
                          value={busquedaPermiso}
                          onChange={(e) => setBusquedaPermiso(e.target.value)}
                          className="pl-9 h-9 text-sm"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => expandirOContraerTodo(true)}
                        >
                          Expandir todo
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 text-xs"
                          onClick={() => expandirOContraerTodo(false)}
                        >
                          Contraer todo
                        </Button>

                        {!rolActual.es_super_admin && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs"
                              onClick={() => marcarTodosLosPermisos(true)}
                            >
                              Activar todo
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8 text-xs text-rose-600 dark:text-rose-400"
                              onClick={() => marcarTodosLosPermisos(false)}
                            >
                              Apagar todo
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Módulos de Nivel 1 */}
                  <div className="space-y-3">
                    {arbolFiltrado.map((modulo) => {
                      const IconoModulo = ICONOS_MODULO[modulo.codigo] || Sparkles;
                      const tieneHijos = modulo.children && modulo.children.length > 0;
                      const hojasModulo = recolectarHojasSubarbol(modulo);
                      const hojasActivas = hojasModulo.filter((c) =>
                        permisosBorrador.has(c)
                      ).length;
                      const moduloActivo = permisosBorrador.has(modulo.codigo);
                      const esParcial =
                        moduloActivo && hojasActivas > 0 && hojasActivas < hojasModulo.length;
                      const expandido =
                        Boolean(busquedaPermiso.trim()) ||
                        Boolean(nodosExpandidos[modulo.codigo]);

                      return (
                        <Card
                          key={modulo.codigo}
                          className={`overflow-hidden transition-colors ${
                            moduloActivo
                              ? "border-primary/30"
                              : "border-border/70 opacity-85"
                          }`}
                        >
                          {/* Fila Módulo Nivel 1 */}
                          <div className="p-4 bg-muted/25 flex items-center justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                              {tieneHijos ? (
                                <button
                                  type="button"
                                  onClick={() => toggleExpandir(modulo.codigo)}
                                  className="p-1 rounded-md hover:bg-accent text-muted-foreground shrink-0 mt-0.5 sm:mt-0"
                                  aria-label={expandido ? "Contraer módulo" : "Expandir módulo"}
                                >
                                  {expandido ? (
                                    <ChevronDown className="h-4 w-4" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4" />
                                  )}
                                </button>
                              ) : (
                                <div className="w-6 shrink-0" />
                              )}

                              <div
                                className={`p-2 rounded-lg shrink-0 ${
                                  moduloActivo
                                    ? "bg-primary/15 text-primary"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                <IconoModulo className="h-5 w-5" />
                              </div>

                              <div
                                className="min-w-0 flex-1 cursor-pointer"
                                onClick={() => tieneHijos && toggleExpandir(modulo.codigo)}
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-base text-foreground">
                                    {modulo.nombre}
                                  </span>
                                  {tieneHijos && (
                                    <Badge
                                      variant="outline"
                                      className={`text-[11px] px-2 py-0 ${
                                        hojasActivas === hojasModulo.length
                                          ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10"
                                          : hojasActivas > 0
                                            ? "border-sky-500/40 text-sky-700 dark:text-sky-300 bg-sky-500/10"
                                            : "text-muted-foreground"
                                      }`}
                                    >
                                      {hojasActivas}/{hojasModulo.length} activos
                                    </Badge>
                                  )}
                                  {esParcial && !rolActual.es_super_admin && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        activarSubarbolCompleto(modulo);
                                      }}
                                      className="text-[11px] font-medium text-primary hover:underline"
                                    >
                                      Activar los {hojasModulo.length}
                                    </button>
                                  )}
                                </div>
                                {modulo.descripcion && (
                                  <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                                    {modulo.descripcion}
                                  </p>
                                )}
                              </div>
                            </div>

                            <Switch
                              checked={moduloActivo}
                              disabled={rolActual.es_super_admin}
                              onCheckedChange={(checked) => handleToggleNodo(modulo, checked)}
                              aria-label={`Interruptor módulo ${modulo.nombre}`}
                            />
                          </div>

                          {/* Hijos Nivel 2 */}
                          {tieneHijos && expandido && (
                            <div className="divide-y divide-border/60 border-t border-border/60">
                              {modulo.children.map((sub) => {
                                const tieneNietos = sub.children && sub.children.length > 0;
                                const subActivo = permisosBorrador.has(sub.codigo);
                                const hojasSub = recolectarHojasSubarbol(sub);
                                const hojasSubActivas = hojasSub.filter((c) =>
                                  permisosBorrador.has(c)
                                ).length;
                                const subParcial =
                                  tieneNietos &&
                                  subActivo &&
                                  hojasSubActivas > 0 &&
                                  hojasSubActivas < hojasSub.length;
                                const subExpandido =
                                  Boolean(busquedaPermiso.trim()) ||
                                  Boolean(nodosExpandidos[sub.codigo]);

                                return (
                                  <div key={sub.codigo} className="bg-card">
                                    <div className="py-3 px-4 pl-8 sm:pl-12 flex items-center justify-between gap-3 hover:bg-accent/25 transition-colors">
                                      <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                                        {tieneNietos ? (
                                          <button
                                            type="button"
                                            onClick={() => toggleExpandir(sub.codigo)}
                                            className="p-1 rounded hover:bg-accent text-muted-foreground shrink-0"
                                            aria-label={
                                              subExpandido
                                                ? "Contraer submódulo"
                                                : "Expandir submódulo"
                                            }
                                          >
                                            {subExpandido ? (
                                              <ChevronDown className="h-4 w-4" />
                                            ) : (
                                              <ChevronRight className="h-4 w-4" />
                                            )}
                                          </button>
                                        ) : (
                                          <span className="w-2 h-2 rounded-full bg-border shrink-0 ml-2 mr-1 mt-1.5 sm:mt-0" />
                                        )}

                                        <div
                                          className={`min-w-0 flex-1 ${
                                            tieneNietos ? "cursor-pointer" : ""
                                          }`}
                                          onClick={() =>
                                            tieneNietos && toggleExpandir(sub.codigo)
                                          }
                                        >
                                          <div className="flex flex-wrap items-center gap-2">
                                            <span
                                              className={`text-sm ${
                                                tieneNietos ? "font-semibold" : "font-medium"
                                              } text-foreground`}
                                            >
                                              {sub.nombre}
                                            </span>
                                            {tieneNietos && (
                                              <Badge
                                                variant="outline"
                                                className={`text-[10px] px-1.5 py-0 ${
                                                  hojasSubActivas === hojasSub.length
                                                    ? "border-emerald-500/40 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10"
                                                    : hojasSubActivas > 0
                                                      ? "border-sky-500/40 text-sky-700 dark:text-sky-300 bg-sky-500/10"
                                                      : "text-muted-foreground"
                                                }`}
                                              >
                                                {hojasSubActivas}/{hojasSub.length}
                                              </Badge>
                                            )}
                                            {subParcial && !rolActual.es_super_admin && (
                                              <button
                                                type="button"
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  activarSubarbolCompleto(sub);
                                                }}
                                                className="text-[11px] font-medium text-primary hover:underline"
                                              >
                                                Activar todos
                                              </button>
                                            )}
                                          </div>
                                          {sub.descripcion && (
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                              {sub.descripcion}
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <Switch
                                        checked={subActivo}
                                        disabled={rolActual.es_super_admin}
                                        onCheckedChange={(checked) =>
                                          handleToggleNodo(sub, checked)
                                        }
                                        aria-label={`Interruptor ${sub.nombre}`}
                                      />
                                    </div>

                                    {/* Nietos Nivel 3 (Pantallas y Acciones específicas dentro del submódulo) */}
                                    {tieneNietos && subExpandido && (
                                      <div className="bg-muted/15 border-t border-border/40 divide-y divide-border/40">
                                        {sub.children.map((hoja) => {
                                          const hojaActiva = permisosBorrador.has(hoja.codigo);
                                          return (
                                            <div
                                              key={hoja.codigo}
                                              className="py-2.5 px-4 pl-14 sm:pl-20 flex items-center justify-between gap-3 hover:bg-accent/30 transition-colors"
                                            >
                                              <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                  <span className="w-1.5 h-1.5 rounded-full bg-primary/50 shrink-0" />
                                                  <span className="text-sm font-medium text-foreground">
                                                    {hoja.nombre}
                                                  </span>
                                                </div>
                                                {hoja.descripcion && (
                                                  <p className="text-xs text-muted-foreground mt-0.5 pl-3.5">
                                                    {hoja.descripcion}
                                                  </p>
                                                )}
                                              </div>

                                              <Switch
                                                checked={hojaActiva}
                                                disabled={rolActual.es_super_admin}
                                                onCheckedChange={(checked) =>
                                                  handleToggleNodo(hoja, checked)
                                                }
                                                aria-label={`Interruptor ${hoja.nombre}`}
                                              />
                                            </div>
                                          );
                                        })}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </Card>
                      );
                    })}
                  </div>

                  {/* Barra inferior de guardado cuando hay cambios pendientes */}
                  {hayCambiosPendientes && !rolActual.es_super_admin && (
                    <div className="sticky bottom-3 z-20 p-3.5 rounded-xl border border-primary/40 bg-card/95 backdrop-blur shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-sm">
                        <span className="font-semibold text-foreground">
                          Tienes cambios pendientes en "{rolActual.nombre}"
                        </span>
                        <span className="text-muted-foreground ml-2 text-xs">
                          ({permisosBorrador.size} permisos seleccionados)
                        </span>
                      </div>
                      <div className="flex items-center gap-2 justify-end">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={guardando}
                          onClick={() => setPermisosBorrador(new Set(rolActual.permisos))}
                        >
                          Descartar
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={guardando}
                          onClick={handleGuardarPermisos}
                          className="gap-1.5"
                        >
                          {guardando ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Save className="h-4 w-4" />
                          )}
                          Guardar Cambios
                        </Button>
                      </div>
                    </div>
                  )}
                </TabsContent>

                {/* TAB 2: USUARIOS DENTRO DEL ROL */}
                <TabsContent value="usuarios" className="space-y-4 mt-4">
                  <Card>
                    <CardHeader className="pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Users className="h-5 w-5 text-primary" />
                          Colaboradores con el rol "{rolActual.nombre}"
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {rolActual.total_usuarios_activos} activo(s) de{" "}
                          {rolActual.total_usuarios} asignado(s) a este rol.
                          {rolActual.usuarios.some((u) => (u.otros_roles?.length || 0) > 0) &&
                            " Si un usuario posee varios roles, sus permisos efectivos son la suma de todos sus roles."}
                        </p>
                      </div>

                      {puedeGestionarSuperAdmin && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => {
                            setBusquedaAsignarUsuario("");
                            setModalAsignarAbierto(true);
                          }}
                          className="gap-1.5 shrink-0"
                        >
                          <UserPlus className="h-4 w-4" />
                          Asignar Usuario a este Rol
                        </Button>
                      )}
                    </CardHeader>

                    <CardContent className="space-y-4">
                      {rolActual.usuarios.length > 0 && (
                        <div className="relative max-w-md">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Buscar por nombre, documento o correo..."
                            value={busquedaUsuariosRol}
                            onChange={(e) => setBusquedaUsuariosRol(e.target.value)}
                            className="pl-9 h-9 text-sm"
                          />
                        </div>
                      )}

                      {usuariosDelRolFiltrados.length === 0 ? (
                        <div className="text-center py-12 border border-dashed rounded-lg space-y-3">
                          <Users className="h-9 w-9 text-muted-foreground/60 mx-auto" />
                          <div>
                            <p className="text-sm font-medium text-foreground">
                              {rolActual.usuarios.length === 0
                                ? `No hay usuarios asignados al rol "${rolActual.nombre}"`
                                : "Ningún usuario coincide con la búsqueda"}
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                              Puedes asignar colaboradores existentes directamente desde aquí.
                            </p>
                          </div>
                          {rolActual.usuarios.length === 0 && puedeGestionarSuperAdmin && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setModalAsignarAbierto(true)}
                              className="gap-1.5"
                            >
                              <UserPlus className="h-4 w-4" />
                              Asignar primer usuario
                            </Button>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {usuariosDelRolFiltrados.map((u) => {
                            const esMismoUsuarioSuperAdmin =
                              rolActual.es_super_admin &&
                              usuarioSesion?.id_usuarios === u.id_usuarios;

                            return (
                              <div
                                key={u.id_usuarios}
                                className="p-3.5 rounded-lg border border-border flex items-start justify-between gap-3 bg-card hover:border-primary/30 transition-colors"
                              >
                                <div className="flex items-start gap-3 min-w-0">
                                  <Avatar className="h-10 w-10 shrink-0">
                                    <AvatarFallback className="bg-primary/10 text-primary font-semibold text-sm">
                                      {obtenerIniciales(u.nombre, u.apellido)}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div className="min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="text-sm font-semibold text-foreground truncate">
                                        {u.nombre} {u.apellido}
                                      </p>
                                      <Badge
                                        variant="outline"
                                        className={`text-[10px] px-1.5 py-0 ${
                                          u.activo
                                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
                                            : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30"
                                        }`}
                                      >
                                        {u.estado_nombre}
                                      </Badge>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                      Doc: <span className="font-medium">{u.documento}</span>
                                      {u.correo_electronico ? ` · ${u.correo_electronico}` : ""}
                                    </p>

                                    {u.otros_roles && u.otros_roles.length > 0 && (
                                      <div className="flex flex-wrap items-center gap-1 pt-0.5">
                                        <span className="text-[10px] text-muted-foreground">
                                          También en:
                                        </span>
                                        {u.otros_roles.map((or) => (
                                          <Badge
                                            key={or.id_rol}
                                            variant="secondary"
                                            className="text-[10px] px-1.5 py-0"
                                          >
                                            {or.nombre_rol}
                                          </Badge>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {tienePermiso("gestion_humana.usuarios.expediente") && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8"
                                      title="Abrir expediente del usuario"
                                      onClick={() =>
                                        navigate(`/dashboard/usuarios/expediente/${u.id_usuarios}`)
                                      }
                                    >
                                      <FolderOpen className="h-4 w-4 text-primary" />
                                    </Button>
                                  )}
                                  {puedeGestionarSuperAdmin && (
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon"
                                      className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-500/10"
                                      disabled={esMismoUsuarioSuperAdmin}
                                      title={
                                        esMismoUsuarioSuperAdmin
                                          ? "No puedes quitarte a ti mismo el rol Super Administrador"
                                          : `Quitar a ${u.nombre} del rol ${rolActual.nombre}`
                                      }
                                      onClick={() => setUsuarioParaQuitar(u)}
                                    >
                                      <UserMinus className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>
      </div>

      {/* Modal para Asignar Usuarios al Rol Actual */}
      <Dialog open={modalAsignarAbierto} onOpenChange={setModalAsignarAbierto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Asignar usuario a "{rolActual?.nombre}"</DialogTitle>
            <DialogDescription>
              Selecciona un colaborador para incorporarlo a este rol. Sus permisos se actualizarán
              de inmediato.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar colaborador por nombre o documento..."
                value={busquedaAsignarUsuario}
                onChange={(e) => setBusquedaAsignarUsuario(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-border border rounded-lg">
              {candidatosAsignar.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8 px-4">
                  {usuariosDirectorio.length === (rolActual?.usuarios.length || 0)
                    ? "Todos los usuarios registrados ya pertenecen a este rol."
                    : "No se encontraron usuarios disponibles con ese filtro."}
                </p>
              ) : (
                candidatosAsignar.map((u) => (
                  <div
                    key={u.id_usuarios}
                    className="p-3 flex items-center justify-between gap-3 hover:bg-accent/40"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-medium truncate">
                          {u.nombre} {u.apellido}
                        </p>
                        <Badge
                          variant="outline"
                          className={`text-[10px] px-1.5 py-0 ${
                            u.activo
                              ? "border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                              : "border-rose-500/30 text-rose-700 dark:text-rose-400"
                          }`}
                        >
                          {u.estado_nombre}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        Doc: {u.documento}
                        {u.roles.length > 0
                          ? ` · Roles actuales: ${u.roles.map((r) => r.nombre_rol).join(", ")}`
                          : " · Sin rol asignado"}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={asignandoUsuarioId === u.id_usuarios}
                      onClick={() => handleAsignarUsuario(u.id_usuarios)}
                      className="h-8 text-xs gap-1 shrink-0"
                    >
                      {asignandoUsuarioId === u.id_usuarios ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Asignar
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalAsignarAbierto(false)}
            >
              Cerrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal para Crear Nuevo Rol */}
      <Dialog open={modalNuevoRolAbierto} onOpenChange={setModalNuevoRolAbierto}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Crear Nuevo Rol</DialogTitle>
            <DialogDescription>
              El nuevo rol iniciará sin permisos activos para que enciendas únicamente los
              interruptores que necesite.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCrearNuevoRol} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nombreNuevoRol">Nombre del Rol *</Label>
              <Input
                id="nombreNuevoRol"
                placeholder="Ej. Supervisor de Planta, Auxiliar Contable..."
                value={nombreNuevoRol}
                onChange={(e) => setNombreNuevoRol(e.target.value)}
                required
              />
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalNuevoRolAbierto(false)}
                disabled={creandoRol}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={creandoRol || !nombreNuevoRol.trim()}>
                {creandoRol ? "Creando..." : "Crear Rol"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmación para quitar usuario de un rol */}
      <ConfirmDialog
        open={Boolean(usuarioParaQuitar)}
        onOpenChange={(open) => {
          if (!open && !quitandoUsuario) setUsuarioParaQuitar(null);
        }}
        title="Quitar usuario del rol"
        description={
          usuarioParaQuitar && rolActual
            ? `¿Deseas retirar a "${usuarioParaQuitar.nombre} ${usuarioParaQuitar.apellido}" del rol "${rolActual.nombre}"?`
            : ""
        }
        confirmText={quitandoUsuario ? "Retirando..." : "Sí, quitar del rol"}
        cancelText="Cancelar"
        variant="destructive"
        onConfirm={handleConfirmarQuitarUsuario}
      />
      {/* Confirmación al cambiar de rol con cambios sin guardar */}
      <ConfirmDialog
        open={Boolean(rolPendienteCambio)}
        onOpenChange={(open) => {
          if (!open) setRolPendienteCambio(null);
        }}
        title="Tienes cambios sin guardar"
        description={
          rolActual && rolPendienteCambio
            ? `Modificaste los interruptores del rol "${rolActual.nombre}" sin guardarlos. ¿Deseas descartar esos cambios y pasar a "${rolPendienteCambio.nombre}"?`
            : ""
        }
        confirmText="Descartar y cambiar de rol"
        cancelText="Seguir editando"
        variant="destructive"
        onConfirm={() => {
          if (rolPendienteCambio) {
            aplicarCambioDeRol(rolPendienteCambio);
            setRolPendienteCambio(null);
          }
        }}
      />
    </PageContainer>
  );
};

export default NivelesAcceso;
