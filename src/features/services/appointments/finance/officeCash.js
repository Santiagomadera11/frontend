import { parseDate } from "/src/shared/utils/dateUtils";
import { formatISO, getPeriod } from "/src/shared/reports/reportShared";

export const EXPENSE_CATEGORIES = [
  "Pago a médico",
  "Insumos médicos",
  "Arriendo",
  "Servicios públicos",
  "Equipos y mantenimiento",
  "Aseo",
  "Impuestos",
  "Otros",
];
export const DOCTOR_PAYMENT = EXPENSE_CATEGORIES[0];

const estadoDe = (cita) => (cita.estadoNombre || "").toLowerCase();
const fechaDe = (item) => (item.fecha || "").slice(0, 10);
const precioDe = (cita) => Number(cita.precio) || 0;
const sum = (items, field) => items.reduce((acc, i) => acc + i[field], 0);

// Las citas cobradas entran y los egresos vigentes salen. Los anulados se listan, pero no suman.
const getMovements = (citas, egresos) => [
  ...citas.filter((c) => estadoDe(c) === "pagada").map((c) => ({
    key: `c${c.id}`,
    tipo: "Ingreso",
    fecha: fechaDe(c),
    hora: c.hora || "",
    concepto: c.pacienteNombre || "Paciente",
    categoria: c.servicioNombre || "Consulta",
    detalle: c.medicoNombre || "-",
    ingreso: precioDe(c),
    egreso: 0,
  })),
  ...egresos.map((e) => ({
    key: `e${e.id}`,
    tipo: "Egreso",
    fecha: fechaDe(e),
    hora: "",
    concepto: e.concepto,
    categoria: e.categoria,
    detalle: e.medicoNombre || "-",
    ingreso: 0,
    egreso: e.anulado ? 0 : Number(e.monto) || 0,
    monto: Number(e.monto) || 0,
    anulado: e.anulado,
    expense: e,
  })),
].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.hora.localeCompare(a.hora) || b.key.localeCompare(a.key));

export const getOfficeCash = ({ citas, egresos, start, end }) => {
  const inRange = (fecha) => (!start || fecha >= start) && (!end || fecha <= end);
  const all = getMovements(citas, egresos);
  const movements = all.filter((m) => inRange(m.fecha));
  const citasRango = citas.filter((c) => inRange(fechaDe(c)));
  const byStatus = (...estados) => citasRango.filter((c) => estados.includes(estadoDe(c)));
  const unpaid = byStatus("completada");
  const ingresos = sum(movements, "ingreso");
  const egresosTotal = sum(movements, "egreso");

  return {
    movements,
    ingresos,
    egresos: egresosTotal,
    saldo: ingresos - egresosTotal,
    saldoTotal: sum(all, "ingreso") - sum(all, "egreso"),
    citas: {
      total: citasRango.length,
      pagadas: byStatus("pagada").length,
      sinCobrar: unpaid.length,
      sinCobrarValor: unpaid.reduce((acc, c) => acc + precioDe(c), 0),
      pendientes: byStatus("confirmar asistencia", "confirmada", "en consulta").length,
      canceladas: byStatus("cancelada", "no asistió").length,
    },
  };
};

export const buildOfficeCashReport = ({ summary, start, end }) => ({
  title: "Caja del Consultorio",
  fileName: "caja_consultorio",
  period: start && start === end ? `Día ${formatISO(start)}` : getPeriod(start, end),
  boxes: [
    { label: "SALDO DEL PERIODO", value: summary.saldo, money: true, span: [1, 2] },
    { label: "INGRESOS POR CITAS", value: summary.ingresos, money: true, span: [3, 3] },
    { label: "EGRESOS", value: summary.egresos, money: true, span: [4, 4] },
    { label: "CITAS PAGADAS", value: summary.citas.pagadas, span: [5, 5] },
    { label: "SIN COBRAR", value: summary.citas.sinCobrarValor, money: true, span: [6, 7] },
  ],
  columns: [
    { header: "Fecha", type: "date", align: "center", width: 14, pdfWidth: 24 },
    { header: "Tipo", type: "text", align: "center", width: 18, pdfWidth: 30 },
    { header: "Paciente / Concepto", type: "text", align: "left", width: 34, fit: true },
    { header: "Servicio / Categoría", type: "text", align: "left", width: 28, pdfWidth: 48, fit: true },
    { header: "Médico", type: "text", align: "left", width: 30, pdfWidth: 48, fit: true },
    { header: "Ingreso", type: "money", align: "right", width: 20, pdfWidth: 32 },
    { header: "Egreso", type: "money", align: "right", width: 20, pdfWidth: 32 },
  ],
  rows: summary.movements.map((m) => ({
    muted: !!m.anulado,
    values: [parseDate(m.fecha), m.anulado ? "Egreso anulado" : m.tipo, m.concepto, m.categoria, m.detalle, m.ingreso, m.egreso],
  })),
  footer: { label: "TOTAL", span: 5, totals: { 5: summary.ingresos, 6: summary.egresos } },
});
