import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Upload,
  Download,
  RefreshCw,
  Search,
  Users,
  Package,
  History,
  Trash2,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  PackagePlus,
  Plus,
} from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { usePermisos } from "@/hooks/use-permisos";
import { API_BASE_URL } from "@/config/api";

interface ProductoResumen {
  id_conteo_producto: number;
  codigo?: string | null;
  nombre: string;
  total_sumado: number;
  total_restado: number;
  total_contado: number;
  cantidad_movimientos: number;
  usuarios_participantes: number;
}

interface UsuarioResumen {
  id_usuarios: number;
  usuario_nombre: string;
  documento: string;
  total_sumado: number;
  total_restado: number;
  total_neto: number;
  cantidad_movimientos: number;
  productos_distintos: number;
}

interface DetalleUsuarioProducto {
  id_usuarios: number;
  usuario_nombre: string;
  documento: string;
  id_conteo_producto: number;
  producto_codigo?: string | null;
  producto_nombre: string;
  total_sumado: number;
  total_restado: number;
  total_neto: number;
  cantidad_movimientos: number;
}

interface MovimientoConteo {
  id_conteo_movimiento: number;
  id_conteo_producto: number;
  producto_codigo?: string | null;
  producto_nombre: string;
  id_usuario: number;
  usuario_nombre: string;
  usuario_documento: string;
  tipo: "CONTEO" | "CORRECCION";
  cantidad: number;
  observacion: string | null;
  fecha_hora: string;
}

interface TotalesResumen {
  total_productos: number;
  productos_contados: number;
  productos_sin_contar: number;
  total_unidades: number;
  total_movimientos: number;
}

const formatearNumero = (valor: number) =>
  Number(valor || 0).toLocaleString("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

const formatearFechaHora = (fechaIso: string) => {
  try {
    return new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(fechaIso));
  } catch {
    return fechaIso;
  }
};

