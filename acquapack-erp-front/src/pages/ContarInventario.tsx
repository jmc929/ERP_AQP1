import { useState, useEffect, useCallback } from "react";
import { Search, CheckCircle2, PackageCheck, PackagePlus, Plus, X, Loader2 } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import ConfirmDialog from "@/components/ConfirmDialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useDebounce } from "@/hooks/use-debounce";
import { API_BASE_URL } from "@/config/api";
import { getStoredUser, isSuperAdminUser } from "@/lib/auth";

const OPERARIO_ROLE_IDS = [8, 9, 10, 11];

interface ProductoConteo {
  id_conteo_producto: number;
  codigo?: string | null;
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

  // Permiso dinámico para agregar productos nuevos a la lista
  const [puedeAgregarProducto, setPuedeAgregarProducto] = useState(false);
  const [modalAgregarOpen, setModalAgregarOpen] = useState(false);
  const [nuevoProductoCodigo, setNuevoProductoCodigo] = useState("");
  const [nuevoProductoNombre, setNuevoProductoNombre] = useState("");
  const [agregandoProducto, setAgregandoProducto] = useState(false);

  useEffect(() => {
    const usuario = getStoredUser();
    const esSuperAdmin = isSuperAdminUser(usuario);
    const roles = Array.isArray(usuario?.roles) ? usuario.roles.map((r) => Number(r.id_rol)) : [];
    const esOperario = !esSuperAdmin && roles.some((id) => OPERARIO_ROLE_IDS.includes(id));

    if (!esOperario) {
      setPuedeAgregarProducto(true);
      return;
    }

    let mounted = true;
    const verificarConfig = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/conteo-inventario/config`);
        const data = await res.json();
        if (mounted && res.ok && data.success) {
          setPuedeAgregarProducto(Boolean(data.config?.permitir_agregar_operarios));
        }
      } catch {
        if (mounted) setPuedeAgregarProducto(false);
      }
    };

    void verificarConfig();

    const handleConfigUpdated = (event: Event) => {
      const custom = event as CustomEvent<{ permitir_agregar_operarios?: boolean }>;
      if (typeof custom.detail?.permitir_agregar_operarios === "boolean") {
        setPuedeAgregarProducto(custom.detail.permitir_agregar_operarios);
      }
    };

    window.addEventListener("conteo-config-updated", handleConfigUpdated);
    return () => {
      mounted = false;
      window.removeEventListener("conteo-config-updated", handleConfigUpdated);
    };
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
      console.error("Error cargando productos de conteo:", error);
    } finally {
      setCargandoProductos(false);
    }
  }, []);

  useEffect(() => {
    void cargarProductos(busquedaDebounced);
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
      void cargarProductos("");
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

  const abrirModalAgregar = () => {
    setNuevoProductoCodigo("");
    setNuevoProductoNombre(busqueda.trim());
    setModalAgregarOpen(true);
  };

  const guardarNuevoProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    const nombreLimpio = nuevoProductoNombre.trim();
    const codigoLimpio = nuevoProductoCodigo.trim();
    if (!nombreLimpio) {
      toast({
        title: "Nombre requerido",
        description: "Escribe el nombre del producto a agregar.",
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
          description: data.message || data.error || "Intente nuevamente.",
          variant: "destructive",
        });
        return;
      }

      const prod = data.producto as ProductoConteo;
      toast({
        title: "Producto agregado",
        description: `"${prod.nombre}" se agregó a la lista sin modificar los conteos actuales.`,
      });
      setModalAgregarOpen(false);
      setNuevoProductoCodigo("");
      setNuevoProductoNombre("");
      setProductoSeleccionado({
        id_conteo_producto: prod.id_conteo_producto,
        codigo: prod.codigo || null,
        nombre: prod.nombre,
        total_contado: Number(prod.total_contado) || 0,
      });
      setCantidad("");
      void cargarProductos(busquedaDebounced);
    } catch (error) {
      console.error("Error agregando producto desde conteo:", error);
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar con el servidor.",
        variant: "destructive",
      });
    } finally {
      setAgregandoProducto(false);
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
                  Buscar producto por nombre o código
                </Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="buscar-producto-conteo"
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
                    <div className="p-6 text-center text-sm text-muted-foreground space-y-3">
                      <p>
                        {busqueda.trim()
                          ? "No se encontraron productos con ese nombre o código."
                          : "Aún no hay productos cargados para el conteo."}
                      </p>
                      {puedeAgregarProducto && (
                        <Button type="button" variant="outline" size="sm" onClick={abrirModalAgregar}>
                          <Plus className="h-4 w-4 mr-1.5" />
                          {busqueda.trim()
                            ? `Agregar "${busqueda.trim()}" a la lista`
                            : "Agregar producto a la lista"}
                        </Button>
                      )}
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
                          Lleva: {formatearNumero(prod.total_contado)}
                        </span>
                      </button>
                    ))
                  )}
                </div>

                {puedeAgregarProducto && productos.length > 0 && (
                  <div className="pt-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={abrirModalAgregar}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      <PackagePlus className="h-4 w-4 mr-1.5" />
                      ¿No está en la lista? Agregar producto
                    </Button>
                  </div>
                )}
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

      <Dialog open={modalAgregarOpen} onOpenChange={setModalAgregarOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PackagePlus className="h-5 w-5 text-primary" />
              Agregar producto a la lista
            </DialogTitle>
            <DialogDescription>
              Se añadirá este producto a la lista de conteo sin borrar ni modificar ningún producto ni conteo existente.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={guardarNuevoProducto} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nuevo-producto-conteo">Nombre del producto</Label>
              <Input
                id="nuevo-producto-conteo"
                type="text"
                maxLength={300}
                placeholder="Ej: Bolsa Polietileno 12x16"
                value={nuevoProductoNombre}
                onChange={(e) => setNuevoProductoNombre(e.target.value)}
                disabled={agregandoProducto}
                autoFocus
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="nuevo-codigo-conteo">Código (opcional)</Label>
              <Input
                id="nuevo-codigo-conteo"
                type="text"
                maxLength={100}
                placeholder="Déjalo vacío si lo vas a llenar después en el Excel"
                value={nuevoProductoCodigo}
                onChange={(e) => setNuevoProductoCodigo(e.target.value)}
                disabled={agregandoProducto}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalAgregarOpen(false)}
                disabled={agregandoProducto}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={!nuevoProductoNombre.trim() || agregandoProducto}>
                {agregandoProducto ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Agregando...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Agregar y seleccionar
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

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
