import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { API_BASE_URL } from "@/config/api";
import {
  getAuthToken,
  getStoredUser,
  isSuperAdminUser,
  StoredRol,
  StoredUsuario,
  updateStoredUserPermisos,
} from "@/lib/auth";

const OPERARIO_ROLE_IDS = [8, 9, 10, 11];

const PERMISOS_OPERARIO_FALLBACK = [
  "gestion_humana",
  "gestion_humana.ausentismo",
  "gestion_humana.ausentismo.registrar",
  "produccion",
  "produccion.agregar",
  "produccion.paro_maquina",
  "inventario",
  "inventario.conteo",
  "inventario.conteo.contar",
  "inventario.conteo.corregir",
];

const PERMISOS_ADMIN_FALLBACK = [
  "inicio",
  "gestion_humana",
  "gestion_humana.usuarios",
  "gestion_humana.usuarios.crear",
  "gestion_humana.usuarios.ver",
  "gestion_humana.usuarios.expediente",
  "gestion_humana.usuarios.configuracion",
  "gestion_humana.nomina",
  "gestion_humana.nomina.hacer",
  "gestion_humana.nomina.ver",
  "gestion_humana.nomina.configuracion",
  "gestion_humana.ausentismo",
  "gestion_humana.ausentismo.registrar",
  "gestion_humana.sst",
  "gestion_humana.bienestar",
  "gestion_humana.contratacion",
  "produccion",
  "produccion.agregar",
  "produccion.paro_maquina",
  "produccion.ver",
  "produccion.informes",
  "produccion.ver_paros",
  "produccion.corregir",
  "produccion.configuracion",
  "inventario",
  "inventario.productos",
  "inventario.productos.catalogo",
  "inventario.productos.crear_editar",
  "inventario.productos.archivados",
  "inventario.productos.configuracion",
  "inventario.productos.etiquetas",
  "inventario.bodegas",
  "inventario.bodegas.ver_inventario",
  "inventario.bodegas.traslados",
  "inventario.bodegas.gestionar",
  "inventario.bodegas.ajustes",
  "inventario.costos",
  "inventario.conteo",
  "inventario.conteo.contar",
  "inventario.conteo.corregir",
  "inventario.conteo.resultados",
  "compras",
  "compras.ingresar_factura",
  "compras.ver_factura",
  "compras.gestionar_proveedores",
  "compras.configuracion_proveedores",
  "compras.productos_x_proveedor",
  "ventas",
  "ventas.venta_producto",
  "ventas.ver_ventas",
  "ventas.gestionar_clientes",
  "ventas.configuracion_clientes",
  "cajas",
  "cajas.ver",
  "cajas.movimientos",
  "cajas.configuracion",
  "gestion_tareas",
  "gestion_tareas.ver",
  "gestion_tareas.gestionar",
  "notas",
  "notas.ver",
  "notas.gestionar",
  "documentos",
];

/**
 * Mapa exacto de rutas del frontend hacia el código(s) de permiso requerido(s).
 * Si una ruta acepta varios códigos, basta con tener cualquiera de ellos.
 */
