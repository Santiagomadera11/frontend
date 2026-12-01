import { parseDate } from "/src/shared/utils/dateUtils";
import { formatISO, getPeriod } from "/src/shared/reports/reportShared";

const COLUMNS = [
  { header: "Fecha", type: "date", align: "center", width: 13, pdfWidth: 21 },
  { header: "Hora", type: "text", align: "center", width: 12, pdfWidth: 19 },
  { header: "Paciente", type: "text", align: "left", width: 30, fit: true },
  { header: "Documento", type: "text", align: "left", width: 16, pdfWidth: 26 },
  { header: "Teléfono", type: "text", align: "left", width: 16, pdfWidth: 25 },
  { header: "Médico", type: "text", align: "left", width: 30, pdfWidth: 46, fit: true },
  { header: "Servicio", type: "text", align: "left", width: 26, pdfWidth: 34, fit: true },
  { header: "Precio", type: "money", align: "right", width: 16, pdfWidth: 25, highlight: true },
  { header: "Estado", type: "text", align: "center", width: 22, pdfWidth: 37, highlight: true },
];

const PRIMERA_FECHA = "2000-01-01";
const ULTIMA_FECHA = "2100-12-31";
export const ALL_DATES = { start: PRIMERA_FECHA, end: ULTIMA_FECHA };

const estadoDe = (cita) => (cita.estadoNombre || "").toLowerCase();

const formatHora = (hora) => {
  if (!hora) return "-";
  const [h, m] = hora.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

const getRangeLabel = ({ start, end }, searchTerm) => {
  const period = start === PRIMERA_FECHA && end === ULTIMA_FECHA
    ? "Todas las fechas"
    : start && start === end ? `Citas del ${formatISO(start)}` : getPeriod(start, end);
  return searchTerm ? `${period}  ·  Búsqueda: "${searchTerm}"` : period;
};

export const buildAppointmentsReport = ({ appointments, range, searchTerm = "" }) => {
  const citas = [...appointments].sort((a, b) =>
    `${a.fecha.slice(0, 10)}${a.hora || ""}`.localeCompare(`${b.fecha.slice(0, 10)}${b.hora || ""}`));
  const count = (...estados) => citas.filter((c) => estados.includes(estadoDe(c))).length;
  const ingresos = citas.filter((c) => estadoDe(c) === "pagada").reduce((sum, c) => sum + (Number(c.precio) || 0), 0);

  return {
    title: "Reporte de Citas",
    fileName: "reporte_citas",
    period: getRangeLabel(range, searchTerm.trim()),
    boxes: [
      { label: "INGRESOS (PAGADAS)", value: ingresos, money: true, span: [1, 2] },
      { label: "TOTAL CITAS", value: citas.length, span: [3, 3] },
      { label: "PAGADAS", value: count("pagada"), span: [4, 5] },
      { label: "COMPLETADAS", value: count("completada"), span: [6, 6] },
      { label: "POR CONFIRMAR", value: count("confirmar asistencia"), span: [7, 7] },
      { label: "CANCELADAS / NO ASISTIÓ", value: count("cancelada", "no asistió"), span: [8, 9] },
    ],
    columns: COLUMNS,
    rows: citas.map((c) => ({
      muted: ["cancelada", "no asistió"].includes(estadoDe(c)),
      values: [
        parseDate(c.fecha.slice(0, 10)),
        formatHora(c.hora),
        c.pacienteNombre || "-",
        c.pacienteDocumento || "-",
        c.pacienteTelefono || "-",
        c.medicoNombre || "-",
        c.servicioNombre || "-",
        Number(c.precio) || 0,
        c.estadoNombre || "-",
      ],
    })),
    footer: { label: "INGRESOS (solo citas pagadas)", span: 7, criterion: "Pagada", totals: { 7: ingresos } },
  };
};
