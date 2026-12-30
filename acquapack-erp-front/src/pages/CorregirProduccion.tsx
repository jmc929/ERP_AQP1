import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Factory, Loader2, Filter, X, Search, Pencil, FileSpreadsheet } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import TableCard from "@/components/TableCard";
import Pagination from "@/components/Pagination";
import { useToast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/config/api";

interface TipoMaquina {
  id_tipo_maquina: number;
  nombre: string;
  descripcion?: string;
}

interface Turno {
  id_turno: number;
  nombre: string;
  horario?: string;
}

interface Usuario {
  id_usuarios: number;
  nombre: string;
  apellido: string;
  documento: string;
}

interface Producto {
  id_producto: number;
  codigo?: string;
  nombre: string;
  id_grupos_producto?: number;
}

interface Maquina {
  id_maquina: number;
  id_tipo_maquina: number;
  nombre: string;
  tipo_maquina_nombre: string;
}

interface MedidaProduccion {
  id_medida: number;
  medida_nombre: string;
  cantidad: number;
}

interface MedidaProduccionDetalle {
  id_produccion_medida: number;
  id_medida: number;
  medida_nombre: string;
  cantidad: number;
}

interface Produccion {
  id_produccion: number;
  id_producto: number;
  id_maquina: number;
  id_usuario: number;
  id_turno: number;
  fecha_hora: string;
  fecha_turno?: string;
  producto_nombre: string;
  producto_codigo?: string;
  maquina_nombre: string;
  tipo_maquina_nombre: string;
  usuario_nombre: string;
  usuario_documento: string;
  turno_nombre: string;
  turno_horario?: string;
  medidas?: MedidaProduccion[];
}

interface ProduccionDetalle extends Omit<Produccion, "medidas"> {
  medidas?: MedidaProduccionDetalle[];
}

interface MedidaEdit {
  id_produccion_medida: number;
  cantidad: string;
}

const CorregirProduccion = () => {
  const { toast } = useToast();
  const [tiposMaquina, setTiposMaquina] = useState<TipoMaquina[]>([]);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [busquedaProducto, setBusquedaProducto] = useState("");
  const [paginacionProductos, setPaginacionProductos] = useState({
    paginaActual: 1,
    hayMas: false,
    cargando: false
  });
  const [busquedaProductoDebounced, setBusquedaProductoDebounced] = useState("");
  const [producciones, setProducciones] = useState<Produccion[]>([]);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [produccionSeleccionada, setProduccionSeleccionada] = useState<ProduccionDetalle | null>(null);
  const [medidasEdit, setMedidasEdit] = useState<MedidaEdit[]>([]);
  const [productoIdEdit, setProductoIdEdit] = useState<number | null>(null);
  const [loadingGuardar, setLoadingGuardar] = useState(false);
  const [loadingDetalle, setLoadingDetalle] = useState(false);

  // Estados de selección y filtros
  const [tipoMaquinaSeleccionado, setTipoMaquinaSeleccionado] = useState<number | null>(null);
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("");
  const [filtroTurno, setFiltroTurno] = useState("");
  const [filtroUsuario, setFiltroUsuario] = useState("");
  const [filtroProducto, setFiltroProducto] = useState("");
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [filtroMaquina, setFiltroMaquina] = useState("");
  const [filtroKilos, setFiltroKilos] = useState("");
  const [filtroMetros, setFiltroMetros] = useState("");

  // Estados de paginación
  const [pagina, setPagina] = useState(1);
  const [paginacion, setPaginacion] = useState({
    paginaActual: 1,
    totalPaginas: 1,
    totalRegistros: 0,
    limite: 50,
    hasNextPage: false,
    hasPrevPage: false
  });

  const [totalesGlobales, setTotalesGlobales] = useState({
    totalKilos: 0,
    totalMetros: 0
  });

  const [loading, setLoading] = useState(true);
  const [loadingProducciones, setLoadingProducciones] = useState(false);

  // Cargar catálogos iniciales
  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        setLoading(true);
        const tiposResponse = await fetch(`${API_BASE_URL}/api/configuracion-produccion/tipo-maquina`);
        const tiposData = await tiposResponse.json();
        if (tiposData.success) setTiposMaquina(tiposData.tiposMaquina || []);

        const turnosResponse = await fetch(`${API_BASE_URL}/api/produccion/turnos`);
        const turnosData = await turnosResponse.json();
        if (turnosData.success) setTurnos(turnosData.turnos || []);

        const usuariosResponse = await fetch(`${API_BASE_URL}/api/produccion/usuarios`);
        const usuariosData = await usuariosResponse.json();
        if (usuariosData.success) setUsuarios(usuariosData.usuarios || []);
      } catch (error) {
        console.error("Error al cargar catálogos:", error);
        toast({ title: "Error", description: "No se pudieron cargar los catálogos", variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    void cargarCatalogos();
  }, [toast]);

  const getGrupoProductoPorTipoMaquina = (nombreTipo: string): number | null => {
    const nombreLower = nombreTipo.toLowerCase();
    if (nombreLower.includes("peletizadora")) return 20;
    if (nombreLower.includes("aglutinadora")) return 21;
    if (nombreLower.includes("extrusora")) return 15;
    if (nombreLower.includes("lavadora")) return 24;
    return null;
  };

  // Debounce búsqueda de producto para filtro
  useEffect(() => {
    const t = setTimeout(() => setBusquedaProductoDebounced(busquedaProducto), 400);
    return () => clearTimeout(t);
  }, [busquedaProducto]);

  // Cargar máquinas del tipo seleccionado
  useEffect(() => {
    const cargarMaquinas = async () => {
      if (!tipoMaquinaSeleccionado) {
        setMaquinas([]);
        return;
      }
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/produccion/maquinas?id_tipo_maquina=${tipoMaquinaSeleccionado}`
        );
        const data = await response.json();
        if (data.success) {
          setMaquinas(data.maquinas || []);
        }
      } catch (error) {
        console.error("Error al cargar máquinas:", error);
      }
    };
    void cargarMaquinas();
  }, [tipoMaquinaSeleccionado]);

  // Cargar primera página de productos al cambiar tipo de máquina o búsqueda debounced
  useEffect(() => {
    const cargarPrimeraPagina = async () => {
      if (!tipoMaquinaSeleccionado) {
        setProductos([]);
        setPaginacionProductos({ paginaActual: 1, hayMas: false, cargando: false });
        return;
      }
      const tipoSeleccionado = tiposMaquina.find(t => t.id_tipo_maquina === tipoMaquinaSeleccionado);
      const idGrupoProducto = getGrupoProductoPorTipoMaquina(tipoSeleccionado?.nombre || "");
      if (!idGrupoProducto) {
        setProductos([]);
        setPaginacionProductos({ paginaActual: 1, hayMas: false, cargando: false });
        return;
      }
      try {
        setPaginacionProductos(prev => ({ ...prev, cargando: true }));
        const params = new URLSearchParams({
          id_grupo_producto: String(idGrupoProducto),
          page: "1",
          limit: "30"
        });
        if (busquedaProductoDebounced.trim()) params.set("busqueda", busquedaProductoDebounced.trim());
        const response = await fetch(`${API_BASE_URL}/api/produccion/productos?${params.toString()}`);
        const data = await response.json();
        if (data.success) {
          setProductos(data.productos || []);
          setPaginacionProductos({
            paginaActual: data.paginacion?.paginaActual ?? 1,
            hayMas: data.paginacion?.hayMas ?? false,
            cargando: false
          });
        } else {
          setPaginacionProductos(prev => ({ ...prev, cargando: false }));
        }
      } catch (error) {
        console.error("Error al cargar productos:", error);
        toast({ title: "Error", description: "No se pudieron cargar los productos", variant: "destructive" });
        setPaginacionProductos(prev => ({ ...prev, cargando: false }));
      }
    };
    void cargarPrimeraPagina();
  }, [tipoMaquinaSeleccionado, tiposMaquina, busquedaProductoDebounced, toast]);

  const cargarMasProductos = async () => {
    if (!tipoMaquinaSeleccionado || paginacionProductos.cargando || !paginacionProductos.hayMas) return;
    const tipoSeleccionado = tiposMaquina.find(t => t.id_tipo_maquina === tipoMaquinaSeleccionado);
    const idGrupoProducto = getGrupoProductoPorTipoMaquina(tipoSeleccionado?.nombre || "");
    if (!idGrupoProducto) return;
    const siguientePagina = paginacionProductos.paginaActual + 1;
    try {
      setPaginacionProductos(prev => ({ ...prev, cargando: true }));
      const params = new URLSearchParams({
        id_grupo_producto: String(idGrupoProducto),
        page: String(siguientePagina),
        limit: "30"
      });
      if (busquedaProductoDebounced.trim()) params.set("busqueda", busquedaProductoDebounced.trim());
      const response = await fetch(`${API_BASE_URL}/api/produccion/productos?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setProductos(prev => [...prev, ...(data.productos || [])]);
        setPaginacionProductos({
          paginaActual: data.paginacion?.paginaActual ?? siguientePagina,
          hayMas: data.paginacion?.hayMas ?? false,
          cargando: false
        });
      } else {
        setPaginacionProductos(prev => ({ ...prev, cargando: false }));
      }
    } catch (error) {
      console.error("Error al cargar más productos:", error);
      setPaginacionProductos(prev => ({ ...prev, cargando: false }));
    }
  };

  const aplicarFiltros = async (paginaActual: number = 1) => {
    if (!tipoMaquinaSeleccionado) {
      toast({ title: "Error", description: "Por favor seleccione un tipo de máquina", variant: "destructive" });
      return;
    }
    try {
      setLoadingProducciones(true);
      setPagina(paginaActual);
      const params = new URLSearchParams();
      params.append("id_tipo_maquina", tipoMaquinaSeleccionado.toString());
      params.append("pagina", paginaActual.toString());
      params.append("limite", "50");
      if (filtroFechaDesde?.trim()) params.append("fecha_desde", filtroFechaDesde);
      if (filtroFechaHasta?.trim()) params.append("fecha_hasta", filtroFechaHasta);
      if (filtroTurno && filtroTurno !== "none") params.append("id_turno", filtroTurno);
      if (filtroUsuario && filtroUsuario !== "none") params.append("id_usuario", filtroUsuario);
      if (filtroProducto && filtroProducto !== "none") params.append("id_producto", filtroProducto);
      if (filtroMaquina && filtroMaquina !== "none") params.append("id_maquina", filtroMaquina);
      if (filtroKilos && filtroKilos.trim() !== "") params.append("kilos", filtroKilos);
      if (filtroMetros && filtroMetros.trim() !== "" && esExtrusora()) params.append("metros", filtroMetros);

      const response = await fetch(`${API_BASE_URL}/api/produccion/filtradas?${params.toString()}`);
      if (!response.ok) throw new Error(`Error ${response.status}`);
      const data = await response.json();
      if (data.success) {
        setProducciones(data.producciones || []);
        if (data.paginacion) setPaginacion(data.paginacion);
        if (data.totales) {
          setTotalesGlobales({
            totalKilos: Number.parseFloat(data.totales.totalKilos?.toString() || "0"),
            totalMetros: Number.parseFloat(data.totales.totalMetros?.toString() || "0")
          });
        }
        toast({ title: "Éxito", description: `Se encontraron ${data.paginacion?.totalRegistros || 0} registros` });
      } else throw new Error(data.message || "Error al obtener producciones");
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudieron obtener las producciones", variant: "destructive" });
      setProducciones([]);
      setTotalesGlobales({ totalKilos: 0, totalMetros: 0 });
      setPaginacion({ paginaActual: 1, totalPaginas: 1, totalRegistros: 0, limite: 50, hasNextPage: false, hasPrevPage: false });
    } finally {
      setLoadingProducciones(false);
    }
  };

  const handlePageChange = (nuevaPagina: number) => aplicarFiltros(nuevaPagina);

  const limpiarFiltros = () => {
    setFiltroFechaDesde("");
    setFiltroFechaHasta("");
    setFiltroTurno("");
    setFiltroUsuario("");
    setFiltroProducto("");
    setFiltroMaquina("");
    setFiltroKilos("");
    setFiltroMetros("");
    setBusquedaProducto("");
    setBusquedaProductoDebounced("");
    setProducciones([]);
    setTotalesGlobales({ totalKilos: 0, totalMetros: 0 });
  };

  const tieneFiltrosActivos = filtroFechaDesde || filtroFechaHasta || filtroTurno || filtroUsuario || filtroProducto || filtroMaquina || filtroKilos || filtroMetros;

  const formatearFecha = (fecha: string) => {
    try {
      return new Date(fecha).toLocaleString("es-CO", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
    } catch {
      return fecha;
    }
  };

  const esExtrusora = () => {
    if (!tipoMaquinaSeleccionado) return false;
    const tipo = tiposMaquina.find(t => t.id_tipo_maquina === tipoMaquinaSeleccionado);
    return tipo?.nombre.toLowerCase().includes("extrusora") || false;
  };

  const obtenerValorMedida = (produccion: Produccion, idMedida: number): number => {
    if (!produccion.medidas?.length) return 0;
    const medida = produccion.medidas.find(m => m.id_medida === idMedida);
    return medida ? Number.parseFloat(medida.cantidad.toString()) : 0;
  };

  const totales = totalesGlobales;

  const formatearFechaTurno = (fecha?: string) => {
    if (!fecha) return "";
    const soloFecha = String(fecha).slice(0, 10);
    const partes = soloFecha.split("-");
    if (partes.length === 3) {
      return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return soloFecha;
  };

  const obtenerHeaders = () => {
    const base = ["ID", "Fecha y Hora", "Producto", "Máquina", "Usuario", "Turno"];
    if (esExtrusora()) return [...base, "Kilos", "Metros", "Acciones"];
    return [...base, "Kilos", "Acciones"];
  };

  const exportarAExcel = () => {
    if (producciones.length === 0) {
      toast({
        title: "Información",
        description: "No hay datos para exportar",
      });
      return;
    }

    // Headers
    const headers = [
      "ID",
      "Fecha y Hora",
      "Producto",
      "Código Producto",
      "Máquina",
      "Tipo Máquina",
      "Usuario",
      "Documento Usuario",
      "Turno",
      "Fecha Turno",
      "Kilos"
    ];
    if (esExtrusora()) {
      headers.push("Metros");
    }

    // Rows
    const rows = producciones.map(p => {
      const row = [
        p.id_produccion,
        formatearFecha(p.fecha_hora),
        p.producto_nombre,
        p.producto_codigo || "",
        p.maquina_nombre,
        p.tipo_maquina_nombre,
        p.usuario_nombre,
        p.usuario_documento,
        p.turno_nombre,
        formatearFechaTurno(p.fecha_turno),
        String(obtenerValorMedida(p, 5)).replace(".", ",") // Kilos
      ];
      if (esExtrusora()) {
        row.push(String(obtenerValorMedida(p, 2)).replace(".", ",")); // Metros
      }
      return row;
    });

    // Totales row
    const totalesRow = [
      "TOTALES",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      "",
      String(totales.totalKilos).replace(".", ",")
    ];
    if (esExtrusora()) {
      totalesRow.push(String(totales.totalMetros).replace(".", ","));
    }
    rows.push(totalesRow);

    // CSV format separated by semicolon
    const csvContent = [
      headers.join(";"),
      ...rows.map(r => r.map(val => {
        if (typeof val === "string") {
          return `"${val.replace(/"/g, '""')}"`;
        }
        return val;
      }).join(";"))
    ].join("\r\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `produccion_corregir_${new Date().toISOString().slice(0,10)}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const abrirCorregir = async (produccion: Produccion) => {
    try {
      setLoadingDetalle(true);
      const response = await fetch(`${API_BASE_URL}/api/produccion/${produccion.id_produccion}`);
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Error al cargar detalle");
      const prod: ProduccionDetalle = data.produccion;
      setProduccionSeleccionada(prod);
      setProductoIdEdit(prod.id_producto ?? null);
      setMedidasEdit((prod.medidas || []).map((m: MedidaProduccionDetalle) => ({
        id_produccion_medida: m.id_produccion_medida,
        cantidad: String(m.cantidad ?? "")
      })));
      setDialogOpen(true);
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "No se pudo cargar la producción", variant: "destructive" });
    } finally {
      setLoadingDetalle(false);
    }
  };

  const actualizarMedida = (idProduccionMedida: number, cantidad: string) => {
    setMedidasEdit(prev => prev.map(m => m.id_produccion_medida === idProduccionMedida ? { ...m, cantidad } : m));
  };

  const guardarCorreccion = async () => {
    if (!produccionSeleccionada) return;
    try {
      setLoadingGuardar(true);
      const response = await fetch(`${API_BASE_URL}/api/produccion/${produccionSeleccionada.id_produccion}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_producto: productoIdEdit ?? produccionSeleccionada.id_producto,
          medidas: medidasEdit.map(m => ({ id_produccion_medida: m.id_produccion_medida, cantidad: Number.parseFloat(m.cantidad) || 0 }))
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Error al guardar");
      toast({ title: "Éxito", description: "Producción actualizada correctamente" });
      setDialogOpen(false);
      setProduccionSeleccionada(null);
      void aplicarFiltros(pagina);
    } catch (error) {
      toast({ title: "Error", description: error instanceof Error ? error.message : "Error al guardar", variant: "destructive" });
    } finally {
      setLoadingGuardar(false);
    }
  };

  const getMedidaNombre = (idPm: number) => {
    return produccionSeleccionada?.medidas?.find(m => m.id_produccion_medida === idPm)?.medida_nombre ?? "";
  };

  // Lista de productos para el dialog: incluir el producto actual si no está en la lista cargada
  const productosParaDialog = (() => {
    if (!produccionSeleccionada || productoIdEdit == null) return productos;
    const yaEsta = productos.some(p => p.id_producto === productoIdEdit);
    if (yaEsta) return productos;
    return [
      {
        id_producto: produccionSeleccionada.id_producto,
        nombre: produccionSeleccionada.producto_nombre,
        codigo: produccionSeleccionada.producto_codigo
      } as Producto,
      ...productos
    ];
  })();

  return (
    <PageContainer>
      <PageTitle title="Corregir Producción" />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Seleccione el Tipo de Máquina</CardTitle>
          <CardDescription>
            Seleccione el tipo de máquina, aplique filtros y use "Corregir" para modificar kilogramos, metros u otras medidas.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {tiposMaquina.map((tipo) => (
              <Button
                key={tipo.id_tipo_maquina}
                variant={tipoMaquinaSeleccionado === tipo.id_tipo_maquina ? "default" : "outline"}
                size="lg"
                className="h-24 text-base font-semibold flex flex-col items-center justify-center gap-2"
                onClick={() => {
                  setTipoMaquinaSeleccionado(tipo.id_tipo_maquina);
                  setProducciones([]);
                  setTotalesGlobales({ totalKilos: 0, totalMetros: 0 });
                  setPagina(1);
                  setPaginacion({ paginaActual: 1, totalPaginas: 1, totalRegistros: 0, limite: 50, hasNextPage: false, hasPrevPage: false });
                }}
                disabled={loading}
              >
                <Factory className="h-6 w-6" />
                {tipo.nombre}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {tipoMaquinaSeleccionado !== null && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filtros de Búsqueda
            </CardTitle>
            <CardDescription>Aplique filtros para buscar registros y corregir datos.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fecha-desde">Fecha Desde</Label>
                <Input id="fecha-desde" type="date" value={filtroFechaDesde} onChange={(e) => setFiltroFechaDesde(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fecha-hasta">Fecha Hasta</Label>
                <Input id="fecha-hasta" type="date" value={filtroFechaHasta} onChange={(e) => setFiltroFechaHasta(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="turno">Turno</Label>
                <Select value={filtroTurno || "none"} onValueChange={(v) => setFiltroTurno(v === "none" ? "" : v)}>
                  <SelectTrigger id="turno"><SelectValue placeholder="Todos los turnos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Todos los turnos</SelectItem>
                    {turnos.map((t) => <SelectItem key={t.id_turno} value={t.id_turno.toString()}>{t.nombre}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="usuario">Usuario</Label>
                <Select value={filtroUsuario || "none"} onValueChange={(v) => setFiltroUsuario(v === "none" ? "" : v)}>
                  <SelectTrigger id="usuario"><SelectValue placeholder="Todos" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Todos los usuarios</SelectItem>
                    {usuarios.map((u) => <SelectItem key={u.id_usuarios} value={u.id_usuarios.toString()}>{u.nombre} {u.apellido}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="producto">Producto</Label>
                <Select value={filtroProducto || "none"} onValueChange={(v) => { setFiltroProducto(v === "none" ? "" : v); setBusquedaProducto(""); }}>
                  <SelectTrigger id="producto"><SelectValue placeholder="Todos los productos" /></SelectTrigger>
                  <SelectContent className="max-h-[280px] [&>[data-radix-select-viewport]]:!h-auto">
                    <div className="p-2 border-b sticky top-0 bg-popover z-10">
                      <div className="relative">
                        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Buscar..." value={busquedaProducto} onChange={(e) => setBusquedaProducto(e.target.value)} className="pl-8 h-9" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} />
                      </div>
                    </div>
                    <SelectItem value="none">Todos los productos</SelectItem>
                    <div
                      className="max-h-[180px] overflow-y-auto overflow-x-hidden"
                      onScroll={(e) => {
                        const target = e.target as HTMLElement;
                        if (target.scrollTop + target.clientHeight >= target.scrollHeight * 0.85 && paginacionProductos.hayMas && !paginacionProductos.cargando) {
                          void cargarMasProductos();
                        }
                      }}
                    >
                      {productos.map((p) => (
                        <SelectItem key={p.id_producto} value={p.id_producto.toString()}>
                          <div className="flex flex-col">
                            <span>{p.nombre}</span>
                            {p.codigo && (
                              <span className="text-xs text-muted-foreground">Código: {p.codigo}</span>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                      {paginacionProductos.cargando && (
                        <div className="py-2 text-center text-sm text-muted-foreground">Cargando más...</div>
                      )}
                      {!paginacionProductos.hayMas && productos.length > 0 && (
                        <div className="py-1 text-center text-xs text-muted-foreground">Fin de la lista</div>
                      )}
                    </div>
                  </SelectContent>
                </Select>
              </div>

              {/* Máquina */}
              <div className="space-y-2">
                <Label htmlFor="maquina">Máquina</Label>
                <Select value={filtroMaquina || "none"} onValueChange={(value) => setFiltroMaquina(value === "none" ? "" : value)}>
                  <SelectTrigger id="maquina">
                    <SelectValue placeholder="Todas las máquinas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Todas las máquinas</SelectItem>
                    {maquinas.map((maquina) => (
                      <SelectItem key={maquina.id_maquina} value={maquina.id_maquina.toString()}>
                        {maquina.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Kilos */}
              <div className="space-y-2">
                <Label htmlFor="kilos">Kilos</Label>
                <Input
                  id="kilos"
                  type="number"
                  step="any"
                  placeholder="Ej: 250"
                  value={filtroKilos}
                  onChange={(e) => setFiltroKilos(e.target.value)}
                />
              </div>

              {/* Metros (solo si es extrusora) */}
              {esExtrusora() && (
                <div className="space-y-2">
                  <Label htmlFor="metros">Metros</Label>
                  <Input
                    id="metros"
                    type="number"
                    step="any"
                    placeholder="Ej: 100"
                    value={filtroMetros}
                    onChange={(e) => setFiltroMetros(e.target.value)}
                  />
                </div>
              )}
            </div>
            <div className="flex gap-2 mt-4">
              <Button onClick={() => aplicarFiltros(1)} disabled={loadingProducciones || !tipoMaquinaSeleccionado} className="flex-1">
                {loadingProducciones ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Buscando...</> : <><Filter className="h-4 w-4 mr-2" /> Aplicar Filtros</>}
              </Button>
              {tieneFiltrosActivos && <Button variant="outline" onClick={limpiarFiltros} disabled={loadingProducciones}><X className="h-4 w-4 mr-2" /> Limpiar</Button>}
            </div>
          </CardContent>
        </Card>
      )}

      {tipoMaquinaSeleccionado !== null && (
        <React.Fragment>
          {producciones.length > 0 && (
            <div className="flex justify-end mb-4">
              <Button
                variant="outline"
                onClick={exportarAExcel}
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200 hover:border-emerald-300 flex items-center gap-2"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Exportar a Excel
              </Button>
            </div>
          )}
          <TableCard
            headers={obtenerHeaders()}
            emptyMessage={loadingProducciones ? "Buscando..." : producciones.length === 0 ? "No hay registros. Aplique filtros." : undefined}
            colSpan={obtenerHeaders().length}
          >
            {producciones.map((produccion) => (
              <TableRow key={produccion.id_produccion}>
                <TableCell className="font-medium">{produccion.id_produccion}</TableCell>
                <TableCell>{formatearFecha(produccion.fecha_hora)}</TableCell>
                <TableCell><div className="font-medium">{produccion.producto_nombre}</div>{produccion.producto_codigo && <div className="text-sm text-muted-foreground">Cód: {produccion.producto_codigo}</div>}</TableCell>
                <TableCell><div className="font-medium">{produccion.maquina_nombre}</div><div className="text-sm text-muted-foreground">{produccion.tipo_maquina_nombre}</div></TableCell>
                <TableCell><div className="font-medium">{produccion.usuario_nombre}</div><div className="text-sm text-muted-foreground">Doc: {produccion.usuario_documento}</div></TableCell>
                <TableCell>
                  <div className="font-medium">{produccion.turno_nombre}</div>
                  {produccion.fecha_turno && (
                    <div className="text-sm text-muted-foreground">
                      Jornada: {formatearFechaTurno(produccion.fecha_turno)}
                    </div>
                  )}
                  {produccion.turno_horario && (
                    <div className="text-xs text-muted-foreground">{produccion.turno_horario}</div>
                  )}
                </TableCell>
                <TableCell className="text-right">{obtenerValorMedida(produccion, 5).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                {esExtrusora() && <TableCell className="text-right">{obtenerValorMedida(produccion, 2).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>}
                <TableCell>
                  <Button variant="outline" size="sm" onClick={() => abrirCorregir(produccion)} disabled={loadingDetalle}>
                    <Pencil className="h-4 w-4 mr-1" /> Corregir
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {producciones.length > 0 && (
              <TableRow className="bg-muted/50 font-bold border-t-2 border-border">
                <TableCell colSpan={6} className="text-right border-r border-border"><span className="text-base">TOTALES:</span></TableCell>
                <TableCell className="text-right border-r border-border font-semibold">{totales.totalKilos.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>
                {esExtrusora() && <TableCell className="text-right border-r border-border font-semibold">{totales.totalMetros.toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</TableCell>}
                <TableCell></TableCell>
              </TableRow>
            )}
          </TableCard>
          {producciones.length > 0 && (
            <div className="mt-4">
              <Pagination paginaActual={paginacion.paginaActual} totalPaginas={paginacion.totalPaginas} onPageChange={handlePageChange} />
              <div className="text-center text-sm text-muted-foreground mt-2">Mostrando {producciones.length} de {paginacion.totalRegistros} registros</div>
            </div>
          )}
        </React.Fragment>
      )}

      {!tipoMaquinaSeleccionado && (
        <Card><CardContent className="py-8"><p className="text-center text-muted-foreground">Seleccione un tipo de máquina para corregir producción</p></CardContent></Card>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Corregir producción #{produccionSeleccionada?.id_produccion}</DialogTitle>
          </DialogHeader>
          {produccionSeleccionada && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground space-y-1">
                <p><span className="font-medium">Fecha:</span> {formatearFecha(produccionSeleccionada.fecha_hora)}</p>
                <p><span className="font-medium">Máquina:</span> {produccionSeleccionada.maquina_nombre}</p>
                <p><span className="font-medium">Usuario:</span> {produccionSeleccionada.usuario_nombre}</p>
                <p>
                  <span className="font-medium">Turno:</span> {produccionSeleccionada.turno_nombre}
                  {produccionSeleccionada.fecha_turno && ` (Jornada ${formatearFechaTurno(produccionSeleccionada.fecha_turno)})`}
                </p>
              </div>
              <div className="space-y-2">
                <Label>Producto</Label>
                <Select
                  value={productoIdEdit != null ? String(productoIdEdit) : ""}
                  onValueChange={(v) => setProductoIdEdit(v ? Number.parseInt(v, 10) : null)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccione producto" />
                  </SelectTrigger>
                  <SelectContent className="max-h-[280px] [&>[data-radix-select-viewport]]:!h-auto">
                    <div
                      className="max-h-[200px] overflow-y-auto overflow-x-hidden"
                      onScroll={(e) => {
                        const target = e.target as HTMLElement;
                        if (target.scrollTop + target.clientHeight >= target.scrollHeight * 0.85 && paginacionProductos.hayMas && !paginacionProductos.cargando) {
                          void cargarMasProductos();
                        }
                      }}
                    >
                      {productosParaDialog.map((p) => (
                        <SelectItem key={p.id_producto} value={String(p.id_producto)}>
                          {p.nombre} {p.codigo ? `(${p.codigo})` : ""}
                        </SelectItem>
                      ))}
                      {paginacionProductos.cargando && (
                        <div className="py-2 text-center text-sm text-muted-foreground">Cargando más...</div>
                      )}
                      {!paginacionProductos.hayMas && productosParaDialog.length > 0 && (
                        <div className="py-1 text-center text-xs text-muted-foreground">Fin de la lista</div>
                      )}
                    </div>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-3">
                <p className="font-medium">Modificar medidas (Kilos, Metros, etc.)</p>
                {medidasEdit.map((m) => (
                  <div key={m.id_produccion_medida} className="flex items-center gap-2">
                    <Label className="min-w-[80px]">{getMedidaNombre(m.id_produccion_medida)}</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={m.cantidad}
                      onChange={(e) => actualizarMedida(m.id_produccion_medida, e.target.value)}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={loadingGuardar}>Cancelar</Button>
            <Button onClick={guardarCorreccion} disabled={loadingGuardar}>
              {loadingGuardar ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Guardando...</> : "Guardar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
};

export default CorregirProduccion;
