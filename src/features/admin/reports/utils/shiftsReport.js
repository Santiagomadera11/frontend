import { getPeriod } from "/src/shared/reports/reportShared";
import { balanceFromTurn } from "/src/features/sales/utils/shiftBalance";

const COLUMNS = [
  { header: "N.º", type: "number", align: "center", width: 8, pdfWidth: 11 },
  { header: "Empleado", type: "text", align: "left", width: 30, fit: true },
  { header: "Apertura", type: "text", align: "center", width: 22, pdfWidth: 36 },
  { header: "Cierre", type: "text", align: "center", width: 22, pdfWidth: 36 },
  { header: "Base", type: "money", align: "right", width: 15, pdfWidth: 23 },
  { header: "Ventas", type: "money", align: "right", width: 16, pdfWidth: 26, highlight: true },
  { header: "Transferencias", pdfHeader: "Transf.", type: "money", align: "right", width: 16, pdfWidth: 25 },
  { header: "Gastos", type: "money", align: "right", width: 15, pdfWidth: 24 },
  { header: "Efectivo esperado", pdfHeader: "Efectivo esp.", type: "money", align: "right", width: 18, pdfWidth: 28, highlight: true },
  { header: "Estado", type: "text", align: "center", width: 12, pdfWidth: 20, highlight: true },
];

const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).replace(/\s/g, " ")
    : "-";

export const buildShiftsReport = ({ shifts, startDate, endDate }) => {
  const cerrados = shifts.filter((t) => t.estado === "cerrado");
  const ventas = cerrados.reduce((sum, t) => sum + (t.totalVentas || 0), 0);
  const gastos = cerrados.reduce((sum, t) => sum + (t.totalGastos || 0), 0);
  const transferencias = cerrados.reduce((sum, t) => sum + balanceFromTurn(t).ventasTransferencias, 0);

  return {
    title: "Historial de Turnos",
    fileName: "historial_turnos",
    period: getPeriod(startDate, endDate),
    boxes: [
      { label: "INGRESOS TOTALES", value: ventas, money: true, span: [1, 2] },
      { label: "TURNOS CERRADOS", value: cerrados.length, span: [3, 4] },
      { label: "GASTOS TOTALES", value: gastos, money: true, span: [5, 7] },
      { label: "BALANCE NETO", value: ventas - gastos, money: true, span: [8, 10] },
    ],
    columns: COLUMNS,
    rows: shifts.map((t, i) => {
      const c = balanceFromTurn(t);
      return {
        values: [
          i + 1,
          t.usuarioNombre || "-",
          formatDateTime(t.fechaApertura),
          t.estado === "activo" ? "Abierto" : formatDateTime(t.fechaCierre),
          c.montoBase,
          c.totalVentas,
          c.ventasTransferencias,
          c.totalGastos,
          c.efectivoEsperado,
          t.estado === "activo" ? "Activo" : "Cerrado",
        ],
      };
    }),
    footer: { label: "TOTAL (solo turnos cerrados)", span: 5, criterion: "Cerrado", totals: { 5: ventas, 6: transferencias, 7: gastos } },
  };
};
