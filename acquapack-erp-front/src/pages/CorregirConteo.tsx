import { useState, useEffect, useCallback } from "react";
import { Search, MinusCircle, X, Loader2, Lock } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/use-debounce";
import { API_BASE_URL } from "@/config/api";
import { getStoredUser, isSuperAdminUser } from "@/lib/auth";

interface ProductoConteo {
  id_conteo_producto: number;
  codigo?: string | null;
  nombre: string;
  total_contado: number;
}

const OPERARIO_ROLE_IDS = [8, 9, 10, 11];

const formatearNumero = (valor: number) =>
  Number(valor || 0).toLocaleString("es-CO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

const CorregirConteo = () => {
  const { toast } = useToast();
  const [busqueda, setBusqueda] = useState("");
  const busquedaDebounced = useDebounce(busqueda, 250);
  const [productos, setProductos] = useState<ProductoConteo[]>([]);
  const [cargandoProductos, setCargandoProductos] = useState(false);
  const [productoSeleccionado, setProductoSeleccionado] = useState<ProductoConteo | null>(null);
  const [cantidad, setCantidad] = useState("");
  const [observacion, setObservacion] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [verificandoPermiso, setVerificandoPermiso] = useState(true);
  const [permitido, setPermitido] = useState(true);

  useEffect(() => {
    const verificarPermiso = async () => {
      const usuario = getStoredUser();
      const esSuperAdmin = isSuperAdminUser(usuario);
      const roles = Array.isArray(usuario?.roles) ? usuario.roles.map((r) => Number(r.id_rol)) : [];
      const esOperario = !esSuperAdmin && roles.some((id) => OPERARIO_ROLE_IDS.includes(id));

      if (!esOperario) {
        setPermitido(true);
        setVerificandoPermiso(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE_URL}/api/conteo-inventario/config`);
        const data = await res.json();
        setPermitido(Boolean(res.ok && data.success && data.config?.permitir_correccion_operarios));
      } catch {
        setPermitido(false);
      } finally {
        setVerificandoPermiso(false);
      }
    };

    void verificarPermiso();
  }, []);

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
      console.error("Error cargando productos para corrección:", error);
    } finally {
      setCargandoProductos(false);
    }
  }, []);

  useEffect(() => {
    if (permitido && !verificandoPermiso) {
      void cargarProductos(busquedaDebounced);
    }
  }, [busquedaDebounced, permitido, verificandoPermiso, cargarProductos]);

  const cantidadNumerica = Number(cantidad.replace(",", "."));
  const cantidadPositiva = Number.isFinite(cantidadNumerica) && cantidadNumerica > 0;
  const excedeAcumulado =
    productoSeleccionado !== null &&
    cantidadPositiva &&
    cantidadNumerica > productoSeleccionado.total_contado;
  const puedeRestar = Boolean(productoSeleccionado && cantidadPositiva && !excedeAcumulado);

  const nuevoTotal =
    productoSeleccionado && cantidadPositiva
      ? Math.round((productoSeleccionado.total_contado - cantidadNumerica) * 100) / 100
      : 0;

  const abrirConfirmacion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!productoSeleccionado) {
      toast({
        title: "Seleccione un producto",
        description: "Busque y seleccione un producto antes de restar.",
        variant: "destructive",
      });
      return;
    }
    if (!cantidadPositiva) {
      toast({
        title: "Cantidad inválida",
        description: "Ingrese un número mayor a 0.",
        variant: "destructive",
      });
      return;
    }
    if (excedeAcumulado) {
      toast({
        title: "Cantidad superior al acumulado",
        description: `Solo puede restar hasta ${formatearNumero(productoSeleccionado.total_contado)}.`,
        variant: "destructive",
      });
      return;
    }
    setConfirmOpen(true);
  };

  const confirmarResta = async () => {
    if (!productoSeleccionado || !puedeRestar) return;
    setGuardando(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/conteo-inventario/corregir`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_conteo_producto: productoSeleccionado.id_conteo_producto,
          cantidad: cantidadNumerica,
          observacion: observacion.trim() || null,
        }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        toast({
          title: "No se pudo aplicar la corrección",
          description: data.message || data.error || "Intente nuevamente.",
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Corrección aplicada",
        description: `Se restaron ${formatearNumero(cantidadNumerica)} a "${productoSeleccionado.nombre}". Total actual: ${formatearNumero(data.producto?.total_contado ?? nuevoTotal)}.`,
      });

      setProductoSeleccionado(null);
      setCantidad("");
      setObservacion("");
      setBusqueda("");
      void cargarProductos("");
    } catch (error) {
      console.error("Error aplicando corrección:", error);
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

  if (verificandoPermiso) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto py-12 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </PageContainer>
    );
  }

  if (!permitido) {
    return (
      <PageContainer>
        <div className="max-w-xl mx-auto">
          <Card>
            <CardContent className="py-10 text-center space-y-3">
              <Lock className="h-10 w-10 mx-auto text-muted-foreground" />
              <p className="text-lg font-medium">Corrección deshabilitada para operarios</p>
              <p className="text-sm text-muted-foreground">
                En este momento solo los administradores pueden restar cantidades del conteo.
              </p>
            </CardContent>
          </Card>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="max-w-xl mx-auto">
        <Card className="shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-xl">
              <MinusCircle className="h-5 w-5 text-destructive" />
              Corregir Conteo (Restar)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            {!productoSeleccionado ? (
              <div className="space-y-3">
                <Label htmlFor="buscar-producto-corregir" className="text-base">
                  Buscar producto por nombre o código
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="buscar-producto-corregir"
                    type="text"
                    placeholder="Escribe el nombre o el código..."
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
                        ? "No se encontraron productos con ese nombre o código."
                        : "No hay productos cargados todavía."}
                    </div>
                  ) : (
                    productos.map((prod) => (
                      <button
                        key={prod.id_conteo_producto}
                        type="button"
                        onClick={() => {
                          setProductoSeleccionado(prod);
                          setCantidad("");
                          setObservacion("");
                        }}
                        className="w-full px-4 py-3.5 text-left hover:bg-accent transition-colors flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <span className="block font-medium text-foreground text-base leading-snug">
                            {prod.nombre}
                          </span>
                          {prod.codigo && (
                            <span className="block text-xs font-mono text-muted-foreground mt-0.5">
                              Cód: {prod.codigo}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0 bg-muted px-2.5 py-1 rounded-full">
                          Total: {formatearNumero(prod.total_contado)}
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
                      Producto a corregir
                    </p>
                    <p className="text-lg font-semibold text-foreground break-words">
                      {productoSeleccionado.nombre}
                    </p>
                    {productoSeleccionado.codigo && (
                      <p className="text-xs font-mono text-muted-foreground">
                        Código: {productoSeleccionado.codigo}
                      </p>
                    )}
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
                      setObservacion("");
                    }}
                  >
                    Cambiar
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="cantidad-restar" className="text-base">
                    Cantidad a restar
                  </Label>
                  <Input
                    id="cantidad-restar"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min="0.01"
                    placeholder="Ej: 10"
                    value={cantidad}
                    onChange={(e) => setCantidad(e.target.value)}
                    className="h-14 text-2xl font-semibold text-center"
                    autoFocus
                  />
                  {excedeAcumulado ? (
                    <p className="text-sm text-destructive">
                      No puede restar más de lo acumulado ({formatearNumero(productoSeleccionado.total_contado)}).
                    </p>
                  ) : cantidadPositiva ? (
                    <p className="text-sm text-muted-foreground text-center">
                      El total quedaría en:{" "}
                      <span className="font-semibold text-foreground">
                        {formatearNumero(nuevoTotal)}
                      </span>
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="observacion-restar" className="text-sm text-muted-foreground">
                    Motivo (opcional)
                  </Label>
                  <Input
                    id="observacion-restar"
                    type="text"
                    placeholder="Ej: Se digitó dos veces"
                    value={observacion}
                    onChange={(e) => setObservacion(e.target.value)}
                    maxLength={200}
                  />
                </div>

                <Button
                  type="submit"
                  variant="destructive"
                  size="lg"
                  className="w-full h-12 text-base"
                  disabled={!puedeRestar || guardando}
                >
                  {guardando ? (
                    <>
                      <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                      Aplicando...
                    </>
                  ) : (
                    <>
                      <MinusCircle className="h-5 w-5 mr-2" />
                      Restar cantidad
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
        title="Confirmar corrección (resta)"
        description={
          productoSeleccionado
            ? `¿Confirmas RESTAR ${formatearNumero(cantidadNumerica)} a "${productoSeleccionado.nombre}"? El total pasará de ${formatearNumero(productoSeleccionado.total_contado)} a ${formatearNumero(nuevoTotal)}.`
            : ""
        }
        confirmText={guardando ? "Aplicando..." : `Sí, restar ${formatearNumero(cantidadNumerica)}`}
        cancelText="Cancelar"
        onConfirm={confirmarResta}
        variant="destructive"
      />
    </PageContainer>
  );
};

export default CorregirConteo;
