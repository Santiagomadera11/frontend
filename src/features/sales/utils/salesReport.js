import { getPeriod } from "/src/shared/reports/reportShared";

const ANULADA_ID = 3;

const COLUMNS = [
  { header: "Fecha", type: "date", align: "center", width: 13, pdfWidth: 21 },
  { header: "Número", type: "text", align: "left", width: 25, pdfWidth: 40 },
  { header: "Cliente", type: "text", align: "left", width: 30, fit: true },
  { header: "Documento", type: "text", align: "left", width: 17, pdfWidth: 27 },
  { header: "Método de pago", type: "text", align: "left", width: 24, pdfWidth: 36 },
  { header: "Productos", pdfHeader: "Prod.", type: "number", align: "center", width: 13, pdfWidth: 13 },
  { header: "Servicios", pdfHeader: "Serv.", type: "number", align: "center", width: 13, pdfWidth: 13 },
  { header: "Subtotal", type: "money", align: "right", width: 16, pdfWidth: 25 },
  { header: "IVA", type: "money", align: "right", width: 14, pdfWidth: 22 },
  { header: "Total", type: "money", align: "right", width: 16, pdfWidth: 26, highlight: true },
  { header: "Estado", type: "text", align: "center", width: 15, pdfWidth: 23, highlight: true },
];

const sumCantidad = (rows) => (rows || []).reduce((sum, r) => sum + (r.cantidad || 0), 0);

export const getSalesStats = (sales) => {
  const validas = sales.filter((s) => s.estadoId !== ANULADA_ID);
  const sumOf = (key) => validas.reduce((sum, s) => sum + (s[key] || 0), 0);
  return {
    total: sumOf("total"),
    subtotal: sumOf("subtotal"),
    iva: sumOf("iva"),
    count: validas.length,
    items: validas.reduce((sum, s) => sum + sumCantidad(s.detalles), 0),
  };
};

export const buildSalesReport = ({ sales, stats, startDate, endDate, period }) => {
  const servicios = sales
    .filter((s) => s.estadoId !== ANULADA_ID)
    .reduce((sum, s) => sum + sumCantidad(s.servicios), 0);

  return {
    title: "Reporte de Ventas",
    fileName: "reporte_ventas",
    period: period || getPeriod(startDate, endDate),
    boxes: [
      { label: "TOTAL VENTAS", value: stats.total, money: true, span: [1, 2] },
      { label: "SUBTOTAL", value: stats.subtotal, money: true, span: [3, 3] },
      { label: "IVA", value: stats.iva, money: true, span: [4, 5] },
      { label: "TRANSACCIONES", value: stats.count, span: [6, 8] },
      { label: "ITEMS VENDIDOS", value: stats.items, span: [9, 11] },
    ],
    columns: COLUMNS,
    rows: sales.map((s) => ({
      muted: s.estadoId === ANULADA_ID,
      values: [
        new Date(s.fechaVenta),
        String(s.numeroVenta || s.id),
        s.clienteNombre || "Consumidor Final",
        s.clienteDocumento || "-",
        s.metodoPagoNombre || "-",
        sumCantidad(s.detalles),
        sumCantidad(s.servicios),
        s.subtotal || 0,
        s.iva || 0,
        s.total || 0,
        s.estadoId === ANULADA_ID ? "Anulada" : s.estadoNombre || "Completada",
      ],
    })),
    footer: {
      label: "TOTAL (sin ventas anuladas)",
      span: 5,
      criterion: "<>Anulada",
      totals: { 5: stats.items, 6: servicios, 7: stats.subtotal, 8: stats.iva, 9: stats.total },
    },
  };
};