const REGLAS_RUTA_PERMISOS: Array<{
  match: (pathname: string) => boolean;
  permisos: string[];
}> = [
  // Gestión Humana - Usuarios
  { match: (p) => p === "/dashboard/gestion-humana/usuarios", permisos: ["gestion_humana.usuarios"] },
  { match: (p) => p === "/dashboard/usuarios/crear-usuarios", permisos: ["gestion_humana.usuarios.crear"] },
  { match: (p) => p === "/dashboard/usuarios/ver-usuarios", permisos: ["gestion_humana.usuarios.ver"] },
  { match: (p) => p.startsWith("/dashboard/usuarios/editar-usuarios"), permisos: ["gestion_humana.usuarios.editar"] },
  { match: (p) => p.startsWith("/dashboard/usuarios/expediente"), permisos: ["gestion_humana.usuarios.expediente"] },
  { match: (p) => p === "/dashboard/usuarios/configuracion", permisos: ["gestion_humana.usuarios.configuracion"] },

  // Gestión Humana - Nómina
  { match: (p) => p === "/dashboard/gestion-humana/nomina", permisos: ["gestion_humana.nomina"] },
  { match: (p) => p === "/dashboard/nomina/hacer-nomina", permisos: ["gestion_humana.nomina.hacer"] },
  { match: (p) => p === "/dashboard/nomina/ver-nominas", permisos: ["gestion_humana.nomina.ver"] },
  { match: (p) => p === "/dashboard/nomina/configuracion", permisos: ["gestion_humana.nomina.configuracion"] },

  // Gestión Humana - Ausentismo
  { match: (p) => p === "/dashboard/gestion-humana/ausentismo", permisos: ["gestion_humana.ausentismo"] },
  { match: (p) => p === "/dashboard/ausentismo/registrar", permisos: ["gestion_humana.ausentismo.registrar"] },
  { match: (p) => p === "/dashboard/ausentismo/ver", permisos: ["gestion_humana.ausentismo.ver"] },
  { match: (p) => p === "/dashboard/ausentismo/configuracion", permisos: ["gestion_humana.ausentismo.configuracion"] },

  // Gestión Humana - Niveles de Acceso y otros apartados
  { match: (p) => p === "/dashboard/gestion-humana/niveles-de-acceso", permisos: ["gestion_humana.niveles_acceso"] },
  { match: (p) => p === "/dashboard/gestion-humana/sst", permisos: ["gestion_humana.sst"] },
  { match: (p) => p === "/dashboard/gestion-humana/bienestar", permisos: ["gestion_humana.bienestar"] },
  { match: (p) => p === "/dashboard/gestion-humana/contratacion", permisos: ["gestion_humana.contratacion"] },

  // Producción
  { match: (p) => p === "/dashboard/produccion/agregar", permisos: ["produccion.agregar"] },
  { match: (p) => p === "/dashboard/produccion/paro-maquina", permisos: ["produccion.paro_maquina"] },
  { match: (p) => p === "/dashboard/produccion/ver", permisos: ["produccion.ver"] },
  { match: (p) => p === "/dashboard/produccion/informes", permisos: ["produccion.informes"] },
  { match: (p) => p === "/dashboard/produccion/ver-paros", permisos: ["produccion.ver_paros"] },
  { match: (p) => p === "/dashboard/produccion/corregir", permisos: ["produccion.corregir"] },
  { match: (p) => p === "/dashboard/produccion/configuracion", permisos: ["produccion.configuracion"] },

  // Inventario y Productos
  { match: (p) => p === "/dashboard/inventario/productos", permisos: ["inventario.productos"] },
  { match: (p) => p === "/dashboard/productos/catalogo-general", permisos: ["inventario.productos.catalogo"] },
  { match: (p) => p === "/dashboard/productos/crear-editar", permisos: ["inventario.productos.crear_editar"] },
  { match: (p) => p === "/dashboard/productos/archivados", permisos: ["inventario.productos.archivados"] },
  { match: (p) => p === "/dashboard/productos/configuracion", permisos: ["inventario.productos.configuracion"] },
  { match: (p) => p === "/dashboard/productos/etiqueta-codigos", permisos: ["inventario.productos.etiquetas"] },

  { match: (p) => p === "/dashboard/inventario/bodegas", permisos: ["inventario.bodegas"] },
  { match: (p) => p === "/dashboard/inventario/ver-inventario", permisos: ["inventario.bodegas.ver_inventario"] },
  { match: (p) => p === "/dashboard/inventario/traslados-bodegas", permisos: ["inventario.bodegas.traslados"] },
  { match: (p) => p === "/dashboard/inventario/gestionar-bodegas", permisos: ["inventario.bodegas.gestionar"] },
  { match: (p) => p === "/dashboard/inventario/ajuste-inventario", permisos: ["inventario.bodegas.ajustes"] },

  { match: (p) => p === "/dashboard/costos/ver-costos", permisos: ["inventario.costos"] },

  { match: (p) => p === "/dashboard/inventario/conteo", permisos: ["inventario.conteo"] },
  { match: (p) => p === "/dashboard/conteo/contar", permisos: ["inventario.conteo.contar"] },
  { match: (p) => p === "/dashboard/conteo/corregir", permisos: ["inventario.conteo.corregir"] },
  { match: (p) => p === "/dashboard/conteo/resultados", permisos: ["inventario.conteo.resultados"] },

  // Compras
  { match: (p) => p === "/dashboard/compras/ingresar-factura", permisos: ["compras.ingresar_factura"] },
  { match: (p) => p === "/dashboard/compras/ver-factura", permisos: ["compras.ver_factura"] },
  { match: (p) => p === "/dashboard/compras/gestionar-proveedores", permisos: ["compras.gestionar_proveedores"] },
  { match: (p) => p === "/dashboard/compras/configuracion-proveedores", permisos: ["compras.configuracion_proveedores"] },
  { match: (p) => p === "/dashboard/compras/productos-x-proveedor", permisos: ["compras.productos_x_proveedor"] },

  // Ventas y Clientes
  { match: (p) => p === "/dashboard/ventas/venta-producto", permisos: ["ventas.venta_producto"] },
  { match: (p) => p === "/dashboard/ventas/ver-ventas", permisos: ["ventas.ver_ventas"] },
  { match: (p) => p === "/dashboard/clientes/gestionar-clientes", permisos: ["ventas.gestionar_clientes"] },
  { match: (p) => p === "/dashboard/clientes/configuracion-clientes", permisos: ["ventas.configuracion_clientes"] },

  // Cajas
  { match: (p) => p === "/dashboard/cajas/ver-cajas", permisos: ["cajas.ver"] },
  { match: (p) => p === "/dashboard/cajas/hacer-movimientos", permisos: ["cajas.movimientos"] },
  { match: (p) => p === "/dashboard/cajas/configuracion", permisos: ["cajas.configuracion"] },

  // Tareas, Notas y Documentos
  { match: (p) => p === "/dashboard/gestion-tareas", permisos: ["gestion_tareas", "gestion_tareas.ver", "gestion_tareas.gestionar"] },
  { match: (p) => p === "/dashboard/notas", permisos: ["notas", "notas.ver", "notas.gestionar"] },
  { match: (p) => p === "/dashboard/documentos/gestionar", permisos: ["documentos"] },
];

