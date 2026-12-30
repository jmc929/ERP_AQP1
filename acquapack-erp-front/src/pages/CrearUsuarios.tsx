import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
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
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import FormCard from "@/components/FormCard";
import { useToast } from "@/hooks/use-toast";
import { Search, FileText, Upload, X, FolderOpen, CheckCircle2, Calendar, ChevronDown, ChevronUp } from "lucide-react";
import { API_BASE_URL } from "@/config/api";
import {
  agruparPorCategoria,
  formatearTamanoArchivo,
  obtenerCategoriaDocumento,
} from "@/lib/expediente-categorias";

interface TipoDocumentoIngreso {
  id_tipo_documento: number;
  codigo: string;
  nombre: string;
  etapa: "INGRESO" | "VIGENCIA" | "EGRESO";
  obligatorio: boolean;
  requiere_fecha: boolean;
  activo: boolean;
}

interface DocumentoPendienteCarga {
  archivo: File | null;
  fecha_documento: string;
  observaciones: string;
}

interface Catalogos {
  tiposIdentificacion: Array<{ id_tipo_identificacion: number; nombre: string }>;
  tiposContrato: Array<{ id_tipo_contrato: number; nombre: string }>;
  estadosCiviles: Array<{ id_estado_civil: number; nombre: string }>;
  arls: Array<{ id_arl: number; nombre: string }>;
  epss: Array<{ id_eps: number; nombre: string }>;
  cajasCompensacion: Array<{ id_caja_compensacion: number; nombre: string }>;
  fondosPensiones: Array<{ id_fondo_pensiones: number; nombre: string }>;
  estados: Array<{ id_estado: number; nombre: string }>;
  roles: Array<{ id_rol: number; nombre: string }>;
}

