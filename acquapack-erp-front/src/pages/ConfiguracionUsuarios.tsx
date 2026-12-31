import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  TableRow,
  TableCell,
} from "@/components/ui/table";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import TableCard from "@/components/TableCard";
import FormCard from "@/components/FormCard";
import ConfirmDialog from "@/components/ConfirmDialog";
import { useToast } from "@/hooks/use-toast";
import SoloSuperAdmin from "@/components/SoloSuperAdmin";
import { Plus, Edit, Trash2, X, Check, Search } from "lucide-react";
import { API_BASE_URL } from "@/config/api";
import { formatearPeriodicidad } from "@/lib/expediente-categorias";

interface Registro {
  id: number;
  nombre: string;
}

interface TipoDocumentoUsuario {
  id_tipo_documento: number;
  codigo: string;
  nombre: string;
  etapa: "INGRESO" | "VIGENCIA" | "EGRESO";
  obligatorio: boolean;
  permite_multiples: boolean;
  requiere_fecha: boolean;
  vigencia_meses: number | null;
  prioridad_alerta: "alta" | "media" | "baja";
  activo: boolean;
  orden: number;
}

type TipoRegistro = 
  | "tipo-identificacion" 
  | "tipo-contrato" 
  | "estado-civil" 
  | "arl" 
  | "eps" 
  | "caja-compensacion" 
  | "fondo-pensiones"
  | "rol"
  | "tipo-documento-usuario";

