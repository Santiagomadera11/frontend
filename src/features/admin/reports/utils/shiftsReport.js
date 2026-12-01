import { getPeriod } from "/src/shared/reports/reportShared";

const COLUMNS = [
  { header: "N.º", type: "number", align: "center", width: 13, pdfWidth: 13 },
  { header: "Empleado", type: "text", align: "left", width: 30, fit: true },
  { header: "Apertura", type: "text", align: "center", width: 24, pdfWidth: 40 },
  { header: "Cierre", type: "text", align: "center", width: 24, pdfWidth: 40 },
  { header: "Base", type: "money", align: "right", width: 16, pdfWidth: 26 },
  { header: "Ventas", type: "money", align: "right", width: 18, pdfWidth: 28, highlight: true },
  { header: "Gastos", type: "money", align: "right", width: 18, pdfWidth: 28 },
  { header: "Saldo en caja", type: "money", align: "right", width: 18, pdfWidth: 30, highlight: true },
  { header: "Estado", type: "text", align: "center", width: 16, pdfWidth: 24, highlight: true },
];

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/\s/g, " ")
    : "-";

export const buildShiftsReport = ({ shifts, startDate, endDate }) => {
  const cerrados = shifts.filter((t) => t.estado === "cerrado");
  const ventas = cerrados.reduce((sum, t) => sum + (t.totalVentas || 0), 0);
  const gastos = cerrados.reduce((sum, t) => sum + (t.totalGastos || 0), 0);

  return {
    title: "Historial de Turnos",
    fileName: "historial_turnos",
    period: getPeriod(startDate, endDate),
    boxes: [
      { label: "INGRESOS TOTALES", value: ventas, money: true, span: [1, 2] },
      { label: "TURNOS CERRADOS", value: cerrados.length, span: [3, 4] },
      { label: "GASTOS TOTALES", value: gastos, money: true, span: [5, 6] },
      { label: "BALANCE NETO", value: ventas - gastos, money: true, span: [7, 9] },
    ],
    columns: COLUMNS,
    rows: shifts.map((t, i) => {
      const base = t.montoBase || 0;
      const totalVentas = t.totalVentas || 0;
      const totalGastos = t.totalGastos || 0;
      return {
        values: [
          i + 1,
          t.usuarioNombre || "-",
          formatDateTime(t.fechaApertura),
          t.estado === "activo" ? "Abierto" : formatDateTime(t.fechaCierre),
          base,
          totalVentas,
          totalGastos,
          base + totalVentas - totalGastos,
          t.estado === "activo" ? "Activo" : "Cerrado",
        ],
      };
    }),
    footer: { label: "TOTAL (solo turnos cerrados)", span: 5, criterion: "Cerrado", totals: { 5: ventas, 6: gastos } },
  };
};