export function obtenerPermisosPorRuta(pathname: string): string[] | null {
  for (const regla of REGLAS_RUTA_PERMISOS) {
    if (regla.match(pathname)) {
      return regla.permisos;
    }
  }
  return null;
}

function calcularEstadoInicial(usuario: StoredUsuario | null): {
  esSuperAdmin: boolean;
  roles: StoredRol[];
  permisos: string[];
} {
  const roles = Array.isArray(usuario?.roles) ? usuario!.roles! : [];
  const esSuper = isSuperAdminUser(usuario);
  if (esSuper) {
    return {
      esSuperAdmin: true,
      roles,
      permisos: [],
    };
  }
  if (Array.isArray(usuario?.permisos)) {
    return {
      esSuperAdmin: false,
      roles,
      permisos: usuario!.permisos!,
    };
  }
  // Sesión previa en localStorage antes del despliegue de Niveles de Acceso
  if (roles.length === 0) {
    return { esSuperAdmin: false, roles, permisos: [] };
  }
  const soloOperario = roles.every((r) => OPERARIO_ROLE_IDS.includes(Number(r.id_rol)));
  return {
    esSuperAdmin: false,
    roles,
    permisos: soloOperario ? PERMISOS_OPERARIO_FALLBACK : PERMISOS_ADMIN_FALLBACK,
  };
}

export interface PermisosContextValue {
  esSuperAdmin: boolean;
  esRolOperarioPlanta: boolean;
  usarConteoDirectoSidebar: boolean;
  roles: StoredRol[];
  permisosSet: Set<string>;
  cargandoPermisos: boolean;
  tienePermiso: (codigo: string) => boolean;
  tieneAlgunPermiso: (codigos: string[]) => boolean;
  puedeAccederRuta: (pathname: string, permitirCorreccionOperarios?: boolean) => boolean;
  recargarPermisos: () => Promise<void>;
}

const PermisosContext = createContext<PermisosContextValue | null>(null);

