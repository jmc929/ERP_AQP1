import { useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ProtectedRoute from "./components/ProtectedRoute";
import CatalogoGeneral from "./pages/CatalogoGeneral";
import CrearEditarProductos from "./pages/CrearEditarProductos";
import ProductosArchivados from "./pages/ProductosArchivados";
import ConfiguracionProductos from "./pages/ConfiguracionProductos";
import EtiquetaCodigos from "./pages/EtiquetaCodigos";
import IngresarFactura from "./pages/IngresarFactura";
import VerFactura from "./pages/VerFactura";
import GestionarProveedores from "./pages/GestionarProveedores";
import VentaProducto from "./pages/VentaProducto";
import VerVentas from "./pages/VerVentas";
import GestionarClientes from "./pages/GestionarClientes";
import CrearUsuarios from "./pages/CrearUsuarios";
import VerUsuarios from "./pages/VerUsuarios";
import EditarUsuarios from "./pages/EditarUsuarios";
import ExpedienteUsuario from "./pages/ExpedienteUsuario";
import ConfiguracionUsuarios from "./pages/ConfiguracionUsuarios";
import ConfiguracionProveedores from "./pages/ConfiguracionProveedores";
import ConfiguracionClientes from "./pages/ConfiguracionClientes";
import GestionTareas from "./pages/GestionTareas";
import GestionarBodegas from "./pages/GestionarBodegas";
import TrasladosBodegas from "./pages/TrasladosBodegas";
import VerInventarioBodegas from "./pages/VerInventarioBodegas";
import AjusteInventario from "./pages/AjusteInventario";
import VerCostosProductos from "./pages/VerCostosProductos";
import ProductosXProveedor from "./pages/ProductosXProveedor";
import GestionarNotas from "./pages/GestionarNotas";
import ConfiguracionNomina from "./pages/ConfiguracionNomina";
import HacerNomina from "./pages/HacerNomina";
import VerNominas from "./pages/VerNominas";
import ConfiguracionProduccion from "./pages/ConfiguracionProduccion";
import AgregarProduccion from "./pages/AgregarProduccion";
import AgregarParo from "./pages/AgregarParo";
import VerProduccion from "./pages/VerProduccion";
import InformesProduccion from "./pages/InformesProduccion";
import VerParos from "./pages/VerParos";
import CorregirProduccion from "./pages/CorregirProduccion";
import VerCajas from "./pages/VerCajas";
import ConfiguracionCajas from "./pages/ConfiguracionCajas";
import HacerMovimientosCaja from "./pages/HacerMovimientosCaja";
import ContarInventario from "./pages/ContarInventario";
import CorregirConteo from "./pages/CorregirConteo";
import ResultadosConteo from "./pages/ResultadosConteo";
import GestionHumanaSubmodulo from "./pages/GestionHumanaSubmodulo";
import InventarioSubmodulo from "./pages/InventarioSubmodulo";
import ModuloEnConstruccion from "./pages/ModuloEnConstruccion";
import NivelesAcceso from "./pages/NivelesAcceso";
import RegistrarAusentismo from "./pages/RegistrarAusentismo";
import VerAusentismos from "./pages/VerAusentismos";
import ConfiguracionAusentismos from "./pages/ConfiguracionAusentismos";
import NotFound from "./pages/NotFound";
import { PermisosProvider } from "./hooks/use-permisos";

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    const theme = localStorage.getItem("theme");
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <PermisosProvider>
                    <Dashboard />
                  </PermisosProvider>
                </ProtectedRoute>
              }
            >
              <Route path="productos/catalogo-general" element={<CatalogoGeneral />} />
              <Route path="productos/crear-editar" element={<CrearEditarProductos />} />
              <Route path="productos/archivados" element={<ProductosArchivados />} />
              <Route path="productos/configuracion" element={<ConfiguracionProductos />} />
              <Route path="productos/etiqueta-codigos" element={<EtiquetaCodigos />} />
              <Route path="compras/ingresar-factura" element={<IngresarFactura />} />
              <Route path="compras/ver-factura" element={<VerFactura />} />
              <Route path="compras/gestionar-proveedores" element={<GestionarProveedores />} />
              <Route path="compras/configuracion-proveedores" element={<ConfiguracionProveedores />} />
              <Route path="compras/productos-x-proveedor" element={<ProductosXProveedor />} />
              <Route path="ventas/venta-producto" element={<VentaProducto />} />
              <Route path="ventas/ver-ventas" element={<VerVentas />} />
              <Route path="clientes/gestionar-clientes" element={<GestionarClientes />} />
              <Route path="clientes/configuracion-clientes" element={<ConfiguracionClientes />} />
              <Route path="usuarios/crear-usuarios" element={<CrearUsuarios />} />
              <Route path="usuarios/ver-usuarios" element={<VerUsuarios />} />
              <Route path="usuarios/editar-usuarios/:id" element={<EditarUsuarios />} />
              <Route path="usuarios/expediente/:id" element={<ExpedienteUsuario />} />
              <Route path="usuarios/configuracion" element={<ConfiguracionUsuarios />} />
              <Route path="gestion-tareas" element={<GestionTareas />} />
              <Route path="inventario/productos" element={<InventarioSubmodulo tipo="productos" />} />
              <Route path="inventario/bodegas" element={<InventarioSubmodulo tipo="bodegas" />} />
              <Route path="inventario/conteo" element={<InventarioSubmodulo tipo="conteo" />} />
              <Route path="inventario/gestionar-bodegas" element={<GestionarBodegas />} />
              <Route path="inventario/traslados-bodegas" element={<TrasladosBodegas />} />
              <Route path="inventario/ver-inventario" element={<VerInventarioBodegas />} />
              <Route path="inventario/ajuste-inventario" element={<AjusteInventario />} />
              <Route path="costos/ver-costos" element={<VerCostosProductos />} />
              <Route path="cajas/ver-cajas" element={<VerCajas />} />
              <Route path="cajas/hacer-movimientos" element={<HacerMovimientosCaja />} />
              <Route path="cajas/configuracion" element={<ConfiguracionCajas />} />
              <Route path="nomina/hacer-nomina" element={<HacerNomina />} />
              <Route path="nomina/ver-nominas" element={<VerNominas />} />
              <Route path="nomina/configuracion" element={<ConfiguracionNomina />} />
              <Route path="gestion-humana/usuarios" element={<GestionHumanaSubmodulo tipo="usuarios" />} />
              <Route path="gestion-humana/nomina" element={<GestionHumanaSubmodulo tipo="nomina" />} />
              <Route path="gestion-humana/niveles-de-acceso" element={<NivelesAcceso />} />
              <Route path="gestion-humana/ausentismo" element={<GestionHumanaSubmodulo tipo="ausentismo" />} />
              <Route path="ausentismo/registrar" element={<RegistrarAusentismo />} />
              <Route path="ausentismo/ver" element={<VerAusentismos />} />
              <Route path="ausentismo/configuracion" element={<ConfiguracionAusentismos />} />
              <Route
                path="gestion-humana/sst"
                element={
                  <ModuloEnConstruccion
                    titulo="SST"
                    descripcion="Gestión de Seguridad y Salud en el Trabajo, inspecciones, matriz de peligros y seguimiento de cumplimiento."
                  />
                }
              />
              <Route
                path="gestion-humana/bienestar"
                element={
                  <ModuloEnConstruccion
                    titulo="Bienestar"
                    descripcion="Programas de bienestar laboral, clima organizacional, actividades y beneficios para el equipo."
                  />
                }
              />
              <Route
                path="gestion-humana/contratacion"
                element={
                  <ModuloEnConstruccion
                    titulo="Contratación"
                    descripcion="Procesos de selección, vinculación, contratos laborales e incorporación de nuevos colaboradores."
                  />
                }
              />
              <Route path="produccion/agregar" element={<AgregarProduccion />} />
              <Route path="produccion/paro-maquina" element={<AgregarParo />} />
              <Route path="produccion/ver" element={<VerProduccion />} />
              <Route path="produccion/informes" element={<InformesProduccion />} />
              <Route path="produccion/ver-paros" element={<VerParos />} />
              <Route path="produccion/corregir" element={<CorregirProduccion />} />
              <Route path="produccion/configuracion" element={<ConfiguracionProduccion />} />
              <Route
                path="documentos/gestionar"
                element={
                  <ModuloEnConstruccion
                    titulo="Documentos"
                    descripcion="Repositorio central de documentos corporativos, manuales, certificados, facturas y archivos generales de la empresa."
                    moduloPadreNombre="Inicio"
                    moduloPadreId={null}
                  />
                }
              />
              <Route path="notas" element={<GestionarNotas />} />
              <Route path="conteo/contar" element={<ContarInventario />} />
              <Route path="conteo/corregir" element={<CorregirConteo />} />
              <Route path="conteo/resultados" element={<ResultadosConteo />} />
            </Route>
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
