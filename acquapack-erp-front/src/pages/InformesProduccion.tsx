import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TableRow, TableCell } from "@/components/ui/table";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Factory, Loader2, Filter, X, FileSpreadsheet, BarChart3 } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import TableCard from "@/components/TableCard";
import { useToast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/config/api";

interface TipoMaquina {
  id_tipo_maquina: number;
  nombre: string;
  descripcion?: string;
}

interface ItemInforme {
  id_producto: number | null;
  producto_nombre: string;
  producto_codigo: string;
  total_registros: number;
  total_kilos: number;
  total_metros: number;
}

interface TotalesInforme {
  totalKilos: number;
  totalMetros: number;
  totalRegistros: number;
}

const InformesProduccion = () => {
  const { toast } = useToast();
  const [tiposMaquina, setTiposMaquina] = useState<TipoMaquina[]>([]);
  const [tipoMaquinaSeleccionado, setTipoMaquinaSeleccionado] = useState<number | null>(null);

  // Filtros de fecha únicamente
  const [filtroFechaDesde, setFiltroFechaDesde] = useState("");
  const [filtroFechaHasta, setFiltroFechaHasta] = useState("");

  // Resultados
  const [informe, setInforme] = useState<ItemInforme[]>([]);
  const [totales, setTotales] = useState<TotalesInforme>({
    totalKilos: 0,
    totalMetros: 0,
    totalRegistros: 0,
  });

  const [loadingCatalogos, setLoadingCatalogos] = useState(true);
  const [loadingInforme, setLoadingInforme] = useState(false);

  // Cargar tipos de máquina al iniciar
  useEffect(() => {
    const cargarTiposMaquina = async () => {
      try {
        setLoadingCatalogos(true);
        const response = await fetch(`${API_BASE_URL}/api/configuracion-produccion/tipo-maquina`);
        const data = await response.json();
        if (data.success) {
          setTiposMaquina(data.tiposMaquina || []);
        }
      } catch (error) {
        console.error("Error al cargar tipos de máquina:", error);
        toast({
          title: "Error",
          description: "No se pudieron cargar los tipos de máquina",
          variant: "destructive",
        });
      } finally {
        setLoadingCatalogos(false);
      }
    };

    void cargarTiposMaquina();
  }, [toast]);

  // Saber si la máquina seleccionada es Extrusora
  const esExtrusora = () => {
    if (!tipoMaquinaSeleccionado) return false;
    const tipo = tiposMaquina.find((t) => t.id_tipo_maquina === tipoMaquinaSeleccionado);
    return tipo?.nombre.toLowerCase().includes("extrusora") || false;
  };

  // Función para obtener el informe agrupado por referencia
  const consultarInforme = async () => {
    if (!tipoMaquinaSeleccionado) {
      toast({
        title: "Error",
        description: "Por favor seleccione un tipo de máquina",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoadingInforme(true);
      const params = new URLSearchParams();
      params.append("id_tipo_maquina", tipoMaquinaSeleccionado.toString());

      if (filtroFechaDesde.trim()) {
        params.append("fecha_desde", filtroFechaDesde);
      }
      if (filtroFechaHasta.trim()) {
        params.append("fecha_hasta", filtroFechaHasta);
      }

      const response = await fetch(`${API_BASE_URL}/api/produccion/informes?${params.toString()}`);
      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      if (data.success) {
        setInforme(data.informe || []);
        setTotales({
          totalKilos: Number.parseFloat(data.totales?.totalKilos || 0),
          totalMetros: Number.parseFloat(data.totales?.totalMetros || 0),
          totalRegistros: Number.parseInt(data.totales?.totalRegistros || 0, 10),
        });
        toast({
          title: "Éxito",
          description: `Se consolidaron ${(data.informe || []).length} referencias`,
        });
      } else {
        throw new Error(data.message || "Error al obtener el informe");
      }
    } catch (error) {
      console.error("Error al obtener informe:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudo generar el informe",
        variant: "destructive",
      });
      setInforme([]);
      setTotales({ totalKilos: 0, totalMetros: 0, totalRegistros: 0 });
    } finally {
      setLoadingInforme(false);
    }
  };

  const limpiarFiltros = () => {
    setFiltroFechaDesde("");
    setFiltroFechaHasta("");
    setInforme([]);
    setTotales({ totalKilos: 0, totalMetros: 0, totalRegistros: 0 });
  };

  const headers = esExtrusora()
    ? ["Código", "Referencia / Producto", "Nº Registros", "Kilos Totales", "Metros Totales"]
    : ["Código", "Referencia / Producto", "Nº Registros", "Kilos Totales"];

  const exportarAExcel = () => {
    if (informe.length === 0) {
      toast({
        title: "Información",
        description: "No hay datos para exportar",
      });
      return;
    }

    const headerRow = esExtrusora()
      ? ["Código", "Referencia / Producto", "Nº Registros", "Kilos Totales", "Metros Totales"]
      : ["Código", "Referencia / Producto", "Nº Registros", "Kilos Totales"];

    const rows = informe.map((item) => {
      const row = [
        item.producto_codigo || "N/A",
        item.producto_nombre,
        String(item.total_registros),
        String(item.total_kilos).replace(".", ","),
      ];
      if (esExtrusora()) {
        row.push(String(item.total_metros).replace(".", ","));
      }
      return row;
    });

    // Fila final de totales
    const totalesRow = [
      "TOTALES",
      "",
      String(totales.totalRegistros),
      String(totales.totalKilos).replace(".", ","),
    ];
    if (esExtrusora()) {
      totalesRow.push(String(totales.totalMetros).replace(".", ","));
    }
    rows.push(totalesRow);

    const csvContent = [
      headerRow.join(";"),
      ...rows.map((r) =>
        r
          .map((val) => {
            if (typeof val === "string") {
              return `"${val.replace(/"/g, '""')}"`;
            }
            return val;
          })
          .join(";")
      ),
    ].join("\r\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute(
      "download",
      `informe_produccion_${new Date().toISOString().slice(0, 10)}.csv`
    );
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <PageContainer>
      <PageTitle title="Informes de Producción por Referencia" />

      {/* Selector de Tipo de Máquina */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Seleccione el Tipo de Máquina
          </CardTitle>
          <CardDescription>
            Elija el tipo de máquina para generar el informe consolidado por producto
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
                  setInforme([]);
                  setTotales({ totalKilos: 0, totalMetros: 0, totalRegistros: 0 });
                }}
                disabled={loadingCatalogos}
              >
                <Factory className="h-6 w-6" />
                {tipo.nombre}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Filtros de Fecha */}
      {tipoMaquinaSeleccionado !== null && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Filter className="h-5 w-5" />
              Filtro por Rango de Fechas
            </CardTitle>
            <CardDescription>
              Seleccione la fecha inicial y final para consultar los acumulados por referencia
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fecha-desde">Fecha Desde</Label>
                <Input
                  id="fecha-desde"
                  type="date"
                  value={filtroFechaDesde}
                  onChange={(e) => setFiltroFechaDesde(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fecha-hasta">Fecha Hasta</Label>
                <Input
                  id="fecha-hasta"
                  type="date"
                  value={filtroFechaHasta}
                  onChange={(e) => setFiltroFechaHasta(e.target.value)}
                />
              </div>
            </div>

            <div className="flex gap-2 mt-6">
              <Button
                onClick={consultarInforme}
                disabled={loadingInforme || !tipoMaquinaSeleccionado}
                className="flex-1"
              >
                {loadingInforme ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Generando Informe...
                  </>
                ) : (
                  <>
                    <BarChart3 className="h-4 w-4 mr-2" />
                    Generar Informe
                  </>
                )}
              </Button>

              {(filtroFechaDesde || filtroFechaHasta) && (
                <Button
                  variant="outline"
                  onClick={limpiarFiltros}
                  disabled={loadingInforme}
                >
                  <X className="h-4 w-4 mr-2" />
                  Limpiar Fechas
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tabla de Resultados */}
      {tipoMaquinaSeleccionado !== null && (
        <React.Fragment>
          {informe.length > 0 && (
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
            headers={headers}
            emptyMessage={
              loadingInforme
                ? "Generando informe..."
                : informe.length === 0
                ? "No se encontraron registros de producción para el rango seleccionado."
                : undefined
            }
            colSpan={headers.length}
          >
            {informe.map((item, index) => (
              <TableRow key={item.id_producto || index}>
                <TableCell className="font-mono font-medium">
                  {item.producto_codigo || "N/A"}
                </TableCell>
                <TableCell className="font-semibold">
                  {item.producto_nombre}
                </TableCell>
                <TableCell className="text-center font-medium">
                  {item.total_registros}
                </TableCell>
                <TableCell className="text-right font-semibold">
                  {item.total_kilos.toLocaleString("es-CO", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  kg
                </TableCell>
                {esExtrusora() && (
                  <TableCell className="text-right font-semibold">
                    {item.total_metros.toLocaleString("es-CO", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    m
                  </TableCell>
                )}
              </TableRow>
            ))}

            {/* Fila final de TOTALES */}
            {informe.length > 0 && (
              <TableRow className="bg-muted/70 font-bold border-t-2 border-border text-base">
                <TableCell colSpan={2} className="text-right border-r border-border font-bold">
                  TOTALES:
                </TableCell>
                <TableCell className="text-center border-r border-border font-bold">
                  {totales.totalRegistros}
                </TableCell>
                <TableCell className="text-right border-r border-border font-bold">
                  {totales.totalKilos.toLocaleString("es-CO", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{" "}
                  kg
                </TableCell>
                {esExtrusora() && (
                  <TableCell className="text-right font-bold">
                    {totales.totalMetros.toLocaleString("es-CO", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    m
                  </TableCell>
                )}
              </TableRow>
            )}
          </TableCard>
        </React.Fragment>
      )}

      {!tipoMaquinaSeleccionado && (
        <Card>
          <CardContent className="py-8">
            <p className="text-center text-muted-foreground">
              Seleccione un tipo de máquina arriba para comenzar a generar los informes por referencia.
            </p>
          </CardContent>
        </Card>
      )}
    </PageContainer>
  );
};

export default InformesProduccion;