export const PermisosProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [estado, setEstado] = useState(() => calcularEstadoInicial(getStoredUser()));
  const [cargandoPermisos, setCargandoPermisos] = useState(false);

  const recargarPermisos = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      setCargandoPermisos(true);
      const res = await fetch(`${API_BASE_URL}/api/niveles-acceso/mis-permisos`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        const nuevosPermisos: string[] = Array.isArray(data.permisos) ? data.permisos : [];
        const nuevoSuper = Boolean(data.es_super_admin);

        setEstado((prev) => {
          const nuevosRoles: StoredRol[] = Array.isArray(data.roles)
            ? data.roles
            : prev.roles;

          updateStoredUserPermisos(nuevosPermisos, nuevosRoles, nuevoSuper);

          const mismosPermisos =
            prev.permisos.length === nuevosPermisos.length &&
            prev.permisos.every((p, idx) => p === nuevosPermisos[idx]);
          const mismosRoles =
            prev.roles.length === nuevosRoles.length &&
            prev.roles.every((r, idx) => Number(r.id_rol) === Number(nuevosRoles[idx]?.id_rol));

          if (prev.esSuperAdmin === nuevoSuper && mismosPermisos && mismosRoles) {
            return prev;
          }

          return {
            esSuperAdmin: nuevoSuper,
            roles: nuevosRoles,
            permisos: nuevosPermisos,
          };
        });
      }
    } catch {
      // Conservar permisos locales si hay desconexión momentánea
    } finally {
      setCargandoPermisos(false);
    }
  }, []);

  useEffect(() => {
    void recargarPermisos();

    let ultimaRecargaFocus = Date.now();
    const handlePermisosEvent = () => {
      ultimaRecargaFocus = Date.now();
      void recargarPermisos();
    };
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "hidden") return;
      const ahora = Date.now();
      if (ahora - ultimaRecargaFocus >= 30_000) {
        ultimaRecargaFocus = ahora;
        void recargarPermisos();
      }
    };

    window.addEventListener("permisos-actualizados", handlePermisosEvent);
    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    return () => {
      window.removeEventListener("permisos-actualizados", handlePermisosEvent);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [recargarPermisos]);

  const permisosSet = useMemo(() => new Set(estado.permisos), [estado.permisos]);

  const esRolOperarioPlanta = useMemo(() => {
    if (estado.esSuperAdmin || estado.roles.length === 0) return false;
    return estado.roles.every((r) => OPERARIO_ROLE_IDS.includes(Number(r.id_rol)));
  }, [estado.esSuperAdmin, estado.roles]);

  const tienePermiso = useCallback(
    (codigo: string) => {
      if (estado.esSuperAdmin) return true;
      return permisosSet.has(codigo);
    },
    [estado.esSuperAdmin, permisosSet]
  );

  const tieneAlgunPermiso = useCallback(
    (codigos: string[]) => {
      if (estado.esSuperAdmin) return true;
      return codigos.some((c) => permisosSet.has(c));
    },
    [estado.esSuperAdmin, permisosSet]
  );

  // Muestra "Conteo Fin de Año" directo en nivel 1 del sidebar cuando el rol tiene Conteo
  // pero no tiene Productos, Bodegas ni Costos (ej. tablets de operarios en planta)
  const usarConteoDirectoSidebar = useMemo(() => {
    if (estado.esSuperAdmin) return false;
    const tieneConteo = permisosSet.has("inventario.conteo");
    const tieneOtroInventario =
      permisosSet.has("inventario.productos") ||
      permisosSet.has("inventario.bodegas") ||
      permisosSet.has("inventario.costos");
    return tieneConteo && !tieneOtroInventario;
  }, [estado.esSuperAdmin, permisosSet]);

  const puedeAccederRuta = useCallback(
    (pathname: string, permitirCorreccionOperarios = true) => {
      if (pathname === "/dashboard") {
        return true;
      }
      if (estado.esSuperAdmin) {
        return true;
      }
      // Para operarios puros de planta, la ruta /dashboard/conteo/corregir también respeta el switch global del módulo conteo
      if (
        pathname === "/dashboard/conteo/corregir" &&
        esRolOperarioPlanta &&
        !permitirCorreccionOperarios
      ) {
        return false;
      }

      const requeridos = obtenerPermisosPorRuta(pathname);
      if (!requeridos) {
        return true;
      }
      return requeridos.some((codigo) => permisosSet.has(codigo));
    },
    [estado.esSuperAdmin, esRolOperarioPlanta, permisosSet]
  );

  const value = useMemo<PermisosContextValue>(
    () => ({
      esSuperAdmin: estado.esSuperAdmin,
      esRolOperarioPlanta,
      usarConteoDirectoSidebar,
      roles: estado.roles,
      permisosSet,
      cargandoPermisos,
      tienePermiso,
      tieneAlgunPermiso,
      puedeAccederRuta,
      recargarPermisos,
    }),
    [
      estado.esSuperAdmin,
      esRolOperarioPlanta,
      usarConteoDirectoSidebar,
      estado.roles,
      permisosSet,
      cargandoPermisos,
      tienePermiso,
      tieneAlgunPermiso,
      puedeAccederRuta,
      recargarPermisos,
    ]
  );

  return <PermisosContext.Provider value={value}>{children}</PermisosContext.Provider>;
};

export function usePermisos(): PermisosContextValue {
  const ctx = useContext(PermisosContext);
  if (!ctx) {
    throw new Error("usePermisos debe utilizarse dentro de <PermisosProvider>");
  }
  return ctx;
}

export function emitirEventoPermisosActualizados(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("permisos-actualizados"));
  }
}