const ResultadosConteo = () => {
  const { toast } = useToast();
  const { esSuperAdmin } = usePermisos();
  const [cargando, setCargando] = useState(true);
  const [productos, setProductos] = useState<ProductoResumen[]>([]);
  const [porUsuario, setPorUsuario] = useState<UsuarioResumen[]>([]);
  const [detallePorUsuario, setDetallePorUsuario] = useState<DetalleUsuarioProducto[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoConteo[]>([]);
  const [totales, setTotales] = useState<TotalesResumen>({
    total_productos: 0,
    productos_contados: 0,
    productos_sin_contar: 0,
    total_unidades: 0,
    total_movimientos: 0,
  });

  // Config toggles: permisos para operarios
  const [permitirCorreccionOperarios, setPermitirCorreccionOperarios] = useState(false);
  const [actualizandoConfig, setActualizandoConfig] = useState(false);
  const [permitirAgregarOperarios, setPermitirAgregarOperarios] = useState(false);
  const [actualizandoConfigAgregar, setActualizandoConfigAgregar] = useState(false);

  // Apartado para agregar producto individual sin borrar nada
  const [nuevoProductoCodigo, setNuevoProductoCodigo] = useState("");
  const [nuevoProductoNombre, setNuevoProductoNombre] = useState("");
  const [agregandoProducto, setAgregandoProducto] = useState(false);

  // Filtros
  const [buscarProducto, setBuscarProducto] = useState("");
  const [filtroEstado, setFiltroEstado] = useState<"todos" | "contados" | "sin_contar">("todos");
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<string>("todos");
  const [filtroTipoMov, setFiltroTipoMov] = useState<string>("todos");
  const [filtroUsuarioMov, setFiltroUsuarioMov] = useState<string>("todos");

  // Modal importar Excel
  const [modalExcelOpen, setModalExcelOpen] = useState(false);
  const [archivoExcel, setArchivoExcel] = useState<File | null>(null);
  const [reemplazarLista, setReemplazarLista] = useState(false);
  const [importandoExcel, setImportandoExcel] = useState(false);

  // Exportar / Reiniciar
  const [exportandoEndpoint, setExportandoEndpoint] = useState<string | null>(null);
  const exportando = exportandoEndpoint !== null;
  const [confirmReiniciarMode, setConfirmReiniciarMode] = useState<null | "conteos" | "todo">(null);
  const [reiniciando, setReiniciando] = useState(false);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    try {
      const [configRes, resumenRes, movsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/conteo-inventario/config`),
        fetch(`${API_BASE_URL}/api/conteo-inventario/resumen`),
        fetch(`${API_BASE_URL}/api/conteo-inventario/movimientos?limite=500`),
      ]);

      const [configData, resumenData, movsData] = await Promise.all([
        configRes.json(),
        resumenRes.json(),
        movsRes.json(),
      ]);

      if (configRes.ok && configData.success) {
        setPermitirCorreccionOperarios(Boolean(configData.config?.permitir_correccion_operarios));
        setPermitirAgregarOperarios(Boolean(configData.config?.permitir_agregar_operarios));
      }
      if (resumenRes.ok && resumenData.success) {
        setProductos(resumenData.productos || []);
        setPorUsuario(resumenData.por_usuario || []);
        setDetallePorUsuario(resumenData.detalle_por_usuario || []);
        setTotales(resumenData.totales || {
          total_productos: 0,
          productos_contados: 0,
          productos_sin_contar: 0,
          total_unidades: 0,
          total_movimientos: 0,
        });
      }
      if (movsRes.ok && movsData.success) {
        setMovimientos(movsData.movimientos || []);
      }
    } catch (error) {
      console.error("Error cargando resultados del conteo:", error);
      toast({
        title: "Error",
        description: "No se pudieron cargar los resultados del conteo.",
        variant: "destructive",
      });
    } finally {
      setCargando(false);
    }
  }, [toast]);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  const cambiarPermisoCorreccion = async (nuevoValor: boolean) => {
    setActualizandoConfig(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/conteo-inventario/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permitir_correccion_operarios: nuevoValor }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast({
          title: "Error",
          description: data.message || data.error || "No se pudo cambiar la configuración.",
          variant: "destructive",
        });
        return;
      }
      const valorFinal = Boolean(data.config?.permitir_correccion_operarios);
      setPermitirCorreccionOperarios(valorFinal);
      window.dispatchEvent(
        new CustomEvent("conteo-config-updated", {
          detail: { permitir_correccion_operarios: valorFinal },
        })
      );
      toast({
        title: valorFinal ? "Restar habilitado para todos" : "Restar solo para administradores",
        description: data.message,
      });
    } catch (error) {
      console.error("Error actualizando configuración:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo actualizar la configuración.",
        variant: "destructive",
      });
    } finally {
      setActualizandoConfig(false);
    }
  };

  const cambiarPermisoAgregar = async (nuevoValor: boolean) => {
    setActualizandoConfigAgregar(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/conteo-inventario/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permitir_agregar_operarios: nuevoValor }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast({
          title: "Error",
          description: data.message || data.error || "No se pudo cambiar la configuración.",
          variant: "destructive",
        });
        return;
      }
      const valorFinal = Boolean(data.config?.permitir_agregar_operarios);
      setPermitirAgregarOperarios(valorFinal);
      window.dispatchEvent(
        new CustomEvent("conteo-config-updated", {
          detail: { permitir_agregar_operarios: valorFinal },
        })
      );
      toast({
        title: valorFinal
          ? "Agregar productos habilitado para todos"
          : "Agregar productos solo para administradores",
        description: data.message,
      });
    } catch (error) {
      console.error("Error actualizando permiso de agregar:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo actualizar la configuración.",
        variant: "destructive",
      });
    } finally {
      setActualizandoConfigAgregar(false);
    }
  };

  const handleAgregarProductoIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombreLimpio = nuevoProductoNombre.trim();
    const codigoLimpio = nuevoProductoCodigo.trim();
    if (!nombreLimpio) {
      toast({
        title: "Nombre requerido",
        description: "Escribe el nombre del producto que deseas agregar a la lista.",
        variant: "destructive",
      });
      return;
    }

    setAgregandoProducto(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/conteo-inventario/productos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombreLimpio,
          codigo: codigoLimpio || null,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        toast({
          title: "No se pudo agregar",
          description: data.message || data.error || "Verifica el nombre del producto.",
          variant: "destructive",
        });
        return;
      }

      const prodCreado = data.producto;
      setNuevoProductoCodigo("");
      setNuevoProductoNombre("");

      if (prodCreado?.id_conteo_producto) {
        setProductos((prev) =>
          [
            ...prev,
            {
              id_conteo_producto: prodCreado.id_conteo_producto,
              codigo: prodCreado.codigo || null,
              nombre: prodCreado.nombre,
              total_sumado: 0,
              total_restado: 0,
              total_contado: 0,
              cantidad_movimientos: 0,
              usuarios_participantes: 0,
            },
          ].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
        );
        setTotales((prev) => ({
          ...prev,
          total_productos: prev.total_productos + 1,
          productos_sin_contar: prev.productos_sin_contar + 1,
        }));
      } else {
        void cargarTodo();
      }

      toast({
        title: "Producto agregado a la lista",
        description: `Se añadió "${prodCreado?.nombre || nombreLimpio}". La lista actual y los conteos existentes se mantienen intactos.`,
      });
    } catch (error) {
      console.error("Error agregando producto a la lista:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo agregar el producto.",
        variant: "destructive",
      });
    } finally {
      setAgregandoProducto(false);
    }
  };

  const subirExcel = async () => {
    if (!archivoExcel) {
      toast({
        title: "Seleccione un archivo",
        description: "Elija un archivo .xlsx o .csv con los nombres de productos.",
        variant: "destructive",
      });
      return;
    }

    setImportandoExcel(true);
    try {
      const formData = new FormData();
      formData.append("archivo", archivoExcel);
      formData.append("reemplazar", String(reemplazarLista));

      const res = await fetch(`${API_BASE_URL}/api/conteo-inventario/importar-excel`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        toast({
          title: "Error al importar",
          description: data.message || data.error || "Verifica el formato del archivo.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Productos cargados",
        description:
          data.message ||
          `Se agregaron ${data.insertados} producto(s). Total en lista: ${data.totalEnCatalogo}.`,
      });
      setModalExcelOpen(false);
      setArchivoExcel(null);
      setReemplazarLista(false);
      void cargarTodo();
    } catch (error) {
      console.error("Error importando Excel:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo subir el archivo.",
        variant: "destructive",
      });
    } finally {
      setImportandoExcel(false);
    }
  };

  const descargarArchivo = async (endpoint: string, nombrePorDefecto: string) => {
    setExportandoEndpoint(endpoint);
    try {
      const res = await fetch(`${API_BASE_URL}${endpoint}`);
      if (!res.ok) {
        toast({
          title: "Error al descargar",
          description: "No se pudo generar el archivo Excel.",
          variant: "destructive",
        });
        return;
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nombrePorDefecto;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error descargando Excel:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo descargar el archivo.",
        variant: "destructive",
      });
    } finally {
      setExportandoEndpoint(null);
    }
  };

  const ejecutarReinicio = async () => {
    if (!confirmReiniciarMode) return;
    setReiniciando(true);
    try {
      const eliminarProductos = confirmReiniciarMode === "todo";
      const res = await fetch(
        `${API_BASE_URL}/api/conteo-inventario/reiniciar?eliminarProductos=${eliminarProductos}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast({
          title: "Error",
          description: data.message || data.error || "No se pudo reiniciar.",
          variant: "destructive",
        });
        return;
      }
      toast({
        title: "Conteo reiniciado",
        description: data.message,
      });
      void cargarTodo();
    } catch (error) {
      console.error("Error reiniciando conteo:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo reiniciar el conteo.",
        variant: "destructive",
      });
    } finally {
      setReiniciando(false);
      setConfirmReiniciarMode(null);
    }
  };

  const productosFiltrados = useMemo(() => {
    const q = buscarProducto.trim().toLowerCase();
    return productos.filter((p) => {
      if (
        q &&
        !p.nombre.toLowerCase().includes(q) &&
        !(p.codigo && p.codigo.toLowerCase().includes(q))
      ) {
        return false;
      }
      if (filtroEstado === "contados" && p.total_contado <= 0) return false;
      if (filtroEstado === "sin_contar" && p.total_contado > 0) return false;
      return true;
    });
  }, [productos, buscarProducto, filtroEstado]);

  const detalleUsuarioFiltrado = useMemo(() => {
    if (usuarioSeleccionado === "todos") return detallePorUsuario;
    return detallePorUsuario.filter((d) => String(d.id_usuarios) === usuarioSeleccionado);
  }, [detallePorUsuario, usuarioSeleccionado]);

  const movimientosFiltrados = useMemo(() => {
    return movimientos.filter((m) => {
      if (filtroTipoMov !== "todos" && m.tipo !== filtroTipoMov) return false;
      if (filtroUsuarioMov !== "todos" && String(m.id_usuario) !== filtroUsuarioMov) return false;
      return true;
    });
  }, [movimientos, filtroTipoMov, filtroUsuarioMov]);

  return (
    <PageContainer>
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <PageTitle title="Conteo Fin de Año — Resultados y Excel" />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={cargarTodo} disabled={cargando}>
            <RefreshCw className={`h-4 w-4 mr-2 ${cargando ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
          <Button variant="outline" size="sm" onClick={() => setModalExcelOpen(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Subir Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              descargarArchivo(
                "/api/conteo-inventario/exportar-excel",
                `inventario_fin_de_ano_${new Date().toISOString().slice(0, 10)}.xlsx`
              )
            }
            disabled={exportando || totales.total_productos === 0}
          >
            {exportandoEndpoint === "/api/conteo-inventario/exportar-excel" ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Exportar Reporte (3 hojas)
          </Button>
          <Button
            size="sm"
            onClick={() =>
              descargarArchivo(
                "/api/conteo-inventario/exportar-formato-importacion",
                `Importacion_conteo_fisico_ACQUAPACK_${new Date().toISOString().slice(0, 10)}.xlsx`
              )
            }
            disabled={exportando}
          >
            {exportandoEndpoint === "/api/conteo-inventario/exportar-formato-importacion" ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4 mr-2" />
            )}
            Exportar Formato Importación
          </Button>
        </div>
      </div>

      {/* Controles de permisos para operarios */}
      <Card>
        <CardContent className="py-4 space-y-4 divide-y">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-sm md:text-base">
                  Permiso de Corrección (Restar) para Operarios
                </p>
                <p className="text-xs md:text-sm text-muted-foreground">
                  {permitirCorreccionOperarios
                    ? "Activado: todos los usuarios (incluyendo operarios) pueden restar cantidades."
                    : "Desactivado: solo los administradores pueden restar cantidades."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Badge variant={permitirCorreccionOperarios ? "default" : "secondary"}>
                {permitirCorreccionOperarios ? "Todos" : "Solo Admins"}
              </Badge>
              <Switch
                checked={permitirCorreccionOperarios}
                onCheckedChange={cambiarPermisoCorreccion}
                disabled={actualizandoConfig}
                aria-label="Habilitar restar para operarios"
              />
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              <PackagePlus className="h-5 w-5 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-sm md:text-base">
                  Permiso para Agregar Productos a la Lista (Operarios)
                </p>
                <p className="text-xs md:text-sm text-muted-foreground">
                  {permitirAgregarOperarios
                    ? "Activado: los operarios también pueden agregar productos faltantes desde Contar Inventario."
                    : "Desactivado: solo los administradores pueden agregar productos nuevos a la lista."}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Badge variant={permitirAgregarOperarios ? "default" : "secondary"}>
                {permitirAgregarOperarios ? "Todos" : "Solo Admins"}
              </Badge>
              <Switch
                checked={permitirAgregarOperarios}
                onCheckedChange={cambiarPermisoAgregar}
                disabled={actualizandoConfigAgregar}
                aria-label="Habilitar agregar productos para operarios"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Apartado para agregar un producto faltante sin borrar lista ni conteos */}
      <Card className="border-primary/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <PackagePlus className="h-5 w-5 text-primary" />
            Agregar producto faltante a la lista
          </CardTitle>
          <p className="text-xs md:text-sm text-muted-foreground">
            Si un producto no aparece en la lista actual, agrégalo aquí. No borra ni modifica ningún producto ni conteo registrado.
          </p>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleAgregarProductoIndividual}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
          >
            <Input
              type="text"
              maxLength={100}
              placeholder="Código (opcional)"
              value={nuevoProductoCodigo}
              onChange={(e) => setNuevoProductoCodigo(e.target.value)}
              disabled={agregandoProducto}
              className="sm:w-48"
            />
            <Input
              type="text"
              maxLength={300}
              placeholder="Escribe el nombre del producto nuevo..."
              value={nuevoProductoNombre}
              onChange={(e) => setNuevoProductoNombre(e.target.value)}
              disabled={agregandoProducto}
              className="flex-1"
            />
            <Button
              type="submit"
              disabled={!nuevoProductoNombre.trim() || agregandoProducto}
              className="shrink-0"
            >
              {agregandoProducto ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Agregando...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4 mr-2" />
                  Agregar a la lista
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Tarjetas resumen */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <Card>
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground">Productos cargados</p>
            <p className="text-2xl font-bold mt-1">{totales.total_productos}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground">Productos contados</p>
            <p className="text-2xl font-bold mt-1 text-emerald-600 dark:text-emerald-400">
              {totales.productos_contados}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground">Sin contar (en 0)</p>
            <p className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400">
              {totales.productos_sin_contar}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5 pb-4">
            <p className="text-xs text-muted-foreground">Total unidades contadas</p>
            <p className="text-2xl font-bold mt-1">{formatearNumero(totales.total_unidades)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Pestañas principales */}
      <Tabs defaultValue="consolidado" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 max-w-xl">
          <TabsTrigger value="consolidado" className="gap-2">
            <Package className="h-4 w-4" />
            <span className="hidden sm:inline">Total Consolidado</span>
            <span className="sm:hidden">Total</span>
          </TabsTrigger>
          <TabsTrigger value="usuarios" className="gap-2">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Por Usuario</span>
            <span className="sm:hidden">Usuarios</span>
          </TabsTrigger>
          <TabsTrigger value="movimientos" className="gap-2">
            <History className="h-4 w-4" />
            <span className="hidden sm:inline">Movimientos</span>
            <span className="sm:hidden">Historial</span>
          </TabsTrigger>
        </TabsList>

        {/* PESTAÑA 1: TOTAL CONSOLIDADO */}
        <TabsContent value="consolidado">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="text-base">
                  Inventario Consolidado ({productosFiltrados.length})
                </CardTitle>
                <div className="flex flex-col sm:flex-row gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Buscar por nombre o código..."
                      value={buscarProducto}
                      onChange={(e) => setBuscarProducto(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select
                    value={filtroEstado}
                    onValueChange={(v) => setFiltroEstado(v as "todos" | "contados" | "sin_contar")}
                  >
                    <SelectTrigger className="w-full sm:w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      <SelectItem value="contados">Contados (&gt; 0)</SelectItem>
                      <SelectItem value="sin_contar">Sin contar (0)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-36">Código</TableHead>
                      <TableHead>Producto</TableHead>
                      <TableHead className="text-right">Sumas (+)</TableHead>
                      <TableHead className="text-right">Restas (-)</TableHead>
                      <TableHead className="text-right">Total Final</TableHead>
                      <TableHead className="text-right">Registros</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {cargando ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          Cargando...
                        </TableCell>
                      </TableRow>
                    ) : productosFiltrados.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          {totales.total_productos === 0
                            ? 'Aún no hay productos cargados. Usa "Subir Excel" para cargar tu lista.'
                            : "No hay productos que coincidan con el filtro."}
                        </TableCell>
                      </TableRow>
                    ) : (
                      productosFiltrados.map((prod) => (
                        <TableRow key={prod.id_conteo_producto}>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {prod.codigo || <span className="italic opacity-60">Sin código</span>}
                          </TableCell>
                          <TableCell className="font-medium">{prod.nombre}</TableCell>
                          <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                            {formatearNumero(prod.total_sumado)}
                          </TableCell>
                          <TableCell className="text-right text-destructive">
                            {prod.total_restado > 0 ? `-${formatearNumero(prod.total_restado)}` : "0"}
                          </TableCell>
                          <TableCell className="text-right font-bold text-base">
                            {formatearNumero(prod.total_contado)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {prod.cantidad_movimientos}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PESTAÑA 2: POR USUARIO */}
        <TabsContent value="usuarios" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {porUsuario.length === 0 ? (
              <Card className="col-span-full">
                <CardContent className="py-8 text-center text-muted-foreground">
                  Todavía ningún usuario ha registrado conteos.
                </CardContent>
              </Card>
            ) : (
              porUsuario.map((u) => {
                const seleccionado = usuarioSeleccionado === String(u.id_usuarios);
                return (
                  <Card
                    key={u.id_usuarios}
                    onClick={() =>
                      setUsuarioSeleccionado(seleccionado ? "todos" : String(u.id_usuarios))
                    }
                    className={`cursor-pointer transition-all hover:border-primary ${
                      seleccionado ? "border-primary ring-1 ring-primary" : ""
                    }`}
                  >
                    <CardContent className="pt-4 pb-4 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-base">{u.usuario_nombre || "Sin nombre"}</p>
                          <p className="text-xs text-muted-foreground">Doc: {u.documento}</p>
                        </div>
                        <Badge variant="outline">{u.productos_distintos} prod.</Badge>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-2 border-t text-center">
                        <div>
                          <p className="text-[11px] text-muted-foreground">Sumó</p>
                          <p className="font-semibold text-sm text-emerald-600 dark:text-emerald-400">
                            +{formatearNumero(u.total_sumado)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">Restó</p>
                          <p className="font-semibold text-sm text-destructive">
                            -{formatearNumero(u.total_restado)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] text-muted-foreground">Neto</p>
                          <p className="font-bold text-sm">{formatearNumero(u.total_neto)}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="text-base">
                  Detalle de Productos Contados por Usuario
                </CardTitle>
                <Select value={usuarioSeleccionado} onValueChange={setUsuarioSeleccionado}>
                  <SelectTrigger className="w-full sm:w-64">
                    <SelectValue placeholder="Filtrar usuario" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos los usuarios</SelectItem>
                    {porUsuario.map((u) => (
                      <SelectItem key={u.id_usuarios} value={String(u.id_usuarios)}>
                        {u.usuario_nombre} ({formatearNumero(u.total_neto)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Usuario</TableHead>
                      <TableHead>Producto</TableHead>
                      <TableHead className="text-right">Sumas (+)</TableHead>
                      <TableHead className="text-right">Restas (-)</TableHead>
                      <TableHead className="text-right">Total Neto</TableHead>
                      <TableHead className="text-right">Registros</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detalleUsuarioFiltrado.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          Sin registros para mostrar.
                        </TableCell>
                      </TableRow>
                    ) : (
                      detalleUsuarioFiltrado.map((row) => (
                        <TableRow key={`${row.id_usuarios}-${row.id_conteo_producto}`}>
                          <TableCell className="font-medium">{row.usuario_nombre}</TableCell>
                          <TableCell>{row.producto_nombre}</TableCell>
                          <TableCell className="text-right text-emerald-600 dark:text-emerald-400">
                            {formatearNumero(row.total_sumado)}
                          </TableCell>
                          <TableCell className="text-right text-destructive">
                            {row.total_restado > 0 ? `-${formatearNumero(row.total_restado)}` : "0"}
                          </TableCell>
                          <TableCell className="text-right font-bold">
                            {formatearNumero(row.total_neto)}
                          </TableCell>
                          <TableCell className="text-right text-muted-foreground">
                            {row.cantidad_movimientos}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PESTAÑA 3: HISTORIAL DE MOVIMIENTOS */}
        <TabsContent value="movimientos">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <CardTitle className="text-base">
                  Historial de Movimientos ({movimientosFiltrados.length})
                </CardTitle>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Select value={filtroUsuarioMov} onValueChange={setFiltroUsuarioMov}>
                    <SelectTrigger className="w-full sm:w-52">
                      <SelectValue placeholder="Usuario" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos los usuarios</SelectItem>
                      {porUsuario.map((u) => (
                        <SelectItem key={u.id_usuarios} value={String(u.id_usuarios)}>
                          {u.usuario_nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select value={filtroTipoMov} onValueChange={setFiltroTipoMov}>
                    <SelectTrigger className="w-full sm:w-44">
                      <SelectValue placeholder="Tipo" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos los tipos</SelectItem>
                      <SelectItem value="CONTEO">Solo Conteos (+)</SelectItem>
                      <SelectItem value="CORRECCION">Solo Correcciones (-)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha y Hora</TableHead>
                      <TableHead>Usuario</TableHead>
                      <TableHead>Producto</TableHead>
                      <TableHead>Tipo</TableHead>
                      <TableHead className="text-right">Cantidad</TableHead>
                      <TableHead>Observación</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movimientosFiltrados.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No hay movimientos registrados.
                        </TableCell>
                      </TableRow>
                    ) : (
                      movimientosFiltrados.map((m) => (
                        <TableRow key={m.id_conteo_movimiento}>
                          <TableCell className="whitespace-nowrap text-xs">
                            {formatearFechaHora(m.fecha_hora)}
                          </TableCell>
                          <TableCell className="font-medium">{m.usuario_nombre}</TableCell>
                          <TableCell>{m.producto_nombre}</TableCell>
                          <TableCell>
                            <Badge variant={m.tipo === "CONTEO" ? "default" : "destructive"}>
                              {m.tipo === "CONTEO" ? "CONTEO" : "CORRECCIÓN"}
                            </Badge>
                          </TableCell>
                          <TableCell
                            className={`text-right font-semibold ${
                              m.cantidad >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-destructive"
                            }`}
                          >
                            {m.cantidad >= 0
                              ? `+${formatearNumero(m.cantidad)}`
                              : formatearNumero(m.cantidad)}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {m.observacion || "—"}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Zona de reinicio */}
      {esSuperAdmin && totales.total_productos > 0 && (
        <Card className="border-destructive/30">
          <CardContent className="py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="font-medium text-sm">Acciones de reinicio</p>
              <p className="text-xs text-muted-foreground">
                Úsalo solo si necesitas volver a cero los conteos o cargar una lista completamente nueva.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setConfirmReiniciarMode("conteos")}
                disabled={reiniciando}
              >
                Poner conteos en 0
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmReiniciarMode("todo")}
                disabled={reiniciando}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                Borrar lista y conteos
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Modal subir Excel */}
      <Dialog open={modalExcelOpen} onOpenChange={setModalExcelOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              Cargar lista de productos desde Excel
            </DialogTitle>
            <DialogDescription>
              Sube un archivo <strong>.xlsx</strong> o <strong>.csv</strong> con <strong>Código y Nombre</strong> (columnas A y B, como la plantilla de importación) o con solo los <strong>Nombres</strong> en una columna.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                descargarArchivo(
                  "/api/conteo-inventario/plantilla-excel",
                  "plantilla_conteo_productos.xlsx"
                )
              }
            >
              <Download className="h-4 w-4 mr-2" />
              Descargar plantilla de ejemplo (.xlsx)
            </Button>

            <div className="space-y-2">
              <Label htmlFor="input-excel-conteo">Archivo Excel o CSV</Label>
              <Input
                id="input-excel-conteo"
                type="file"
                accept=".xlsx,.csv"
                onChange={(e) => setArchivoExcel(e.target.files?.[0] || null)}
              />
            </div>

            {esSuperAdmin && (
              <div className="flex items-start space-x-2 pt-1">
                <Checkbox
                  id="reemplazar-lista"
                  checked={reemplazarLista}
                  onCheckedChange={(checked) => setReemplazarLista(Boolean(checked))}
                />
                <Label htmlFor="reemplazar-lista" className="text-sm leading-snug font-normal cursor-pointer">
                  Reemplazar lista anterior (borra los productos y conteos previos antes de cargar)
                </Label>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setModalExcelOpen(false)}
              disabled={importandoExcel}
            >
              Cancelar
            </Button>
            <Button onClick={subirExcel} disabled={!archivoExcel || importandoExcel}>
              {importandoExcel ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Cargando...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Cargar productos
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmación de reinicio */}
      <ConfirmDialog
        open={confirmReiniciarMode !== null}
        onOpenChange={(open) => !open && setConfirmReiniciarMode(null)}
        title={
          confirmReiniciarMode === "todo"
            ? "¿Borrar toda la lista y los conteos?"
            : "¿Poner todos los conteos en 0?"
        }
        description={
          confirmReiniciarMode === "todo"
            ? "Esta acción eliminará todos los productos cargados del Excel y todos los conteos registrados. No afecta el inventario principal del ERP."
            : "Esta acción eliminará todos los conteos y correcciones registrados, manteniendo la lista de productos cargados en 0."
        }
        confirmText={reiniciando ? "Reiniciando..." : "Sí, confirmar"}
        cancelText="Cancelar"
        onConfirm={ejecutarReinicio}
        variant="destructive"
      />
    </PageContainer>
  );
};

export default ResultadosConteo;
