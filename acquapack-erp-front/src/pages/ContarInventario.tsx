import { useState, useEffect, useCallback } from "react";
import { Search, CheckCircle2, PackageCheck, X, Loader2 } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/use-debounce";
import { API_BASE_URL } from "@/config/api";

interface ProductoConteo {
  id_conteo_producto: number;
  nombre: string;
  total_contado: number;
}

const formatearNumero = (valor: number) =>
  Number(valor || 0).toLocaleString("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

const ContarInventario = () => {
  const { toast } = useToast();
  const [busqueda, setBusqueda] = useState("");
  const busquedaDebounced = useDebounce(busqueda, 250);
  const [productos, setProductos] = useState<ProductoConteo[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [productoSeleccionado, setProductoSeleccionado] = useState<ProductoConteo | null>(null);
  const [cantidad, setCantidad] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargarProductos = useCallback(async (texto: string) => {
    setCargandoProductos(true);
    try {
      const params = new URLSearchParams({
        buscar: texto.trim(),
        limite: "30",
      });
      const response = await fetch(`${API_BASE_URL}/api/conteo-inventario/productos?${params.toString()}`);
      const data = await response.json();
      if (response.ok && data.success) {
        setProductos(data.productos || []);
      }
    } catch (error) {
      console.error("Error cargando productos de conteo:", error);
    } finally {
      setCargandoProductos(false);
    }
  }, []);

  useEffect(() => {
    cargarProductos(busquedaDebounced);
  }, [busquedaDebounced, cargarProductos]);

  const cantidadNumerica = Number(cantidad.replace(",", "."));
  const cantidadValida = Number.isFinite(cantidadNumerica) && cantidadNumerica > 0;

  const abrirConfirmacion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productoSeleccionado) {
      toast({
        title: "Seleccione un producto",
        description: "Busque y toque un producto antes de ingresar la cantidad.",
        variant: "destructive",
      });
      return;
    }
    if (!cantidadValida) {
      toast({
        title: "Cantidad inválida",
        description: "Ingrese un número mayor a 0.",
        variant: "destructive",
      });
      return;
    }
    setConfirmOpen(true);
  };

  const confirmarConteo = async () => {
    if (!productoSeleccionado || !cantidadValida) return;
    setGuardando(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/conteo-inventario/contar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_conteo_producto: productoSeleccionado.id_conteo_producto,
          cantidad: cantidadNumerica,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        toast({
          title: "No se pudo guardar",
          description: data.message || data.error || "Intente nuevamente.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Conteo guardado",
        description: `Se sumaron ${formatearNumero(cantidadNumerica)} a "${productoSeleccionado.nombre}".`,
      });

      setProductoSeleccionado(null);
      setCantidad("");
      setBusqueda("");
      cargarProductos("");
    } catch (error) {
      console.error("Error registrando conteo:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor.",
        variant: "destructive",
      });
    } finally {
      setGuardando(false);
      setConfirmOpen(false);
    }
  };

  const nuevoTotal = productoSeleccionado && cantidadValida
    ? Math.round((productoSeleccionado.total_contado + cantidadNumerica) * 100) / 100
    : 0;

  return (
    <PageContainer>
      <div className="max-w-xl mx-auto">
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-xl">
              <PackageCheck className="h-5 w-5 text-primary" />
              Contar Inventario
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {!productoSeleccionado ? (
              <div className="space-y-3">
                <Label htmlFor="buscar-producto-conteo" className="text-base">
                  Buscar producto
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="buscar-producto-conteo"
                    type="text"
                    placeholder="Escribe el nombre del producto..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    className="pl-10 h-12 text-base"
                    autoFocus
                  />
                  {busqueda && (
                    <button
                      type="button"
                      onClick={() => setBusqueda("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      aria-label="Limpiar búsqueda"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="border rounded-lg divide-y max-h-[55vh] overflow-y-auto">
                  {cargandoProductos ? (
                    <div className="p-6 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Buscando...
                    </div>
                  ) : productos.length === 0 ? (
                    <div className="p-6 text-center text-sm text-muted-foreground">
                      {busqueda.trim()
                        ? "No se encontraron productos con ese nombre."
                        : "Aún no hay productos cargados para el conteo."}
                    </div>
                  ) : (
                    productos.map((prod) => (
                      <button
                        key={prod.id_conteo_producto}
                        type="button"
                        onClick={() => {
                          setProductoSeleccionado(prod);
                          setCantidad("");
                        }}
                        className="w-full px-4 py-3.5 text-left hover:bg-accent transition-colors flex items-center justify-between gap-3"
                      >
                        <span className="font-medium text-foreground text-base leading-snug">
                          {prod.nombre}
                        </span>
                        <span className="text-xs text-muted-foreground shrink-0 bg-muted px-2.5 py-1 rounded-full">
                          Lleva: {formatearNumero(prod.total_contado)}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={abrirConfirmacion} className="space-y-5">
                <div className="p-4 rounded-lg border bg-muted/40 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">
                      Producto seleccionado
                    </p>
                    <p className="text-lg font-semibold text-foreground break-words">
                      {productoSeleccionado.nombre}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Acumulado actual:{" "}
                      <span className="font-semibold text-foreground">
                        {formatearNumero(productoSeleccionado.total_contado)}
                      </span>
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setProductoSeleccionado(null);
                      setCantidad("");
                    }}
                  >
                    Cambiar
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cantidad-conteo" className="text-base">
                    Cantidad contada
                  </Label>
                  <Input
                    id="cantidad-conteo"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    placeholder="Ingresa el número..."
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    className="h-14 text-2xl font-semibold text-center"
                    autoFocus
                  />
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="w-full h-12 text-base"
                  disabled={!cantidadValida || guardando}
                >
                  {guardando ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Guardando...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-5 w-5 mr-2" />
                      Guardar conteo
                    </>
                  )}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirmar conteo"
        description={
          productoSeleccionado
            ? `¿Confirmas sumar ${formatearNumero(cantidadNumerica)} a "${productoSeleccionado.nombre}"? El total pasará de ${formatearNumero(productoSeleccionado.total_contado)} a ${formatearNumero(nuevoTotal)}.`
            : ""
        }
        confirmText={guardando ? "Guardando..." : `Sí, sumar ${formatearNumero(cantidadNumerica)}`}
        cancelText="Cancelar"
        onConfirm={confirmarConteo}
        variant="default"
      />
    </PageContainer>
  );
};

export default ContarInventario;