const ConfiguracionUsuarios = () => {
  const { toast } = useToast();
  const [tabActivo, setTabActivo] = useState<TipoRegistro>("tipo-documento-usuario");
  
  // Estados para cada tipo de registro
  const [tipoIdentificacion, setTipoIdentificacion] = useState<Registro[]>([]);
  const [tipoContrato, setTipoContrato] = useState<Registro[]>([]);
  const [estadoCivil, setEstadoCivil] = useState<Registro[]>([]);
  const [arl, setArl] = useState<Registro[]>([]);
  const [eps, setEps] = useState<Registro[]>([]);
  const [cajaCompensacion, setCajaCompensacion] = useState<Registro[]>([]);
  const [fondoPensiones, setFondoPensiones] = useState<Registro[]>([]);
  const [roles, setRoles] = useState<Registro[]>([]);
  const [tiposDocumento, setTiposDocumento] = useState<TipoDocumentoUsuario[]>([]);

  // Formulario para Tipos de Documento de Usuario
  const [docEditandoId, setDocEditandoId] = useState<number | null>(null);
  const [docNombre, setDocNombre] = useState("");
  const [docEtapa, setDocEtapa] = useState<"INGRESO" | "VIGENCIA" | "EGRESO">("INGRESO");
  const [docObligatorio, setDocObligatorio] = useState(true);
  const [docPermiteMultiples, setDocPermiteMultiples] = useState(false);
  const [docRequiereFecha, setDocRequiereFecha] = useState(false);
  const [docVigenciaMeses, setDocVigenciaMeses] = useState("");
  const [docPrioridad, setDocPrioridad] = useState<"alta" | "media" | "baja">("alta");
  const [docOrden, setDocOrden] = useState("0");
  const [docActivo, setDocActivo] = useState(true);
  const [modalDocAbierto, setModalDocAbierto] = useState(false);
  const [filtroEtapaDoc, setFiltroEtapaDoc] = useState<"TODAS" | "INGRESO" | "VIGENCIA" | "EGRESO">("TODAS");
  const [busquedaDoc, setBusquedaDoc] = useState("");
  const [docParaEliminar, setDocParaEliminar] = useState<TipoDocumentoUsuario | null>(null);
  
  // Estados para edición
  const [editandoId, setEditandoId] = useState<number | null>(null);
  const [nombreEditando, setNombreEditando] = useState("");
  const [nombreNuevo, setNombreNuevo] = useState("");
  const [loading, setLoading] = useState(false);

  // Cargar datos según la pestaña activa
  useEffect(() => {
    void cargarDatos(tabActivo);
  }, [tabActivo]);

  const cargarDatos = async (tipo: TipoRegistro) => {
    try {
      setLoading(true);
      const endpoint = `${API_BASE_URL}/api/configuracion-usuarios/${tipo}`;
      const response = await fetch(endpoint);
      
      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.message || "Error al cargar los datos");
      }

      if (tipo === "tipo-documento-usuario") {
        setTiposDocumento(Array.isArray(data.tiposDocumento) ? data.tiposDocumento : []);
        return;
      }

      // Normalizar los IDs según el tipo
      const normalizarRegistros = (registros: any[], tipoTab: TipoRegistro): Registro[] => {
        if (!Array.isArray(registros)) {
          return [];
        }
        return registros.map((reg) => {
          let id = reg.id;
          if (tipoTab === "tipo-identificacion") {
            id = reg.id_tipo_identificacion || reg.id;
          } else if (tipoTab === "tipo-contrato") {
            id = reg.id_tipo_contrato || reg.id;
          } else if (tipoTab === "estado-civil") {
            id = reg.id_estado_civil || reg.id;
          } else if (tipoTab === "arl") {
            id = reg.id_arl || reg.id;
          } else if (tipoTab === "eps") {
            id = reg.id_eps || reg.id;
          } else if (tipoTab === "caja-compensacion") {
            id = reg.id_caja_compensacion || reg.id;
          } else if (tipoTab === "fondo-pensiones") {
            id = reg.id_fondo_pensiones || reg.id;
          } else if (tipoTab === "rol") {
            id = reg.id_rol || reg.id;
          }
          return {
            id,
            nombre: reg.nombre || "",
          };
        });
      };

      // Obtener los registros según el tipo
      let registros: any[] = [];
      if (tipo === "tipo-identificacion" && data.tiposIdentificacion) {
        registros = data.tiposIdentificacion;
      } else if (tipo === "tipo-contrato" && data.tiposContrato) {
        registros = data.tiposContrato;
      } else if (tipo === "estado-civil" && data.estadosCiviles) {
        registros = data.estadosCiviles;
      } else if (tipo === "arl" && data.arls) {
        registros = data.arls;
      } else if (tipo === "eps" && data.epss) {
        registros = data.epss;
      } else if (tipo === "caja-compensacion" && data.cajasCompensacion) {
        registros = data.cajasCompensacion;
      } else if (tipo === "fondo-pensiones" && data.fondosPensiones) {
        registros = data.fondosPensiones;
      } else if (tipo === "rol" && data.roles) {
        registros = data.roles;
      }

      const registrosNormalizados = normalizarRegistros(registros, tipo);

      if (tipo === "tipo-identificacion") {
        setTipoIdentificacion(registrosNormalizados);
      } else if (tipo === "tipo-contrato") {
        setTipoContrato(registrosNormalizados);
      } else if (tipo === "estado-civil") {
        setEstadoCivil(registrosNormalizados);
      } else if (tipo === "arl") {
        setArl(registrosNormalizados);
      } else if (tipo === "eps") {
        setEps(registrosNormalizados);
      } else if (tipo === "caja-compensacion") {
        setCajaCompensacion(registrosNormalizados);
      } else if (tipo === "fondo-pensiones") {
        setFondoPensiones(registrosNormalizados);
      } else if (tipo === "rol") {
        setRoles(registrosNormalizados);
      }
    } catch (error) {
      console.error("Error al cargar datos:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "No se pudieron cargar los datos",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCrear = async () => {
    if (!nombreNuevo.trim()) {
      toast({
        title: "Error",
        description: "El nombre es obligatorio",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      const endpoint = `${API_BASE_URL}/api/configuracion-usuarios/${tabActivo}`;
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ nombre: nombreNuevo.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Error al crear");
      }

      toast({
        title: "Éxito",
        description: `${getTituloSingular(tabActivo)} creado exitosamente`,
      });

      setNombreNuevo("");
      void cargarDatos(tabActivo);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al crear",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleIniciarEdicion = (id: number, nombre: string) => {
    if (editandoId !== null) {
      handleCancelarEdicion();
    }
    setEditandoId(id);
    setNombreEditando(nombre);
  };

  const handleCancelarEdicion = () => {
    setEditandoId(null);
    setNombreEditando("");
  };

  const handleGuardarEdicion = async () => {
    if (!nombreEditando.trim()) {
      toast({
        title: "Error",
        description: "El nombre es obligatorio",
        variant: "destructive",
      });
      return;
    }

    if (!editandoId) return;

    try {
      setLoading(true);
      const endpoint = `${API_BASE_URL}/api/configuracion-usuarios/${tabActivo}/${editandoId}`;
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ nombre: nombreEditando.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Error al actualizar");
      }

      toast({
        title: "Éxito",
        description: `${getTituloSingular(tabActivo)} actualizado exitosamente`,
      });

      setEditandoId(null);
      setNombreEditando("");
      
      await cargarDatos(tabActivo);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al actualizar",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleEliminar = async (id: number) => {
    if (!confirm(`¿Está seguro de eliminar este ${getTituloSingular(tabActivo)}?`)) {
      return;
    }

    try {
      setLoading(true);
      const endpoint = `${API_BASE_URL}/api/configuracion-usuarios/${tabActivo}/${id}`;
      const response = await fetch(endpoint, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Error al eliminar");
      }

      toast({
        title: "Éxito",
        description: `${getTituloSingular(tabActivo)} eliminado exitosamente`,
      });

      void cargarDatos(tabActivo);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al eliminar",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const getTituloSingular = (tipo: TipoRegistro): string => {
    switch (tipo) {
      case "tipo-identificacion":
        return "Tipo de Identificación";
      case "tipo-contrato":
        return "Tipo de Contrato";
      case "estado-civil":
        return "Estado Civil";
      case "arl":
        return "ARL";
      case "eps":
        return "EPS";
      case "caja-compensacion":
        return "Caja de Compensación";
      case "fondo-pensiones":
        return "Fondo de Pensiones";
      case "rol":
        return "Rol";
      default:
        return "Registro";
    }
  };

  const getTituloPlural = (tipo: TipoRegistro): string => {
    switch (tipo) {
      case "tipo-identificacion":
        return "Tipos de Identificación";
      case "tipo-contrato":
        return "Tipos de Contrato";
      case "estado-civil":
        return "Estados Civiles";
      case "arl":
        return "ARLs";
      case "eps":
        return "EPSs";
      case "caja-compensacion":
        return "Cajas de Compensación";
      case "fondo-pensiones":
        return "Fondos de Pensiones";
      case "rol":
        return "Roles";
      default:
        return "Registros";
    }
  };

  const getRegistros = (): Registro[] => {
    switch (tabActivo) {
      case "tipo-identificacion":
        return tipoIdentificacion;
      case "tipo-contrato":
        return tipoContrato;
      case "estado-civil":
        return estadoCivil;
      case "arl":
        return arl;
      case "eps":
        return eps;
      case "caja-compensacion":
        return cajaCompensacion;
      case "fondo-pensiones":
        return fondoPensiones;
      case "rol":
        return roles;
      default:
        return [];
    }
  };

  const renderTabla = () => {
    const registros = getRegistros();

    const registrosUnicos = registros.filter((reg, index, self) => 
      index === self.findIndex((r) => r.id === reg.id)
    );

    return (
      <TableCard
        headers={["ID", "Nombre", "Acciones"]}
        emptyMessage={
          loading
            ? `Cargando ${getTituloPlural(tabActivo).toLowerCase()}...`
            : registrosUnicos.length === 0
            ? `No hay ${getTituloPlural(tabActivo).toLowerCase()} registrados`
            : undefined
        }
        colSpan={3}
      >
        {registrosUnicos.map((registro) => (
          <TableRow key={registro.id}>
            <TableCell className="font-medium">{registro.id}</TableCell>
            <TableCell>
              {editandoId === registro.id ? (
                <Input
                  value={nombreEditando}
                  onChange={(e) => setNombreEditando(e.target.value)}
                  className="max-w-xs"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      void handleGuardarEdicion();
                    } else if (e.key === "Escape") {
                      handleCancelarEdicion();
                    }
                  }}
                />
              ) : (
                registro.nombre
              )}
            </TableCell>
            <TableCell>
              {editandoId === registro.id ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleGuardarEdicion}
                    disabled={loading}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCancelarEdicion}
                    disabled={loading}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleIniciarEdicion(registro.id, registro.nombre)}
                    disabled={loading || editandoId !== null}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <SoloSuperAdmin>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEliminar(registro.id)}
                      disabled={loading || editandoId !== null}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </SoloSuperAdmin>
                </div>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableCard>
    );
  };

  const renderTabContent = (tipo: TipoRegistro) => (
    <TabsContent value={tipo} className="space-y-4">
      <FormCard title={`Agregar ${getTituloSingular(tipo)}`}>
        <div className="flex gap-4">
          <div className="flex-1">
            <Label htmlFor={`nombre-${tipo}`}>Nombre</Label>
            <Input
              id={`nombre-${tipo}`}
              value={nombreNuevo}
              onChange={(e) => setNombreNuevo(e.target.value)}
              placeholder={`Ingrese el nombre del ${getTituloSingular(tipo).toLowerCase()}`}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  void handleCrear();
                }
              }}
            />
          </div>
          <div className="flex items-end">
            <Button onClick={handleCrear} disabled={loading || editandoId !== null}>
              <Plus className="h-4 w-4 mr-2" />
              Agregar
            </Button>
          </div>
        </div>
      </FormCard>
      {renderTabla()}
    </TabsContent>
  );

  const resetFormTipoDocumento = () => {
    setDocEditandoId(null);
    setDocNombre("");
    setDocEtapa("INGRESO");
    setDocObligatorio(true);
    setDocPermiteMultiples(false);
    setDocRequiereFecha(false);
    setDocVigenciaMeses("");
    setDocPrioridad("alta");
    setDocOrden("0");
    setDocActivo(true);
  };

  const abrirNuevoTipoDocumento = () => {
    resetFormTipoDocumento();
    if (filtroEtapaDoc !== "TODAS") {
      setDocEtapa(filtroEtapaDoc);
    }
    setModalDocAbierto(true);
  };

  const handleEditarTipoDocumento = (doc: TipoDocumentoUsuario) => {
    setDocEditandoId(doc.id_tipo_documento);
    setDocNombre(doc.nombre);
    setDocEtapa(doc.etapa);
    setDocObligatorio(doc.obligatorio);
    setDocPermiteMultiples(doc.permite_multiples);
    setDocRequiereFecha(doc.requiere_fecha);
    setDocVigenciaMeses(doc.vigencia_meses ? String(doc.vigencia_meses) : "");
    setDocPrioridad(doc.prioridad_alerta);
    setDocOrden(String(doc.orden ?? 0));
    setDocActivo(doc.activo);
    setModalDocAbierto(true);
  };

  const handleGuardarTipoDocumento = async () => {
    if (!docNombre.trim()) {
      toast({
        title: "Error",
        description: "El nombre del tipo de documento es obligatorio",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      const payload = {
        nombre: docNombre.trim(),
        etapa: docEtapa,
        obligatorio: docObligatorio,
        permite_multiples: docPermiteMultiples,
        requiere_fecha: docRequiereFecha,
        vigencia_meses: docVigenciaMeses.trim() ? Number.parseInt(docVigenciaMeses, 10) : null,
        prioridad_alerta: docPrioridad,
        orden: docOrden.trim() ? Number.parseInt(docOrden, 10) : 0,
        activo: docActivo,
      };

      const url = docEditandoId
        ? `${API_BASE_URL}/api/configuracion-usuarios/tipo-documento-usuario/${docEditandoId}`
        : `${API_BASE_URL}/api/configuracion-usuarios/tipo-documento-usuario`;

      const response = await fetch(url, {
        method: docEditandoId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Error al guardar tipo de documento");
      }

      toast({
        title: "Éxito",
        description: docEditandoId
          ? "Tipo de documento actualizado exitosamente"
          : "Tipo de documento creado exitosamente",
      });

      setModalDocAbierto(false);
      resetFormTipoDocumento();
      await cargarDatos("tipo-documento-usuario");
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al guardar",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleToggleActivoTipoDocumento = async (doc: TipoDocumentoUsuario) => {
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE_URL}/api/configuracion-usuarios/tipo-documento-usuario/${doc.id_tipo_documento}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activo: !doc.activo }),
        }
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Error al actualizar estado");
      }
      toast({
        title: doc.activo ? "Tipo desactivado" : "Tipo activado",
        description: `${doc.nombre} ${doc.activo ? "ya no generará alertas" : "vuelve a estar activo"}.`,
      });
      await cargarDatos("tipo-documento-usuario");
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al actualizar",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const confirmarEliminarTipoDocumento = async () => {
    if (!docParaEliminar) return;
    try {
      setLoading(true);
      const response = await fetch(
        `${API_BASE_URL}/api/configuracion-usuarios/tipo-documento-usuario/${docParaEliminar.id_tipo_documento}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Error al eliminar");
      }
      toast({ title: "Éxito", description: "Tipo de documento eliminado" });
      setDocParaEliminar(null);
      await cargarDatos("tipo-documento-usuario");
    } catch (error) {
      toast({
        title: "No se pudo eliminar",
        description: error instanceof Error ? error.message : "Error al eliminar",
        variant: "destructive",
      });
      setDocParaEliminar(null);
    } finally {
      setLoading(false);
    }
  };

  const getEtapaLabel = (etapa: "INGRESO" | "VIGENCIA" | "EGRESO") => {
    if (etapa === "INGRESO") return "Ingreso";
    if (etapa === "VIGENCIA") return "Vigencia / Periódico";
    return "Egreso";
  };

  const renderTiposDocumentoTab = () => {
    const conteoIngreso = tiposDocumento.filter((d) => d.etapa === "INGRESO").length;
    const conteoVigencia = tiposDocumento.filter((d) => d.etapa === "VIGENCIA").length;
    const conteoEgreso = tiposDocumento.filter((d) => d.etapa === "EGRESO").length;

    const filtrados = tiposDocumento.filter((doc) => {
      const okEtapa = filtroEtapaDoc === "TODAS" || doc.etapa === filtroEtapaDoc;
      const okTexto =
        doc.nombre.toLowerCase().includes(busquedaDoc.toLowerCase()) ||
        doc.codigo.toLowerCase().includes(busquedaDoc.toLowerCase());
      return okEtapa && okTexto;
    });

    return (
      <TabsContent value="tipo-documento-usuario" className="space-y-4">
        {/* Barra de filtros y botón nuevo */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-4 rounded-lg border bg-card">
          <div className="space-y-2 flex-1">
            <div className="flex flex-wrap gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={filtroEtapaDoc === "TODAS" ? "default" : "outline"}
                onClick={() => setFiltroEtapaDoc("TODAS")}
              >
                Todas ({tiposDocumento.length})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={filtroEtapaDoc === "INGRESO" ? "default" : "outline"}
                onClick={() => setFiltroEtapaDoc("INGRESO")}
              >
                1. Ingreso ({conteoIngreso})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={filtroEtapaDoc === "VIGENCIA" ? "default" : "outline"}
                onClick={() => setFiltroEtapaDoc("VIGENCIA")}
              >
                2. Vigencia e Historial ({conteoVigencia})
              </Button>
              <Button
                type="button"
                size="sm"
                variant={filtroEtapaDoc === "EGRESO" ? "default" : "outline"}
                onClick={() => setFiltroEtapaDoc("EGRESO")}
              >
                3. Egreso ({conteoEgreso})
              </Button>
            </div>

            <div className="relative max-w-md">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar tipo de documento..."
                value={busquedaDoc}
                onChange={(e) => setBusquedaDoc(e.target.value)}
                className="pl-9 pr-9 h-9"
              />
              {busquedaDoc && (
                <button
                  type="button"
                  onClick={() => setBusquedaDoc("")}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          <Button type="button" onClick={abrirNuevoTipoDocumento} disabled={loading} className="shrink-0">
            <Plus className="h-4 w-4 mr-2" />
            Nuevo Tipo de Documento
          </Button>
        </div>

        <TableCard
          headers={["Orden", "Documento", "Etapa", "Comportamiento", "Alerta", "Estado", "Acciones"]}
          emptyMessage={
            loading
              ? "Cargando tipos de documento..."
              : filtrados.length === 0
              ? "No hay tipos de documento para este filtro"
              : undefined
          }
          colSpan={7}
        >
          {filtrados.map((doc) => (
            <TableRow key={doc.id_tipo_documento} className={!doc.activo ? "opacity-60" : ""}>
              <TableCell className="font-medium w-16">{doc.orden}</TableCell>
              <TableCell>
                <div className="font-medium">{doc.nombre}</div>
                <div className="text-xs text-muted-foreground font-mono">{doc.codigo}</div>
              </TableCell>
              <TableCell>
                <Badge variant="outline">{getEtapaLabel(doc.etapa)}</Badge>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1">
                  {doc.obligatorio ? (
                    <Badge className="text-xs bg-primary/15 text-primary border-primary/30 hover:bg-primary/15">
                      Obligatorio
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">
                      Opcional
                    </Badge>
                  )}
                  {doc.permite_multiples && (
                    <Badge variant="outline" className="text-xs">
                      Guarda historial
                    </Badge>
                  )}
                  {doc.requiere_fecha && (
                    <Badge variant="outline" className="text-xs">
                      Con fecha
                    </Badge>
                  )}
                  {Boolean(doc.vigencia_meses) && (
                    <Badge variant="outline" className="text-xs">
                      {formatearPeriodicidad(doc.vigencia_meses)}
                    </Badge>
                  )}
                </div>
              </TableCell>
              <TableCell>
                <Badge
                  variant={doc.prioridad_alerta === "alta" ? "destructive" : "secondary"}
                  className="capitalize"
                >
                  {doc.prioridad_alerta}
                </Badge>
              </TableCell>
              <TableCell>
                <Badge
                  title="Haz clic para activar o desactivar"
                  className={
                    doc.activo
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25 cursor-pointer"
                      : "bg-muted text-muted-foreground hover:bg-muted/80 cursor-pointer"
                  }
                  onClick={() => handleToggleActivoTipoDocumento(doc)}
                >
                  {doc.activo ? "Activo" : "Inactivo"}
                </Badge>
              </TableCell>
              <TableCell>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleEditarTipoDocumento(doc)}
                    disabled={loading}
                    title="Editar"
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <SoloSuperAdmin>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDocParaEliminar(doc)}
                      disabled={loading}
                      title="Eliminar"
                      className="text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </SoloSuperAdmin>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableCard>

        {/* Modal guiado para Crear / Editar Tipo de Documento */}
        <Dialog open={modalDocAbierto} onOpenChange={setModalDocAbierto}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>
                {docEditandoId ? "Editar Tipo de Documento" : "Nuevo Tipo de Documento"}
              </DialogTitle>
              <DialogDescription>
                Configura en qué etapa aparece este documento, si guarda historial en el tiempo y si debe generar alertas cuando falte o venza.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="doc-nombre">Nombre del documento *</Label>
                <Input
                  id="doc-nombre"
                  value={docNombre}
                  onChange={(e) => setDocNombre(e.target.value)}
                  placeholder="Ej. Certificado trabajo en alturas, Cesantías, Examen médico..."
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="doc-etapa">Etapa del colaborador</Label>
                  <Select value={docEtapa} onValueChange={(v) => setDocEtapa(v as "INGRESO" | "VIGENCIA" | "EGRESO")}>
                    <SelectTrigger id="doc-etapa">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="INGRESO">1. Ingreso / Vinculación</SelectItem>
                      <SelectItem value="VIGENCIA">2. Vigencia / Periódico</SelectItem>
                      <SelectItem value="EGRESO">3. Egreso / Retiro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="doc-prioridad">Prioridad de la alerta</Label>
                  <Select value={docPrioridad} onValueChange={(v) => setDocPrioridad(v as "alta" | "media" | "baja")}>
                    <SelectTrigger id="doc-prioridad">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="alta">Alta (Urgente)</SelectItem>
                      <SelectItem value="media">Media</SelectItem>
                      <SelectItem value="baja">Baja</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="doc-vigencia">Periodicidad / Vigencia (meses)</Label>
                  <Input
                    id="doc-vigencia"
                    type="number"
                    min={1}
                    value={docVigenciaMeses}
                    onChange={(e) => setDocVigenciaMeses(e.target.value)}
                    placeholder="Vacío si no vence"
                  />
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {[
                      { label: "No vence", val: "" },
                      { label: "1m", val: "1" },
                      { label: "3m", val: "3" },
                      { label: "6m", val: "6" },
                      { label: "12m", val: "12" },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setDocVigenciaMeses(preset.val)}
                        className={`text-[11px] px-2 py-0.5 rounded border transition-colors ${
                          docVigenciaMeses === preset.val
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-muted/50 hover:bg-muted"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="doc-orden">Orden en la lista</Label>
                  <Input
                    id="doc-orden"
                    type="number"
                    value={docOrden}
                    onChange={(e) => setDocOrden(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-2.5 rounded-lg border p-3 bg-muted/30">
                <div className="flex items-start space-x-2.5">
                  <Checkbox
                    id="doc-oblig"
                    checked={docObligatorio}
                    onCheckedChange={(c) => setDocObligatorio(Boolean(c))}
                    className="mt-0.5"
                  />
                  <div>
                    <Label htmlFor="doc-oblig" className="cursor-pointer font-medium">
                      Obligatorio (genera alerta si falta)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      En Ingreso/Vigencia alerta para usuarios activos; en Egreso solo cuando el usuario está inactivo.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-2.5">
                  <Checkbox
                    id="doc-mult"
                    checked={docPermiteMultiples}
                    onCheckedChange={(c) => setDocPermiteMultiples(Boolean(c))}
                    className="mt-0.5"
                  />
                  <div>
                    <Label htmlFor="doc-mult" className="cursor-pointer font-medium">
                      Guarda historial (múltiples archivos en el tiempo)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Ideal para Cesantías, Exámenes periódicos, Planillas, Dotaciones, Primas, Otrosí o Prórrogas.
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-2.5">
                  <Checkbox
                    id="doc-fecha"
                    checked={docRequiereFecha}
                    onCheckedChange={(c) => setDocRequiereFecha(Boolean(c))}
                    className="mt-0.5"
                  />
                  <div>
                    <Label htmlFor="doc-fecha" className="cursor-pointer font-medium">
                      Solicitar fecha del documento / examen
                    </Label>
                  </div>
                </div>

                <div className="flex items-start space-x-2.5">
                  <Checkbox
                    id="doc-activo"
                    checked={docActivo}
                    onCheckedChange={(c) => setDocActivo(Boolean(c))}
                    className="mt-0.5"
                  />
                  <div>
                    <Label htmlFor="doc-activo" className="cursor-pointer font-medium">
                      Activo en expedientes
                    </Label>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalDocAbierto(false)}
                disabled={loading}
              >
                Cancelar
              </Button>
              <Button type="button" onClick={handleGuardarTipoDocumento} disabled={loading}>
                {docEditandoId ? "Guardar Cambios" : "Crear Tipo de Documento"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <ConfirmDialog
          open={Boolean(docParaEliminar)}
          onOpenChange={(open) => {
            if (!open) setDocParaEliminar(null);
          }}
          title="¿Eliminar tipo de documento?"
          description={`Se eliminará "${docParaEliminar?.nombre}". Si ya tiene archivos asociados, se recomienda desactivarlo haciendo clic en su estado "Activo".`}
          confirmText="Sí, eliminar"
          onConfirm={confirmarEliminarTipoDocumento}
        />
      </TabsContent>
    );
  };

  return (
    <PageContainer>
      <PageTitle title="Configuración de Usuarios" />

      <Tabs value={tabActivo} onValueChange={(value) => setTabActivo(value as TipoRegistro)} className="w-full">
        <TabsList className="flex flex-wrap h-auto gap-1 w-full justify-start">
          <TabsTrigger value="tipo-documento-usuario">Tipos de Documento</TabsTrigger>
          <TabsTrigger value="tipo-identificacion">Tipo Identificación</TabsTrigger>
          <TabsTrigger value="tipo-contrato">Tipo Contrato</TabsTrigger>
          <TabsTrigger value="estado-civil">Estado Civil</TabsTrigger>
          <TabsTrigger value="arl">ARL</TabsTrigger>
          <TabsTrigger value="eps">EPS</TabsTrigger>
          <TabsTrigger value="caja-compensacion">Caja Compensación</TabsTrigger>
          <TabsTrigger value="fondo-pensiones">Fondo Pensiones</TabsTrigger>
          <TabsTrigger value="rol">Roles</TabsTrigger>
        </TabsList>

        {renderTiposDocumentoTab()}
        {renderTabContent("tipo-identificacion")}
        {renderTabContent("tipo-contrato")}
        {renderTabContent("estado-civil")}
        {renderTabContent("arl")}
        {renderTabContent("eps")}
        {renderTabContent("caja-compensacion")}
        {renderTabContent("fondo-pensiones")}
        {renderTabContent("rol")}
      </Tabs>
    </PageContainer>
  );
};

export default ConfiguracionUsuarios;

