/**
 * Fábricas de datos de prueba (fixtures) para mantener la fase Arrange
 * limpia, explícita y libre de datos reales de producción.
 */

function buildFacturaInput(overrides = {}) {
	return {
		id_usuarios: 1,
		fecha_creacion: "2026-12-12",
		id_proveedor: 10,
		numeroFacturaLetras: "FE",
		numeroFacturaNumeros: "10045",
		total_subtotal: 100000,
		total_descuento: 10000,
		total_iva: 17100,
		total_retencion: 2250,
		total_factura: 104850,
		observaciones: "Compra de prueba",
		detalles: [
			{
				id_bodega: 1,
				id_producto: 50,
				cantidad: 10,
				precio_unitario: 10000,
				descuento: 10000,
				subtotal: 90000,
				id_iva: 1,
				iva_valor: 17100,
				id_retefuente: 1,
				retefuente_valor: 2250,
				valor_total: 104850,
			},
		],
		...overrides,
	};
}

function buildSalidaInput(overrides = {}) {
	return {
		id_usuario: 1,
		fecha_creacion: "2026-12-12",
		id_cliente: 20,
		total_subtotal: 50000,
		total_descuento: 0,
		total_iva: 9500,
		total_retencion: 0,
		total_factura: 59500,
		observaciones: "Venta de prueba",
		detalles: [
			{
				id_bodega: 1,
				id_producto: 50,
				cantidad: 5,
				precio_unitario: 10000,
				descuento: 0,
				subtotal: 50000,
				id_iva: 1,
				iva_valor: 9500,
				id_retefuente: null,
				retefuente_valor: 0,
				valor_total: 59500,
			},
		],
		...overrides,
	};
}

function buildNominaInput(overrides = {}) {
	return {
		id_usuario_trabajador: 5,
		id_usuario_creador: 1,
		periodo_inicio: "2026-12-01",
		periodo_fin: "2026-12-15",
		fecha_nomina: "2026-12-15",
		id_estado: 24,
		dias_trabajados: 15,
		observaciones: "Quincena 1 diciembre",
		detalles_horas: [
			{ id_tipo_hora: 1, cantidad_horas: 80, valor_hora: 10000 },
			{ id_tipo_hora: 2, cantidad_horas: 10, valor_hora: 12500 },
		],
		detalles_deducciones: [
			{ id_tipo_deduccion: 1, valor_deduccion: 50000, observaciones: "Salud" },
			{ id_tipo_deduccion: 2, valor_deduccion: 50000, observaciones: "Pensión" },
		],
		...overrides,
	};
}

function buildProduccionInput(overrides = {}) {
	return {
		id_producto: 12,
		id_maquina: 3,
		id_usuario: 7,
		id_turno: 1,
		fecha_hora: "2026-12-12T10:30:00.000Z",
		medidas: [
			{ id_medida: 5, cantidad: 125.5 },
			{ id_medida: 2, cantidad: 300 },
		],
		...overrides,
	};
}

function buildUsuarioAlertasRow(overrides = {}) {
	return {
		id_usuarios: 1,
		documento: "1000000001",
		nombre: "Ana",
		apellido: "Pérez",
		firma_contrato: true,
		firma_reglamento_interno_trabajo: true,
		firma_elementos_proteccion: true,
		induccion_sst: true,
		induccion_puesto_trabajo: true,
		afiliacion_a_beneficiarios: true,
		...overrides,
	};
}

module.exports = {
	buildFacturaInput,
	buildSalidaInput,
	buildNominaInput,
	buildProduccionInput,
	buildUsuarioAlertasRow,
};
