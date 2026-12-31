/**
 * Catálogo jerárquico maestro de permisos de Acquapack ERP (Niveles de Acceso).
 *
 * Niveles:
 *   1 = Módulo principal (Inicio, Gestión Humana, Producción, Inventario y Productos, etc.)
 *   2 = Submódulo o pantalla directa del módulo
 *   3 = Pantalla hoja o acción específica dentro de un submódulo
 */

const PERMISOS_CATALOGO = [
	// ==================== 1. INICIO ====================
	{
		codigo: "inicio",
		codigo_padre: null,
		nivel: 1,
		nombre: "Inicio (Panel de Control)",
		descripcion: "Acceso al tablero principal con KPIs y gráficas de las áreas autorizadas al rol.",
		ruta: "/dashboard",
		orden: 10,
	},

	// ==================== 2. GESTIÓN HUMANA ====================
	{
		codigo: "gestion_humana",
		codigo_padre: null,
		nivel: 1,
		nombre: "Gestión Humana",
		descripcion: "Módulo de talento humano, usuarios, expedientes, nómina y niveles de acceso.",
		ruta: null,
		orden: 100,
	},
	{
		codigo: "gestion_humana.usuarios",
		codigo_padre: "gestion_humana",
		nivel: 2,
		nombre: "Usuarios",
		descripcion: "Administración de colaboradores, alertas y expedientes documentales.",
		ruta: "/dashboard/gestion-humana/usuarios",
		orden: 110,
	},
	{
		codigo: "gestion_humana.usuarios.crear",
		codigo_padre: "gestion_humana.usuarios",
		nivel: 3,
		nombre: "Crear Usuarios",
		descripcion: "Registrar nuevos colaboradores y cargar documentos iniciales de ingreso.",
		ruta: "/dashboard/usuarios/crear-usuarios",
		orden: 111,
	},
	{
		codigo: "gestion_humana.usuarios.ver",
		codigo_padre: "gestion_humana.usuarios",
		nivel: 3,
		nombre: "Ver Usuarios y Alertas",
		descripcion: "Consultar listado de empleados, fichas de detalle y alertas documentales.",
		ruta: "/dashboard/usuarios/ver-usuarios",
		orden: 112,
	},
	{
		codigo: "gestion_humana.usuarios.editar",
		codigo_padre: "gestion_humana.usuarios",
		nivel: 3,
		nombre: "Editar Usuarios y Estado",
		descripcion: "Modificar información de empleados, roles asignados y cambiar estado activo/inactivo.",
		ruta: "/dashboard/usuarios/editar-usuarios",
		orden: 113,
	},
	{
		codigo: "gestion_humana.usuarios.expediente",
		codigo_padre: "gestion_humana.usuarios",
		nivel: 3,
		nombre: "Expediente Documental",
		descripcion: "Consultar, subir, actualizar y descargar soportes del expediente.",
		ruta: "/dashboard/usuarios/expediente",
		orden: 114,
	},
	{
		codigo: "gestion_humana.usuarios.configuracion",
		codigo_padre: "gestion_humana.usuarios",
		nivel: 3,
		nombre: "Configuración de Usuarios",
		descripcion: "Administrar catálogos RRHH (ARL, EPS, contratos, roles y tipos de documento).",
		ruta: "/dashboard/usuarios/configuracion",
		orden: 115,
	},
	{
		codigo: "gestion_humana.nomina",
		codigo_padre: "gestion_humana",
		nivel: 2,
		nombre: "Nómina",
		descripcion: "Liquidación quincenal/mensual, desprendibles PDF y configuración salarial.",
		ruta: "/dashboard/gestion-humana/nomina",
		orden: 120,
	},
	{
		codigo: "gestion_humana.nomina.hacer",
		codigo_padre: "gestion_humana.nomina",
		nivel: 3,
		nombre: "Hacer Nómina",
		descripcion: "Liquidar nómina con salario base, horas/recargos, auxilio de transporte y deducciones.",
		ruta: "/dashboard/nomina/hacer-nomina",
		orden: 121,
	},
	{
		codigo: "gestion_humana.nomina.ver",
		codigo_padre: "gestion_humana.nomina",
		nivel: 3,
		nombre: "Ver Nóminas y Enviar Email",
		descripcion: "Consultar historial por quincenas, generar PDF y enviar desprendibles por correo.",
		ruta: "/dashboard/nomina/ver-nominas",
		orden: 122,
	},
	{
		codigo: "gestion_humana.nomina.configuracion",
		codigo_padre: "gestion_humana.nomina",
		nivel: 3,
		nombre: "Configuración de Nómina",
		descripcion: "Configurar tipos de hora, tipos de deducción y valor de auxilio de transporte.",
		ruta: "/dashboard/nomina/configuracion",
		orden: 123,
	},
	{
		codigo: "gestion_humana.niveles_acceso",
		codigo_padre: "gestion_humana",
		nivel: 2,
		nombre: "Niveles de Acceso",
		descripcion: "Gestionar interruptores de permisos por rol y visualizar/asignar usuarios en cada rol.",
		ruta: "/dashboard/gestion-humana/niveles-de-acceso",
		orden: 130,
	},
	{
		codigo: "gestion_humana.ausentismo",
		codigo_padre: "gestion_humana",
		nivel: 2,
		nombre: "Ausentismo",
		descripcion: "Registro autogestionable de ausentismos, consulta histórica y configuración de motivos.",
		ruta: "/dashboard/gestion-humana/ausentismo",
		orden: 140,
	},
	{
		codigo: "gestion_humana.ausentismo.registrar",
		codigo_padre: "gestion_humana.ausentismo",
		nivel: 3,
		nombre: "Registrar Ausentismo",
		descripcion: "Formulario autogestionable para reportar ausencias propias con fechas, motivo, observaciones y soportes PDF.",
		ruta: "/dashboard/ausentismo/registrar",
		orden: 141,
	},
	{
		codigo: "gestion_humana.ausentismo.ver",
		codigo_padre: "gestion_humana.ausentismo",
		nivel: 3,
		nombre: "Ver Ausentismos",
		descripcion: "Consultar y filtrar registros de ausentismo del personal y descargar sus soportes PDF.",
		ruta: "/dashboard/ausentismo/ver",
		orden: 142,
	},
	{
		codigo: "gestion_humana.ausentismo.configuracion",
		codigo_padre: "gestion_humana.ausentismo",
		nivel: 3,
		nombre: "Configuración de Ausentismos",
		descripcion: "Administrar el catálogo de motivos de ausentismo (agregar, editar y activar/desactivar).",
		ruta: "/dashboard/ausentismo/configuracion",
		orden: 143,
	},
	{
		codigo: "gestion_humana.sst",
		codigo_padre: "gestion_humana",
		nivel: 2,
		nombre: "SST",
		descripcion: "Seguridad y Salud en el Trabajo (En construcción).",
		ruta: "/dashboard/gestion-humana/sst",
		orden: 150,
	},
	{
		codigo: "gestion_humana.bienestar",
		codigo_padre: "gestion_humana",
		nivel: 2,
		nombre: "Bienestar",
		descripcion: "Programas de bienestar laboral y clima organizacional (En construcción).",
		ruta: "/dashboard/gestion-humana/bienestar",
		orden: 160,
	},
	{
		codigo: "gestion_humana.contratacion",
		codigo_padre: "gestion_humana",
		nivel: 2,
		nombre: "Contratación",
		descripcion: "Procesos de selección, vinculación e incorporación (En construcción).",
		ruta: "/dashboard/gestion-humana/contratacion",
		orden: 170,
	},

	// ==================== 3. PRODUCCIÓN ====================
	{
		codigo: "produccion",
		codigo_padre: null,
		nivel: 1,
		nombre: "Producción",
		descripcion: "Operación en piso de planta, registro de paros, supervisión e informes.",
		ruta: null,
		orden: 200,
	},
	{
		codigo: "produccion.agregar",
		codigo_padre: "produccion",
		nivel: 2,
		nombre: "Agregar Producción",
		descripcion: "Registro táctil de producción por máquina/turno e impresión de etiquetas.",
		ruta: "/dashboard/produccion/agregar",
		orden: 210,
	},
	{
		codigo: "produccion.paro_maquina",
		codigo_padre: "produccion",
		nivel: 2,
		nombre: "Agregar Paro de Máquina",
		descripcion: "Reporte operativo de tiempos muertos y paros de máquina.",
		ruta: "/dashboard/produccion/paro-maquina",
		orden: 220,
	},
	{
		codigo: "produccion.ver",
		codigo_padre: "produccion",
		nivel: 2,
		nombre: "Ver Producción",
		descripcion: "Consulta filtrada de registros de producción, totales y jornadas.",
		ruta: "/dashboard/produccion/ver",
		orden: 230,
	},
	{
		codigo: "produccion.informes",
		codigo_padre: "produccion",
		nivel: 2,
		nombre: "Informes de Producción",
		descripcion: "Informes consolidados por referencia y exportación a CSV.",
		ruta: "/dashboard/produccion/informes",
		orden: 240,
	},
	{
		codigo: "produccion.ver_paros",
		codigo_padre: "produccion",
		nivel: 2,
		nombre: "Ver Paros",
		descripcion: "Consulta histórica y filtrado de paros de máquina.",
		ruta: "/dashboard/produccion/ver-paros",
		orden: 250,
	},
	{
		codigo: "produccion.corregir",
		codigo_padre: "produccion",
		nivel: 2,
		nombre: "Corregir Producción",
		descripcion: "Edición y ajuste administrativo de registros de producción.",
		ruta: "/dashboard/produccion/corregir",
		orden: 260,
	},
	{
		codigo: "produccion.configuracion",
		codigo_padre: "produccion",
		nivel: 2,
		nombre: "Configuración de Producción",
		descripcion: "Administración del catálogo de tipos de máquina y máquinas.",
		ruta: "/dashboard/produccion/configuracion",
		orden: 270,
	},

	// ==================== 4. INVENTARIO Y PRODUCTOS ====================
	{
		codigo: "inventario",
		codigo_padre: null,
		nivel: 1,
		nombre: "Inventario y Productos",
		descripcion: "Catálogo de productos, bodegas, kardex, traslados, costos y conteo físico.",
		ruta: null,
		orden: 300,
	},
	{
		codigo: "inventario.productos",
		codigo_padre: "inventario",
		nivel: 2,
		nombre: "Productos",
		descripcion: "Gestión integral del catálogo de productos y etiquetas de códigos de barras.",
		ruta: "/dashboard/inventario/productos",
		orden: 310,
	},
	{
		codigo: "inventario.productos.catalogo",
		codigo_padre: "inventario.productos",
		nivel: 3,
		nombre: "Catálogo General",
		descripcion: "Consulta paginada y filtrado de productos activos.",
		ruta: "/dashboard/productos/catalogo-general",
		orden: 311,
	},
	{
		codigo: "inventario.productos.crear_editar",
		codigo_padre: "inventario.productos",
		nivel: 3,
		nombre: "Crear / Editar Productos",
		descripcion: "Alta, modificación de fichas técnicas y archivado de productos.",
		ruta: "/dashboard/productos/crear-editar",
		orden: 312,
	},
	{
		codigo: "inventario.productos.archivados",
		codigo_padre: "inventario.productos",
		nivel: 3,
		nombre: "Ver Productos Archivados",
		descripcion: "Consulta y reactivación de productos inactivos/archivados.",
		ruta: "/dashboard/productos/archivados",
		orden: 313,
	},
	{
		codigo: "inventario.productos.configuracion",
		codigo_padre: "inventario.productos",
		nivel: 3,
		nombre: "Configuración de Productos",
		descripcion: "Administrar grupos, familias y unidades de medida.",
		ruta: "/dashboard/productos/configuracion",
		orden: 314,
	},
	{
		codigo: "inventario.productos.etiquetas",
		codigo_padre: "inventario.productos",
		nivel: 3,
		nombre: "Etiqueta y Códigos",
		descripcion: "Generación e impresión PDF de etiquetas con códigos de barras Code128.",
		ruta: "/dashboard/productos/etiqueta-codigos",
		orden: 315,
	},
	{
		codigo: "inventario.bodegas",
		codigo_padre: "inventario",
		nivel: 2,
		nombre: "Bodegas",
		descripcion: "Existencias multi-bodega, movimientos Kardex, traslados y ajustes.",
		ruta: "/dashboard/inventario/bodegas",
		orden: 320,
	},
	{
		codigo: "inventario.bodegas.ver_inventario",
		codigo_padre: "inventario.bodegas",
		nivel: 3,
		nombre: "Ver Inventario (Bodegas)",
		descripcion: "Consulta de stock agrupado por bodega e historial de movimientos Kardex.",
		ruta: "/dashboard/inventario/ver-inventario",
		orden: 321,
	},
	{
		codigo: "inventario.bodegas.traslados",
		codigo_padre: "inventario.bodegas",
		nivel: 3,
		nombre: "Traslados entre Bodegas",
		descripcion: "Movimiento de lotes de inventario entre bodega origen y destino.",
		ruta: "/dashboard/inventario/traslados-bodegas",
		orden: 322,
	},
	{
		codigo: "inventario.bodegas.gestionar",
		codigo_padre: "inventario.bodegas",
		nivel: 3,
		nombre: "Gestionar Bodegas",
		descripcion: "Crear, editar y cambiar estado de bodegas.",
		ruta: "/dashboard/inventario/gestionar-bodegas",
		orden: 323,
	},
	{
		codigo: "inventario.bodegas.ajustes",
		codigo_padre: "inventario.bodegas",
		nivel: 3,
		nombre: "Ajuste de Inventario",
		descripcion: "Registrar ajustes manuales de aumento o salida de inventario.",
		ruta: "/dashboard/inventario/ajuste-inventario",
		orden: 324,
	},
	{
		codigo: "inventario.costos",
		codigo_padre: "inventario",
		nivel: 2,
		nombre: "Ver Costos por Productos",
		descripcion: "Consulta de costos unitarios y valorización de existencias.",
		ruta: "/dashboard/costos/ver-costos",
		orden: 330,
	},
	{
		codigo: "inventario.conteo",
		codigo_padre: "inventario",
		nivel: 2,
		nombre: "Conteo Fin de Año",
		descripcion: "Módulo aislado para toma física de inventario y exportación Excel.",
		ruta: "/dashboard/inventario/conteo",
		orden: 340,
	},
	{
		codigo: "inventario.conteo.contar",
		codigo_padre: "inventario.conteo",
		nivel: 3,
		nombre: "Contar Inventario",
		descripcion: "Registrar conteos físicos por código o nombre de producto.",
		ruta: "/dashboard/conteo/contar",
		orden: 341,
	},
	{
		codigo: "inventario.conteo.corregir",
		codigo_padre: "inventario.conteo",
		nivel: 3,
		nombre: "Corregir Conteo (Restar)",
		descripcion: "Registrar correcciones negativas sobre productos contados.",
		ruta: "/dashboard/conteo/corregir",
		orden: 342,
	},
	{
		codigo: "inventario.conteo.resultados",
		codigo_padre: "inventario.conteo",
		nivel: 3,
		nombre: "Resultados y Excel",
		descripcion: "Consolidado del conteo, importación/exportación Excel y configuración de switches.",
		ruta: "/dashboard/conteo/resultados",
		orden: 343,
	},

	// ==================== 5. COMPRAS ====================
	{
		codigo: "compras",
		codigo_padre: null,
		nivel: 1,
		nombre: "Compras",
		descripcion: "Facturas de compra, proveedores y costos por proveedor.",
		ruta: null,
		orden: 400,
	},
	{
		codigo: "compras.ingresar_factura",
		codigo_padre: "compras",
		nivel: 2,
		nombre: "Ingresar Factura",
		descripcion: "Registrar facturas de compra con entrada a lotes de inventario y kardex.",
		ruta: "/dashboard/compras/ingresar-factura",
		orden: 410,
	},
	{
		codigo: "compras.ver_factura",
		codigo_padre: "compras",
		nivel: 2,
		nombre: "Ver Factura",
		descripcion: "Consultar historial y detalle de facturas de compra.",
		ruta: "/dashboard/compras/ver-factura",
		orden: 420,
	},
	{
		codigo: "compras.gestionar_proveedores",
		codigo_padre: "compras",
		nivel: 2,
		nombre: "Gestionar Proveedores",
		descripcion: "Crear, consultar y editar proveedores con validación DIAN.",
		ruta: "/dashboard/compras/gestionar-proveedores",
		orden: 430,
	},
	{
		codigo: "compras.configuracion_proveedores",
		codigo_padre: "compras",
		nivel: 2,
		nombre: "Configuración de Proveedores",
		descripcion: "Administrar catálogos tributarios y ciudades de proveedores.",
		ruta: "/dashboard/compras/configuracion-proveedores",
		orden: 440,
	},
	{
		codigo: "compras.productos_x_proveedor",
		codigo_padre: "compras",
		nivel: 2,
		nombre: "Productos x Proveedor",
		descripcion: "Consultar costos históricos de productos asociados a cada proveedor.",
		ruta: "/dashboard/compras/productos-x-proveedor",
		orden: 450,
	},

	// ==================== 6. VENTAS ====================
	{
		codigo: "ventas",
		codigo_padre: null,
		nivel: 1,
		nombre: "Ventas",
		descripcion: "Salidas/ventas de mercancía y directorio comercial de clientes.",
		ruta: null,
		orden: 500,
	},
	{
		codigo: "ventas.venta_producto",
		codigo_padre: "ventas",
		nivel: 2,
		nombre: "Venta de Producto",
		descripcion: "Registrar ventas/salidas de productos por bodega y cálculo fiscal.",
		ruta: "/dashboard/ventas/venta-producto",
		orden: 510,
	},
	{
		codigo: "ventas.ver_ventas",
		codigo_padre: "ventas",
		nivel: 2,
		nombre: "Ver Ventas",
		descripcion: "Consultar listado histórico y detalle de ventas realizadas.",
		ruta: "/dashboard/ventas/ver-ventas",
		orden: 520,
	},
	{
		codigo: "ventas.gestionar_clientes",
		codigo_padre: "ventas",
		nivel: 2,
		nombre: "Gestionar Clientes",
		descripcion: "Crear, consultar y editar clientes y sus representantes legales.",
		ruta: "/dashboard/clientes/gestionar-clientes",
		orden: 530,
	},
	{
		codigo: "ventas.configuracion_clientes",
		codigo_padre: "ventas",
		nivel: 2,
		nombre: "Configuración de Clientes",
		descripcion: "Administrar catálogos fiscales y ciudades para clientes.",
		ruta: "/dashboard/clientes/configuracion-clientes",
		orden: 540,
	},

	// ==================== 7. CAJAS ====================
	{
		codigo: "cajas",
		codigo_padre: null,
		nivel: 1,
		nombre: "Cajas",
		descripcion: "Control de cajas registradoras, ingresos, egresos e historial de saldos.",
		ruta: null,
		orden: 600,
	},
	{
		codigo: "cajas.ver",
		codigo_padre: "cajas",
		nivel: 2,
		nombre: "Ver Cajas",
		descripcion: "Consultar saldos actuales e historial detallado de movimientos por caja.",
		ruta: "/dashboard/cajas/ver-cajas",
		orden: 610,
	},
	{
		codigo: "cajas.movimientos",
		codigo_padre: "cajas",
		nivel: 2,
		nombre: "Hacer Movimientos",
		descripcion: "Registrar movimientos de ingreso y egreso en cajas activas.",
		ruta: "/dashboard/cajas/hacer-movimientos",
		orden: 620,
	},
	{
		codigo: "cajas.configuracion",
		codigo_padre: "cajas",
		nivel: 2,
		nombre: "Configuración de Cajas",
		descripcion: "Crear/editar cajas, archivarlas y administrar tipos de movimiento.",
		ruta: "/dashboard/cajas/configuracion",
		orden: 630,
	},

	// ==================== 8. GESTIÓN DE TAREAS ====================
	{
		codigo: "gestion_tareas",
		codigo_padre: null,
		nivel: 1,
		nombre: "Gestión de Tareas",
		descripcion: "Tablero Kanban de asignación y seguimiento de actividades.",
		ruta: "/dashboard/gestion-tareas",
		orden: 700,
	},
	{
		codigo: "gestion_tareas.ver",
		codigo_padre: "gestion_tareas",
		nivel: 2,
		nombre: "Ver Tablero de Tareas",
		descripcion: "Consultar tareas pendientes, en proceso y terminadas por trabajador.",
		ruta: "/dashboard/gestion-tareas",
		orden: 710,
	},
	{
		codigo: "gestion_tareas.gestionar",
		codigo_padre: "gestion_tareas",
		nivel: 2,
		nombre: "Crear y Mover Tareas",
		descripcion: "Asignar nuevas tareas y cambiar su estado en el Kanban.",
		ruta: "/dashboard/gestion-tareas",
		orden: 720,
	},

	// ==================== 9. NOTAS ====================
	{
		codigo: "notas",
		codigo_padre: null,
		nivel: 1,
		nombre: "Notas",
		descripcion: "Bitácora de notas y observaciones internas por colaborador.",
		ruta: "/dashboard/notas",
		orden: 800,
	},
	{
		codigo: "notas.ver",
		codigo_padre: "notas",
		nivel: 2,
		nombre: "Ver Notas",
		descripcion: "Consultar notas internas asociadas a los usuarios.",
		ruta: "/dashboard/notas",
		orden: 810,
	},
	{
		codigo: "notas.gestionar",
		codigo_padre: "notas",
		nivel: 2,
		nombre: "Crear y Editar Notas",
		descripcion: "Registrar nuevas notas y modificarlas.",
		ruta: "/dashboard/notas",
		orden: 820,
	},

	// ==================== 10. DOCUMENTOS ====================
	{
		codigo: "documentos",
		codigo_padre: null,
		nivel: 1,
		nombre: "Documentos",
		descripcion: "Repositorio central de documentos corporativos (En construcción).",
		ruta: "/dashboard/documentos/gestionar",
		orden: 900,
	},
];

