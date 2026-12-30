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
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Factory, Loader2, Filter, X, FileSpreadsheet } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import Pagination from "@/components/Pagination";
import { useToast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/config/api";

interface TipoMaquina {
  id_tipo_maquina: number;
  nombre: string;
  descripcion?: string;
}

interface Maquina {
  id_maquina: number;
  id_tipo_maquina: number;
  nombre: string;
}

interface Paro {
  id_paro: number;
  id_maquina: number;
  motivo: string | null;
  fecha_paro: string;
  hora_paro: string;
  hora_fin_paro: string | null;
  maquinas: {
    nombre: string;
    tipo_maquina: {
      nombre: string;
    } | null;
  };
}

const VerParos = () => {
  const { toast } = useToast();
  const [tiposMaquina, setTiposMaquina] = useState<TipoMaquina[]>([]);
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);
  const [paros, setParos] = useState<Paro[]>([]);
  
  // Filtros
  const [filtroTipoMaquina, setFiltroTipoMaquina] = useState("all");
  const [filtroMaquina, setFiltroMaquina] = useState("all");
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("");

  // Paginación
  const [paginaActual, setPaginaActual] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [limite] = useState(25);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void cargarTiposMaquina();
    void cargarParos();
  }, []);

  // Recargar paros al cambiar página
  useEffect(() => {
    void cargarParos();
  }, [paginaActual]);

  // Cargar máquinas al cambiar el tipo
  useEffect(() => {
    if (filtroTipoMaquina && filtroTipoMaquina !== "all") {
      void cargarMaquinas(Number.parseInt(filtroTipoMaquina, 10));
    } else {
      setMaquinas([]);
    }
    setFiltroMaquina("all");
  }, [filtroTipoMaquina]);

  const cargarTiposMaquina = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/configuracion-produccion/tipo-maquina`);
      const data = await response.json();
      if (data.success) {
        setTiposMaquina(data.tiposMaquina || []);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron cargar los tipos de máquina",
        variant: "destructive",
      });
    }
  };

  const cargarMaquinas = async (idTipo: number) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/produccion/maquinas?id_tipo_maquina=${idTipo}`);
      const data = await response.json();
      if (data.success) {
        setMaquinas(data.maquinas || []);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron cargar las máquinas",
        variant: "destructive",
      });
    }
  };

  const cargarParos = async () => {
    try {
      setLoading(true);
      const queryParams = new URLSearchParams({
        pagina: String(paginaActual),
        limite: String(limite),
      });

      if (filtroTipoMaquina !== "all") {
        queryParams.append("id_tipo_maquina", filtroTipoMaquina);
      }
      if (filtroMaquina !== "all") {
        queryParams.append("id_maquina", filtroMaquina);
      }
      if (filtroFechaDesde) {
        queryParams.append("fecha_desde", filtroFechaDesde);
      }
      if (filtroFechaHasta) {
        queryParams.append("fecha_hasta", filtroFechaHasta);
      }

      const response = await fetch(`${API_BASE_URL}/api/produccion/paros?${queryParams.toString()}`);
      const data = await response.json();

      if (data.success) {
        setParos(data.paros || []);
        setTotalPaginas(data.paginacion?.totalPaginas || 1);
      } else {
        throw new Error(data.message || "Error al obtener paros");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al obtener paros",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBuscar = () => {
    setPaginaActual(1);
    void cargarParos();
  };

  const handleLimpiarFiltros = () => {
    setFiltroTipoMaquina("all");
    setFiltroMaquina("all");
    setFiltroFechaDesde("");
    setFiltroFechaHasta("");
    setPaginaActual(1);
    // Cargar directamente para evitar esperar los efectos de estado
    setTimeout(() => {
      void cargarParos();
    }, 50);
  };

  const formatFecha = (fechaStr: string) => {
    try {
      // Ajustar fecha para evitar el offset de UTC
      const date = new Date(fechaStr);
      date.setMinutes(date.getMinutes() + date.getTimezoneOffset());
      return date.toLocaleDateString("es-CO", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      });
    } catch (e) {
      return fechaStr;
    }
  };

  const formatTime12h = (timeStr: string | null) => {
    if (!timeStr) return "-";
    
    // Caso 1: Cadena ISO completa (contiene una 'T')
    const isoMatch = timeStr.match(/T(\d{2}):(\d{2})/);
    if (isoMatch) {
      let hours = Number.parseInt(isoMatch[1], 10);
      const minutes = isoMatch[2];
      const period = hours >= 12 ? "PM" : "AM";
      hours = hours % 12;
      if (hours === 0) hours = 12;
      return `${String(hours).padStart(2, "0")}:${minutes} ${period}`;
    }

    // Caso 2: Cadena de hora estándar "HH:MM" o "HH:MM:SS"
    const standardMatch = timeStr.match(/^(\d{2}):(\d{2})/);
    if (standardMatch) {
      let hours = Number.parseInt(standardMatch[1], 10);
      const minutes = standardMatch[2];
      const period = hours >= 12 ? "PM" : "AM";
      hours = hours % 12;
      if (hours === 0) hours = 12;
      return `${String(hours).padStart(2, "0")}:${minutes} ${period}`;
    }

    return timeStr;
  };

  return (
    <PageContainer>
      <PageTitle title="Ver Paros de Máquina" />

      {/* Tarjeta de Filtros */}
      <Card className="mb-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Filter className="h-5 w-5 text-primary" />
            Filtros de Búsqueda
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
            {/* Tipo de Máquina */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Tipo de Máquina</Label>
              <Select value={filtroTipoMaquina} onValueChange={setFiltroTipoMaquina}>
                <SelectTrigger className="h-10">
                  <SelectValue placeholder="Todos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {tiposMaquina.map((tipo) => (
                    <SelectItem key={tipo.id_tipo_maquina} value={String(tipo.id_tipo_maquina)}>
                      {tipo.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Máquina */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Máquina</Label>
              <Select
                value={filtroMaquina}
                onValueChange={setFiltroMaquina}
                disabled={filtroTipoMaquina === "all"}
              >
                <SelectTrigger className="h-10">
                  <SelectValue placeholder={filtroTipoMaquina === "all" ? "Seleccione tipo..." : "Todos"} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {maquinas.map((maquina) => (
                    <SelectItem key={maquina.id_maquina} value={String(maquina.id_maquina)}>
                      {maquina.nombre}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Fecha Desde */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Fecha Desde</Label>
              <Input
                type="date"
                value={filtroFechaDesde}
                onChange={(e) => setFiltroFechaDesde(e.target.value)}
                className="h-10"
              />
            </div>

            {/* Fecha Hasta */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Fecha Hasta</Label>
              <Input
                type="date"
                value={filtroFechaHasta}
                onChange={(e) => setFiltroFechaHasta(e.target.value)}
                className="h-10"
              />
            </div>

            {/* Botones de acción */}
            <div className="col-span-full flex justify-end gap-3 mt-2">
              <Button
                variant="outline"
                onClick={handleLimpiarFiltros}
                className="h-10 px-4"
              >
                <X className="mr-2 h-4 w-4" />
                Limpiar
              </Button>
              <Button
                onClick={handleBuscar}
                className="h-10 px-5"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Filter className="mr-2 h-4 w-4" />
                )}
                Filtrar
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Tabla de Resultados */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex justify-center items-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
              <span className="ml-3 text-muted-foreground font-medium">Cargando paros de máquina...</span>
            </div>
          ) : paros.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              No se encontraron paros de máquina que coincidan con los filtros aplicados.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[80px]">ID</TableHead>
                    <TableHead>Tipo de Máquina</TableHead>
                    <TableHead>Máquina</TableHead>
                    <TableHead className="max-w-xs">Motivo</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Hora Inicio</TableHead>
                    <TableHead>Hora Fin</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paros.map((paro) => (
                    <TableRow key={paro.id_paro}>
                      <TableCell className="font-mono font-medium">#{paro.id_paro}</TableCell>
                      <TableCell>{paro.maquinas?.tipo_maquina?.nombre || "-"}</TableCell>
                      <TableCell className="font-semibold text-primary">{paro.maquinas?.nombre || "-"}</TableCell>
                      <TableCell className="max-w-xs truncate" title={paro.motivo || ""}>
                        {paro.motivo || "-"}
                      </TableCell>
                      <TableCell className="font-medium">{formatFecha(paro.fecha_paro)}</TableCell>
                      <TableCell className="text-green-600 font-semibold">{formatTime12h(paro.hora_paro)}</TableCell>
                      <TableCell className="text-red-600 font-semibold">{formatTime12h(paro.hora_fin_paro)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Paginación */}
      {!loading && paros.length > 0 && (
        <div className="mt-4">
          <Pagination
            paginaActual={paginaActual}
            totalPaginas={totalPaginas}
            onPageChange={setPaginaActual}
          />
        </div>
      )}
    </PageContainer>
  );
};

export default VerParos;
