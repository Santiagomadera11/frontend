import { parseDate } from "/src/shared/utils/dateUtils";
import { formatISO, getPeriod } from "/src/shared/reports/reportShared";
import { productosMontoDe, serviciosMontoDe } from "/src/shared/utils/ventaCalculations";

const VENTA_ANULADA = 3;
const DEVOLUCION_APROBADA = 2;

const dayOf = (value) => (value || "").slice(0, 10);
const emptyDay = (fecha) => ({ fecha, cantidad: 0, ventas: 0, devoluciones: 0, gastos: 0, citas: 0 });

// Igual que en Ventas y en la caja: lo cobrado por citas se muestra aparte y no entra en el balance.
export const getDailyBalance = ({ ventas, gastos, devoluciones, startDate, endDate }) => {
  const days = new Map();
  const add = (value, update) => {
    const fecha = dayOf(value);
    if (!fecha || (startDate && fecha < startDate) || (endDate && fecha > endDate)) return;
    if (!days.has(fecha)) days.set(fecha, emptyDay(fecha));
    update(days.get(fecha));
  };

  ventas.filter((v) => v.estadoId !== VENTA_ANULADA).forEach((v) => add(v.fechaVenta, (d) => {
    const monto = productosMontoDe(v);
    if (monto > 0) d.cantidad += 1;
    d.ventas += monto;
    d.citas += serviciosMontoDe(v);
  }));
  devoluciones.filter((x) => x.estadoId === DEVOLUCION_APROBADA).forEach((x) =>
    add(x.fechaGestion || x.fechaDevolucion, (d) => { d.devoluciones += x.totalDevolucion || 0; }));
  gastos.filter((g) => !g.anulado).forEach((g) => add(g.fechaGasto, (d) => { d.gastos += g.monto || 0; }));

  return [...days.values()]
    .map((d) => ({ ...d, balance: d.ventas - d.devoluciones - d.gastos }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
};

export const getBalanceTotals = (days) =>
  days.reduce((t, d) => ({
    cantidad: t.cantidad + d.cantidad,
    ventas: t.ventas + d.ventas,
    devoluciones: t.devoluciones + d.devoluciones,
    gastos: t.gastos + d.gastos,
    citas: t.citas + d.citas,
    balance: t.balance + d.balance,
  }), { cantidad: 0, ventas: 0, devoluciones: 0, gastos: 0, citas: 0, balance: 0 });

export const buildDailyBalanceReport = ({ days, startDate, endDate }) => {
  const t = getBalanceTotals(days);
  return {
    title: "Balance Diario",
    fileName: "balance_diario",
    period: startDate && startDate === endDate ? `Día ${formatISO(startDate)}` : getPeriod(startDate, endDate),
    boxes: [
      { label: "BALANCE", value: t.balance, money: true, span: [1, 2] },
      { label: "VENTAS", value: t.ventas, money: true, span: [3, 3] },
      { label: "DEVOLUCIONES", value: t.devoluciones, money: true, span: [4, 4] },
      { label: "GASTOS", value: t.gastos, money: true, span: [5, 5] },
      { label: "CITAS (APARTE)", value: t.citas, money: true, span: [6, 7] },
    ],
    columns: [
      { header: "Día", type: "date", align: "center", width: 16, pdfWidth: 32 },
      { header: "N.º de ventas", type: "number", align: "center", width: 18, pdfWidth: 35 },
      { header: "Ventas", type: "money", align: "right", width: 24 },
      { header: "Devoluciones", type: "money", align: "right", width: 22 },
      { header: "Gastos", type: "money", align: "right", width: 22 },
      { header: "Balance", type: "money", align: "right", width: 24, highlight: true },
      { header: "Citas (aparte)", type: "money", align: "right", width: 22 },
    ],
    rows: days.map((d) => ({
      values: [parseDate(d.fecha), d.cantidad, d.ventas, d.devoluciones, d.gastos, d.balance, d.citas],
    })),
    footer: {
      label: "TOTAL",
      span: 1,
      totals: { 1: t.cantidad, 2: t.ventas, 3: t.devoluciones, 4: t.gastos, 5: t.balance, 6: t.citas },
    },
  };
};