const TODOS_LOS_CODIGOS_PERMISOS = PERMISOS_CATALOGO.map((p) => p.codigo);

const CODIGOS_PERMISOS_OPERARIO_DEFAULT = [
	"gestion_humana",
	"gestion_humana.ausentismo",
	"gestion_humana.ausentismo.registrar",
	"produccion",
	"produccion.agregar",
	"produccion.paro_maquina",
	"inventario",
	"inventario.conteo",
	"inventario.conteo.contar",
	"inventario.conteo.corregir",
];

const CODIGOS_EXCLUSIVOS_SUPER_ADMIN_DEFAULT = new Set([
	"gestion_humana.usuarios.editar",
	"gestion_humana.niveles_acceso",
	"gestion_humana.ausentismo.ver",
	"gestion_humana.ausentismo.configuracion",
]);

const CODIGOS_PERMISOS_ADMIN_DEFAULT = TODOS_LOS_CODIGOS_PERMISOS.filter(
	(codigo) => !CODIGOS_EXCLUSIVOS_SUPER_ADMIN_DEFAULT.has(codigo)
);

const MAPA_CATALOGO_POR_CODIGO = new Map(
	PERMISOS_CATALOGO.map((permiso) => [permiso.codigo, permiso])
);

const HIJOS_POR_PADRE = new Map();
for (const permiso of PERMISOS_CATALOGO) {
	if (!permiso.codigo_padre) continue;
	const lista = HIJOS_POR_PADRE.get(permiso.codigo_padre) || [];
	lista.push(permiso.codigo);
	HIJOS_POR_PADRE.set(permiso.codigo_padre, lista);
}