const CrearUsuarios = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [catalogos, setCatalogos] = useState<Catalogos | null>(null);
  const [tiposDocumentoIngreso, setTiposDocumentoIngreso] = useState<TipoDocumentoIngreso[]>([]);
  const [documentosIniciales, setDocumentosIniciales] = useState<Record<number, DocumentoPendienteCarga>>({});
  const [busquedaDocumentos, setBusquedaDocumentos] = useState("");
  const [categoriaDocActiva, setCategoriaDocActiva] = useState<string>("todas");
  const [mostrarSeccionDocs, setMostrarSeccionDocs] = useState(true);
  const [fechasAbiertas, setFechasAbiertas] = useState<Set<number>>(new Set());
  const [fileResetKeys, setFileResetKeys] = useState<Record<number, number>>({});
  const [formResetKey, setFormResetKey] = useState(0);
  const [irAExpedienteAlCrear, setIrAExpedienteAlCrear] = useState(false);
  const [loadingCatalogos, setLoadingCatalogos] = useState(true);

  // Datos Personales
  const [nombre, setNombre] = useState("");
  const [apellido, setApellido] = useState("");
  const [fechaNacimiento, setFechaNacimiento] = useState("");
  const [idEstadoCivil, setIdEstadoCivil] = useState("");

  // Identificación
  const [idTipoIdentificacion, setIdTipoIdentificacion] = useState("");
  const [documento, setDocumento] = useState("");

  // Contacto y Acceso
  const [celular, setCelular] = useState("");
  const [direccion, setDireccion] = useState("");
  const [correoElectronico, setCorreoElectronico] = useState("");
  const [password, setPassword] = useState("");

  // Datos del Contrato
  const [diaIngreso, setDiaIngreso] = useState("");
  const [idTipoContrato, setIdTipoContrato] = useState("");

  // Seguridad Social
  const [idEps, setIdEps] = useState("");
  const [idArl, setIdArl] = useState("");
  const [idFondoPensiones, setIdFondoPensiones] = useState("");
  const [idCajaCompensacion, setIdCajaCompensacion] = useState("");

  // Contacto de Emergencia
  const [nombreContacto, setNombreContacto] = useState("");
  const [telefonoContacto, setTelefonoContacto] = useState("");

  // Rol
  const [rolesSeleccionados, setRolesSeleccionados] = useState<string[]>([]);

  // Estados para búsqueda en listas
  const [busquedaEstadoCivil, setBusquedaEstadoCivil] = useState("");
  const [busquedaTipoIdentificacion, setBusquedaTipoIdentificacion] = useState("");
  const [busquedaTipoContrato, setBusquedaTipoContrato] = useState("");
  const [busquedaEps, setBusquedaEps] = useState("");
  const [busquedaArl, setBusquedaArl] = useState("");
  const [busquedaFondoPensiones, setBusquedaFondoPensiones] = useState("");
  const [busquedaCajaCompensacion, setBusquedaCajaCompensacion] = useState("");

  // Cargar catálogos y tipos de documento de ingreso al montar el componente
  useEffect(() => {
    const cargarCatalogos = async () => {
      try {
        const [catalogosRes, tiposDocRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/usuarios/catalogos`),
          fetch(`${API_BASE_URL}/api/configuracion-usuarios/tipo-documento-usuario?incluir_inactivos=false`),
        ]);
        const data = await catalogosRes.json();
        if (data.success) {
          setCatalogos(data.catalogos);
        }
        if (tiposDocRes.ok) {
          const tiposData = await tiposDocRes.json();
          if (tiposData.success && Array.isArray(tiposData.tiposDocumento)) {
            setTiposDocumentoIngreso(
              tiposData.tiposDocumento.filter((t: TipoDocumentoIngreso) => t.etapa === "INGRESO")
            );
          }
        }
      } catch (error) {
        toast({
          title: "Error",
          description: "No se pudieron cargar los catálogos",
          variant: "destructive",
        });
      } finally {
        setLoadingCatalogos(false);
      }
    };

    void cargarCatalogos();
  }, [toast]);

  const actualizarDocumentoInicial = (
    idTipo: number,
    patch: Partial<DocumentoPendienteCarga>
  ) => {
    setDocumentosIniciales((prev) => {
      const actual = prev[idTipo] || { archivo: null, fecha_documento: "", observaciones: "" };
      const siguiente = { ...actual, ...patch };
      if (!siguiente.archivo && !siguiente.fecha_documento && !siguiente.observaciones.trim()) {
        const copia = { ...prev };
        delete copia[idTipo];
        return copia;
      }
      return { ...prev, [idTipo]: siguiente };
    });
  };

  const totalDocumentosListos = Object.values(documentosIniciales).filter(
    (d) => d.archivo || d.fecha_documento || d.observaciones.trim()
  ).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const datosUsuario = {
        // Datos Personales
        nombre,
        apellido,
        fecha_nacimiento: fechaNacimiento || null,
        id_estado_civil: idEstadoCivil ? Number.parseInt(idEstadoCivil) : null,

        // Identificación
        id_tipo_identificacion: Number.parseInt(idTipoIdentificacion),
        documento,

        // Contacto y Acceso
        celular: celular || null,
        direccion: direccion || null,
        correo_electronico: correoElectronico || null,
        password,

        // Datos del Contrato
        dia_ingreso: diaIngreso || null,
        id_tipo_contrato: idTipoContrato ? Number.parseInt(idTipoContrato) : null,

        // Seguridad Social
        id_eps: idEps ? Number.parseInt(idEps) : null,
        id_arl: idArl ? Number.parseInt(idArl) : null,
        id_fondo_pensiones: idFondoPensiones ? Number.parseInt(idFondoPensiones) : null,
        id_caja_compensacion: idCajaCompensacion ? Number.parseInt(idCajaCompensacion) : null,

        // Contacto de Emergencia
        nombre_contacto: nombreContacto || null,
        telefono_contacto: telefonoContacto || null,

        // Estado (por defecto Activo = 1)
        id_estado: 1,

        // Roles
        roles: rolesSeleccionados.map((r) => Number.parseInt(r)),
      };

      const response = await fetch(`${API_BASE_URL}/api/usuarios`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(datosUsuario),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Error al crear el usuario");
      }

      const idUsuarioCreado = data.usuario?.id_usuarios;

      // Subir documentos de ingreso opcionales si se adjuntaron en el formulario
      const docsParaSubir = Object.entries(documentosIniciales).filter(
        ([, doc]) => doc.archivo || doc.fecha_documento || doc.observaciones.trim()
      );

      let subidosOk = 0;
      const erroresDocs: string[] = [];

      if (idUsuarioCreado && docsParaSubir.length > 0) {
        for (const [idTipoStr, doc] of docsParaSubir) {
          try {
            const formData = new FormData();
            formData.append("id_tipo_documento", idTipoStr);
            if (doc.archivo) {
              formData.append("archivo", doc.archivo);
            }
            if (doc.fecha_documento) {
              formData.append("fecha_documento", doc.fecha_documento);
            }
            if (doc.observaciones.trim()) {
              formData.append("observaciones", doc.observaciones.trim());
            }

            const docRes = await fetch(`${API_BASE_URL}/api/usuarios/${idUsuarioCreado}/documentos`, {
              method: "POST",
              body: formData,
            });
            const docData = await docRes.json();
            if (!docRes.ok || !docData.success) {
              throw new Error(docData.message || "Error al subir documento");
            }
            subidosOk += 1;
          } catch (docError) {
            const tipoNombre =
              tiposDocumentoIngreso.find((t) => t.id_tipo_documento === Number(idTipoStr))?.nombre ||
              `Documento #${idTipoStr}`;
            erroresDocs.push(
              `${tipoNombre}: ${docError instanceof Error ? docError.message : "error al subir"}`
            );
          }
        }
      }

      if (erroresDocs.length > 0) {
        toast({
          title: "Usuario creado con observaciones en documentos",
          description: `${data.usuario.nombre} ${data.usuario.apellido} fue creado (${subidosOk} doc(s) cargados). Fallaron: ${erroresDocs.join("; ")}`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Usuario creado",
          description:
            subidosOk > 0
              ? `Usuario ${data.usuario.nombre} ${data.usuario.apellido} creado y ${subidosOk} documento(s) de ingreso cargados.`
              : `Usuario ${data.usuario.nombre} ${data.usuario.apellido} creado exitosamente`,
        });
      }

      if (irAExpedienteAlCrear && idUsuarioCreado) {
        navigate(`/dashboard/usuarios/expediente/${idUsuarioCreado}`);
        return;
      }

      // Limpiar formulario
      limpiarFormulario();
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al crear el usuario",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
      setIrAExpedienteAlCrear(false);
    }
  };

  const limpiarFormulario = () => {
    setNombre("");
    setApellido("");
    setFechaNacimiento("");
    setIdEstadoCivil("");
    setIdTipoIdentificacion("");
    setDocumento("");
    setCelular("");
    setDireccion("");
    setCorreoElectronico("");
    setPassword("");
    setDiaIngreso("");
    setIdTipoContrato("");
    setIdEps("");
    setIdArl("");
    setIdFondoPensiones("");
    setIdCajaCompensacion("");
    setNombreContacto("");
    setTelefonoContacto("");
    setRolesSeleccionados([]);
    setDocumentosIniciales({});
    setBusquedaDocumentos("");
    setCategoriaDocActiva("todas");
    setFechasAbiertas(new Set());
    setFileResetKeys({});
    setFormResetKey((k) => k + 1);
    // Limpiar búsquedas
    setBusquedaEstadoCivil("");
    setBusquedaTipoIdentificacion("");
    setBusquedaTipoContrato("");
    setBusquedaEps("");
    setBusquedaArl("");
    setBusquedaFondoPensiones("");
    setBusquedaCajaCompensacion("");
  };

  const handleRolChange = (idRol: string, checked: boolean) => {
    if (checked) {
      setRolesSeleccionados([...rolesSeleccionados, idRol]);
    } else {
      setRolesSeleccionados(rolesSeleccionados.filter((r) => r !== idRol));
    }
  };

  if (loadingCatalogos) {
    return (
      <PageContainer>
        <PageTitle title="Crear Usuarios" />
        <div className="text-center py-8">Cargando catálogos...</div>
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageTitle title="Crear Usuarios" />
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Datos Personales */}
        <FormCard title="1. Datos Personales">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre(s) *</Label>
              <Input
                id="nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ingrese el nombre"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apellido">Apellidos *</Label>
              <Input
                id="apellido"
                value={apellido}
                onChange={(e) => setApellido(e.target.value)}
                placeholder="Ingrese los apellidos"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fechaNacimiento">Fecha de Nacimiento</Label>
              <Input
                id="fechaNacimiento"
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="estadoCivil">Estado Civil</Label>
              <Select value={idEstadoCivil} onValueChange={setIdEstadoCivil}>
                <SelectTrigger id="estadoCivil">
                  <SelectValue placeholder="Seleccione estado civil" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar estado civil..."
                        value={busquedaEstadoCivil}
                        onChange={(e) => setBusquedaEstadoCivil(e.target.value)}
                        className="pl-8 h-9"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {catalogos?.estadosCiviles
                      .filter((estado) =>
                        estado.nombre.toLowerCase().includes(busquedaEstadoCivil.toLowerCase())
                      )
                      .map((estado) => (
                        <SelectItem key={estado.id_estado_civil} value={estado.id_estado_civil.toString()}>
                          {estado.nombre}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>
          </div>
        </FormCard>

        {/* 2. Identificación */}
        <FormCard title="2. Identificación">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tipoIdentificacion">Tipo de Documento *</Label>
              <Select value={idTipoIdentificacion} onValueChange={setIdTipoIdentificacion} required>
                <SelectTrigger id="tipoIdentificacion">
                  <SelectValue placeholder="Seleccione tipo de documento" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar tipo de documento..."
                        value={busquedaTipoIdentificacion}
                        onChange={(e) => setBusquedaTipoIdentificacion(e.target.value)}
                        className="pl-8 h-9"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {catalogos?.tiposIdentificacion
                      .filter((tipo) =>
                        tipo.nombre.toLowerCase().includes(busquedaTipoIdentificacion.toLowerCase())
                      )
                      .map((tipo) => (
                        <SelectItem key={tipo.id_tipo_identificacion} value={tipo.id_tipo_identificacion.toString()}>
                          {tipo.nombre}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="documento">Número de Documento *</Label>
              <Input
                id="documento"
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder="Ingrese el número de documento"
                required
              />
            </div>
          </div>
        </FormCard>

        {/* 3. Contacto y Acceso */}
        <FormCard title="3. Contacto y Acceso (Login)">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="celular">Celular</Label>
              <Input
                id="celular"
                value={celular}
                onChange={(e) => setCelular(e.target.value)}
                placeholder="Ingrese el celular"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="direccion">Dirección de Residencia</Label>
              <Input
                id="direccion"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Ingrese la dirección"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="correo">Correo Electrónico (Usuario para entrar)</Label>
              <Input
                id="correo"
                type="email"
                value={correoElectronico}
                onChange={(e) => setCorreoElectronico(e.target.value)}
                placeholder="correo@ejemplo.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña *</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingrese la contraseña"
                required
              />
            </div>
          </div>
        </FormCard>

        {/* 4. Datos del Contrato */}
        <FormCard title="4. Datos del Contrato">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="diaIngreso">Fecha de Ingreso a la Empresa</Label>
              <Input
                id="diaIngreso"
                type="date"
                value={diaIngreso}
                onChange={(e) => setDiaIngreso(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tipoContrato">Tipo de Contrato</Label>
              <Select value={idTipoContrato} onValueChange={setIdTipoContrato}>
                <SelectTrigger id="tipoContrato">
                  <SelectValue placeholder="Seleccione tipo de contrato" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar tipo de contrato..."
                        value={busquedaTipoContrato}
                        onChange={(e) => setBusquedaTipoContrato(e.target.value)}
                        className="pl-8 h-9"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {catalogos?.tiposContrato
                      .filter((tipo) =>
                        tipo.nombre.toLowerCase().includes(busquedaTipoContrato.toLowerCase())
                      )
                      .map((tipo) => (
                        <SelectItem key={tipo.id_tipo_contrato} value={tipo.id_tipo_contrato.toString()}>
                          {tipo.nombre}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>
          </div>
        </FormCard>

        {/* 5. Seguridad Social */}
        <FormCard title="5. Seguridad Social (Afiliaciones)">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="eps">EPS</Label>
              <Select value={idEps} onValueChange={setIdEps}>
                <SelectTrigger id="eps">
                  <SelectValue placeholder="Seleccione EPS" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar EPS..."
                        value={busquedaEps}
                        onChange={(e) => setBusquedaEps(e.target.value)}
                        className="pl-8 h-9"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {catalogos?.epss
                      .filter((eps) =>
                        eps.nombre.toLowerCase().includes(busquedaEps.toLowerCase())
                      )
                      .map((eps) => (
                        <SelectItem key={eps.id_eps} value={eps.id_eps.toString()}>
                          {eps.nombre}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="arl">ARL</Label>
              <Select value={idArl} onValueChange={setIdArl}>
                <SelectTrigger id="arl">
                  <SelectValue placeholder="Seleccione ARL" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar ARL..."
                        value={busquedaArl}
                        onChange={(e) => setBusquedaArl(e.target.value)}
                        className="pl-8 h-9"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {catalogos?.arls
                      .filter((arl) =>
                        arl.nombre.toLowerCase().includes(busquedaArl.toLowerCase())
                      )
                      .map((arl) => (
                        <SelectItem key={arl.id_arl} value={arl.id_arl.toString()}>
                          {arl.nombre}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="fondoPensiones">Fondo de Pensiones</Label>
              <Select value={idFondoPensiones} onValueChange={setIdFondoPensiones}>
                <SelectTrigger id="fondoPensiones">
                  <SelectValue placeholder="Seleccione fondo de pensiones" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar fondo de pensiones..."
                        value={busquedaFondoPensiones}
                        onChange={(e) => setBusquedaFondoPensiones(e.target.value)}
                        className="pl-8 h-9"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {catalogos?.fondosPensiones
                      .filter((fondo) =>
                        fondo.nombre.toLowerCase().includes(busquedaFondoPensiones.toLowerCase())
                      )
                      .map((fondo) => (
                        <SelectItem key={fondo.id_fondo_pensiones} value={fondo.id_fondo_pensiones.toString()}>
                          {fondo.nombre}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cajaCompensacion">Caja de Compensación</Label>
              <Select value={idCajaCompensacion} onValueChange={setIdCajaCompensacion}>
                <SelectTrigger id="cajaCompensacion">
                  <SelectValue placeholder="Seleccione caja de compensación" />
                </SelectTrigger>
                <SelectContent>
                  <div className="p-2 border-b">
                    <div className="relative">
                      <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                      <Input
                        placeholder="Buscar caja de compensación..."
                        value={busquedaCajaCompensacion}
                        onChange={(e) => setBusquedaCajaCompensacion(e.target.value)}
                        className="pl-8 h-9"
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                  <div className="max-h-[200px] overflow-y-auto">
                    {catalogos?.cajasCompensacion
                      .filter((caja) =>
                        caja.nombre.toLowerCase().includes(busquedaCajaCompensacion.toLowerCase())
                      )
                      .map((caja) => (
                        <SelectItem key={caja.id_caja_compensacion} value={caja.id_caja_compensacion.toString()}>
                          {caja.nombre}
                        </SelectItem>
                      ))}
                  </div>
                </SelectContent>
              </Select>
            </div>
          </div>
        </FormCard>

        {/* 6. Contacto de Emergencia */}
        <FormCard title="6. Contacto de Emergencia">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nombreContacto">Nombre del Contacto</Label>
              <Input
                id="nombreContacto"
                value={nombreContacto}
                onChange={(e) => setNombreContacto(e.target.value)}
                placeholder="Ingrese el nombre del contacto"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="telefonoContacto">Teléfono del Contacto</Label>
              <Input
                id="telefonoContacto"
                value={telefonoContacto}
                onChange={(e) => setTelefonoContacto(e.target.value)}
                placeholder="Ingrese el teléfono del contacto"
              />
            </div>
          </div>
        </FormCard>

        {/* Rol */}
        <FormCard title="7. Rol(es)">
          <div className="space-y-4">
            {catalogos?.roles.map((rol) => (
              <div key={rol.id_rol} className="flex items-center space-x-2">
                <Checkbox
                  id={`rol-${rol.id_rol}`}
                  checked={rolesSeleccionados.includes(rol.id_rol.toString())}
                  onCheckedChange={(checked) => handleRolChange(rol.id_rol.toString(), checked as boolean)}
                />
                <Label htmlFor={`rol-${rol.id_rol}`} className="cursor-pointer">
                  {rol.nombre}
                </Label>
              </div>
            ))}
          </div>
        </FormCard>

        {/* 8. Documentos de Ingreso (Opcional) */}
        <FormCard title="8. Documentos de Ingreso (Opcional)">
          <div className="space-y-4">
            {/* Banner informativo + botón desplegar/contraer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-muted/40 border">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">
                    Adjunta ahora solo lo que ya tengas a la mano
                  </span>
                  <Badge variant={totalDocumentosListos > 0 ? "default" : "secondary"} className="text-xs">
                    {totalDocumentosListos} de {tiposDocumentoIngreso.length} listos para subir
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Ningún archivo es obligatorio al crear. Todo lo demás (y documentos periódicos como cesantías o exámenes) se gestiona luego en el Expediente.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setMostrarSeccionDocs((prev) => !prev)}
                className="shrink-0"
              >
                {mostrarSeccionDocs ? (
                  <>
                    Ocultar lista <ChevronUp className="h-4 w-4 ml-1" />
                  </>
                ) : (
                  <>
                    Mostrar documentos <ChevronDown className="h-4 w-4 ml-1" />
                  </>
                )}
              </Button>
            </div>

            {mostrarSeccionDocs && (
              <>
                {/* Filtros por categoría + buscador */}
                {(() => {
                  const gruposCompletos = agruparPorCategoria(tiposDocumentoIngreso);
                  const entidadPorCodigo: Record<string, string | undefined> = {
                    afiliacion_eps: catalogos?.epss.find((e) => e.id_eps.toString() === idEps)?.nombre,
                    afiliacion_arl: catalogos?.arls.find((a) => a.id_arl.toString() === idArl)?.nombre,
                    afiliacion_afp: catalogos?.fondosPensiones.find((f) => f.id_fondo_pensiones.toString() === idFondoPensiones)?.nombre,
                    afiliacion_caja_compensacion: catalogos?.cajasCompensacion.find((c) => c.id_caja_compensacion.toString() === idCajaCompensacion)?.nombre,
                  };

                  const tiposFiltrados = tiposDocumentoIngreso.filter((tipo) => {
                    const coincideTexto = tipo.nombre
                      .toLowerCase()
                      .includes(busquedaDocumentos.toLowerCase());
                    if (!coincideTexto) return false;

                    if (categoriaDocActiva === "todas") return true;
                    if (categoriaDocActiva === "adjuntados") {
                      const d = documentosIniciales[tipo.id_tipo_documento];
                      return Boolean(d?.archivo || d?.fecha_documento || d?.observaciones?.trim());
                    }
                    return obtenerCategoriaDocumento(tipo.codigo, tipo.etapa).id === categoriaDocActiva;
                  });

                  const gruposVisibles = agruparPorCategoria(tiposFiltrados);

                  return (
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={categoriaDocActiva === "todas" ? "default" : "outline"}
                          className="h-8 text-xs"
                          onClick={() => setCategoriaDocActiva("todas")}
                        >
                          Todas ({tiposDocumentoIngreso.length})
                        </Button>
                        {gruposCompletos.map(({ categoria, items }) => (
                          <Button
                            key={categoria.id}
                            type="button"
                            size="sm"
                            variant={categoriaDocActiva === categoria.id ? "default" : "outline"}
                            className="h-8 text-xs"
                            onClick={() => setCategoriaDocActiva(categoria.id)}
                          >
                            {categoria.titulo} ({items.length})
                          </Button>
                        ))}
                        {totalDocumentosListos > 0 && (
                          <Button
                            type="button"
                            size="sm"
                            variant={categoriaDocActiva === "adjuntados" ? "default" : "secondary"}
                            className="h-8 text-xs"
                            onClick={() => setCategoriaDocActiva("adjuntados")}
                          >
                            Listos ({totalDocumentosListos})
                          </Button>
                        )}
                      </div>

                      <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder="Buscar documento (ej. cédula, EPS, examen médico, antecedentes)..."
                          value={busquedaDocumentos}
                          onChange={(e) => setBusquedaDocumentos(e.target.value)}
                          className="pl-9 pr-9"
                        />
                        {busquedaDocumentos && (
                          <button
                            type="button"
                            onClick={() => setBusquedaDocumentos("")}
                            className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {gruposVisibles.length === 0 ? (
                        <div className="py-6 text-center text-sm text-muted-foreground border rounded-lg">
                          No hay documentos que coincidan con el filtro.
                        </div>
                      ) : (
                        <div className="space-y-5">
                          {gruposVisibles.map(({ categoria, items }) => (
                            <div key={categoria.id} className="space-y-2.5">
                              <div className="flex items-center justify-between border-b pb-1.5">
                                <div>
                                  <h4 className="text-sm font-semibold">{categoria.titulo}</h4>
                                  <p className="text-xs text-muted-foreground">{categoria.descripcion}</p>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {items.map((tipo) => {
                                  const estadoDoc = documentosIniciales[tipo.id_tipo_documento];
                                  const tieneArchivo = Boolean(estadoDoc?.archivo);
                                  const tieneFecha = Boolean(estadoDoc?.fecha_documento);
                                  const tieneAlgo = tieneArchivo || tieneFecha;
                                  const mostrarInputFecha =
                                    tipo.requiere_fecha &&
                                    (tieneAlgo || fechasAbiertas.has(tipo.id_tipo_documento));
                                  const entidadSeleccionada = entidadPorCodigo[tipo.codigo];
                                  const inputId = `doc-file-${tipo.id_tipo_documento}`;

                                  return (
                                    <div
                                      key={tipo.id_tipo_documento}
                                      className={`p-3 rounded-lg border transition-all space-y-2 ${
                                        tieneArchivo
                                          ? "border-emerald-500/50 bg-emerald-500/5"
                                          : tieneFecha
                                          ? "border-primary/50 bg-primary/5"
                                          : "border-border bg-card hover:bg-muted/30"
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0 space-y-0.5">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            {tieneArchivo ? (
                                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            ) : (
                                              <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                                            )}
                                            <span className="font-medium text-sm">{tipo.nombre}</span>
                                            {entidadSeleccionada && (
                                              <Badge variant="secondary" className="text-[11px] font-normal">
                                                {entidadSeleccionada}
                                              </Badge>
                                            )}
                                          </div>
                                          {estadoDoc?.archivo && (
                                            <p
                                              className="text-xs text-emerald-700 dark:text-emerald-400 truncate pl-5"
                                              title={estadoDoc.archivo.name}
                                            >
                                              {estadoDoc.archivo.name} ({formatearTamanoArchivo(estadoDoc.archivo.size)})
                                            </p>
                                          )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          {tipo.requiere_fecha && !mostrarInputFecha && (
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              className="h-8 px-2 text-xs text-muted-foreground"
                                              title="Registrar fecha"
                                              onClick={() =>
                                                setFechasAbiertas((prev) => new Set(prev).add(tipo.id_tipo_documento))
                                              }
                                            >
                                              <Calendar className="h-3.5 w-3.5" />
                                            </Button>
                                          )}

                                          <label
                                            htmlFor={inputId}
                                            className={`inline-flex items-center justify-center rounded-md text-xs font-medium h-8 px-2.5 cursor-pointer transition-colors border ${
                                              tieneArchivo
                                                ? "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                                                : "bg-background hover:bg-accent hover:text-accent-foreground"
                                            }`}
                                          >
                                            <Upload className="h-3.5 w-3.5 mr-1" />
                                            {tieneArchivo ? "Cambiar" : "Adjuntar"}
                                            <input
                                              key={`${tipo.id_tipo_documento}-${formResetKey}-${fileResetKeys[tipo.id_tipo_documento] || 0}`}
                                              id={inputId}
                                              type="file"
                                              accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                                              className="hidden"
                                              onChange={(e) =>
                                                actualizarDocumentoInicial(tipo.id_tipo_documento, {
                                                  archivo: e.target.files?.[0] || null,
                                                })
                                              }
                                            />
                                          </label>

                                          {tieneAlgo && (
                                            <Button
                                              type="button"
                                              variant="ghost"
                                              size="sm"
                                              className="h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
                                              title="Quitar"
                                              onClick={() => {
                                                actualizarDocumentoInicial(tipo.id_tipo_documento, {
                                                  archivo: null,
                                                  fecha_documento: "",
                                                  observaciones: "",
                                                });
                                                setFechasAbiertas((prev) => {
                                                  const next = new Set(prev);
                                                  next.delete(tipo.id_tipo_documento);
                                                  return next;
                                                });
                                                setFileResetKeys((prev) => ({
                                                  ...prev,
                                                  [tipo.id_tipo_documento]: (prev[tipo.id_tipo_documento] || 0) + 1,
                                                }));
                                              }}
                                            >
                                              <X className="h-3.5 w-3.5" />
                                            </Button>
                                          )}
                                        </div>
                                      </div>

                                      {mostrarInputFecha && (
                                        <div className="flex items-center gap-2 pl-5 pt-1">
                                          <Label
                                            htmlFor={`doc-date-${tipo.id_tipo_documento}`}
                                            className="text-xs text-muted-foreground whitespace-nowrap"
                                          >
                                            Fecha:
                                          </Label>
                                          <Input
                                            id={`doc-date-${tipo.id_tipo_documento}`}
                                            type="date"
                                            className="h-7 text-xs max-w-[165px]"
                                            value={estadoDoc?.fecha_documento || ""}
                                            onChange={(e) =>
                                              actualizarDocumentoInicial(tipo.id_tipo_documento, {
                                                fecha_documento: e.target.value,
                                              })
                                            }
                                          />
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        </FormCard>

        {/* Botones de acción */}
        <div className="flex flex-wrap justify-end gap-4">
          <Button type="button" variant="outline" onClick={limpiarFormulario} disabled={loading}>
            Limpiar Formulario
          </Button>
          <Button
            type="submit"
            variant="secondary"
            disabled={loading}
            onClick={() => setIrAExpedienteAlCrear(true)}
          >
            <FolderOpen className="h-4 w-4 mr-2" />
            {loading && irAExpedienteAlCrear ? "Creando..." : "Crear y Abrir Expediente"}
          </Button>
          <Button
            type="submit"
            disabled={loading}
            onClick={() => setIrAExpedienteAlCrear(false)}
          >
            {loading && !irAExpedienteAlCrear ? "Creando Usuario..." : "Crear Usuario"}
          </Button>
        </div>
      </form>
    </PageContainer>
  );
};

export default CrearUsuarios;