/**
 * Normaliza una lista de códigos de permisos asegurando coherencia jerárquica:
 * - Si un permiso hijo está activo, todos sus ancestros quedan activos.
 * - Si un nodo con hijos está activo pero NINGUNO de sus hijos está activo, se desactiva
 *   para evitar contenedores vacíos sin pantallas accesibles.
 * @param {Iterable<string>} codigosEntrada
 * @returns {string[]}
 */
function normalizarCodigosPermisos(codigosEntrada) {
	const activos = new Set();
	for (const raw of codigosEntrada || []) {
		const codigo = String(raw || "").trim();
		if (MAPA_CATALOGO_POR_CODIGO.has(codigo)) {
			activos.add(codigo);
		}
	}

	// 1. Si una hoja/hijo está activa, activar sus ancestros
	for (const codigo of Array.from(activos)) {
		let actual = MAPA_CATALOGO_POR_CODIGO.get(codigo);
		while (actual?.codigo_padre) {
			activos.add(actual.codigo_padre);
			actual = MAPA_CATALOGO_POR_CODIGO.get(actual.codigo_padre);
		}
	}

	// 2. De abajo hacia arriba (nivel 3 -> 2 -> 1), desactivar padres que tienen hijos definidos en el catálogo pero 0 hijos activos
	const ordenadosDesc = [...PERMISOS_CATALOGO].sort((a, b) => b.nivel - a.nivel);
	for (const permiso of ordenadosDesc) {
		const hijos = HIJOS_POR_PADRE.get(permiso.codigo);
		if (hijos && hijos.length > 0 && activos.has(permiso.codigo)) {
			const tieneAlgunHijoActivo = hijos.some((h) => activos.has(h));
			if (!tieneAlgunHijoActivo) {
				activos.delete(permiso.codigo);
			}
		}
	}

	return PERMISOS_CATALOGO.filter((p) => activos.has(p.codigo)).map((p) => p.codigo);
}

/**
 * Construye el árbol anidado de permisos a partir de una lista plana de registros.
 * @param {Array<Object>} listaPermisos
 * @returns {Array<Object>}
 */
function construirArbolPermisos(listaPermisos = PERMISOS_CATALOGO) {
	const ordenados = [...listaPermisos].sort(
		(a, b) => (Number(a.orden) || 0) - (Number(b.orden) || 0)
	);
	const nodosPorCodigo = new Map();
	const raices = [];

	for (const item of ordenados) {
		nodosPorCodigo.set(item.codigo, {
			...item,
			children: [],
		});
	}

	for (const item of ordenados) {
		const nodo = nodosPorCodigo.get(item.codigo);
		if (item.codigo_padre && nodosPorCodigo.has(item.codigo_padre)) {
			nodosPorCodigo.get(item.codigo_padre).children.push(nodo);
		} else {
			raices.push(nodo);
		}
	}

	return raices;
}

/**
 * Determina si un nombre de rol corresponde a Super Administrador.
 * @param {string|null|undefined} nombreRol
 * @returns {boolean}
 */
function esNombreRolSuperAdmin(nombreRol) {
	const n = String(nombreRol || "").toLowerCase().trim();
	return (
		n.includes("super administrador") ||
		n.includes("superadministrador") ||
		n === "super admin"
	);
}

module.exports = {
	PERMISOS_CATALOGO,
	TODOS_LOS_CODIGOS_PERMISOS,
	CODIGOS_PERMISOS_OPERARIO_DEFAULT,
	CODIGOS_PERMISOS_ADMIN_DEFAULT,
	CODIGOS_EXCLUSIVOS_SUPER_ADMIN_DEFAULT,
	MAPA_CATALOGO_POR_CODIGO,
	HIJOS_POR_PADRE,
	normalizarCodigosPermisos,
	construirArbolPermisos,
	esNombreRolSuperAdmin,
};
