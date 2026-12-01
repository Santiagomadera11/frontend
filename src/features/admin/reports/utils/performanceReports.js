import { parseDate } from "/src/shared/utils/dateUtils";
import { formatHora } from "/src/shared/reports/reportShared";

const average = (total, count) => (count > 0 ? Math.round(total / count) : 0);
const sum = (rows, key) => rows.reduce((total, r) => total + (Number(r[key]) || 0), 0);

export const buildEmployeesReport = ({ employees, metaVentas }) => {
  const ventas = sum(employees, "totalVentas");
  const gastos = sum(employees, "totalGastos");
  const turnos = sum(employees, "totalTurnos");
  const meta = metaVentas > 0 ? (ventas / metaVentas) * 100 : 0;

  return {
    title: "Desempeño de Empleados",
    fileName: "desempeno_empleados",
    period: "Turnos cerrados",
    boxes: [
      { label: "TOTAL VENTAS", value: ventas, money: true, span: [1, 2] },
      { label: "EMPLEADO ESTRELLA", value: employees[0]?.userName || "-", span: [3, 3] },
      { label: "TURNOS", value: turnos, span: [4, 4] },
      { label: "TOTAL GASTOS", value: gastos, money: true, span: [5, 5] },
      { label: "META GRUPAL", value: `${meta.toFixed(1)}%`, span: [6, 6] },
    ],
    columns: [
      { header: "Pos.", type: "number", align: "center", width: 13, pdfWidth: 20 },
      { header: "Empleado", type: "text", align: "left", width: 34, fit: true },
      { header: "Turnos", type: "number", align: "center", width: 30, pdfWidth: 35 },
      { header: "Total ventas", type: "money", align: "right", width: 24, pdfWidth: 45, highlight: true },
      { header: "Total gastos", type: "money", align: "right", width: 24, pdfWidth: 45 },
      { header: "Promedio por turno", type: "money", align: "right", width: 26, pdfWidth: 50 },
    ],
    rows: employees.map((e, i) => ({
      values: [i + 1, e.userName || "-", e.totalTurnos, e.totalVentas, e.totalGastos, average(e.totalVentas, e.totalTurnos)],
    })),
    footer: { label: "TOTAL", span: 2, totals: { 2: turnos, 3: ventas, 4: gastos } },
  };
};

export const buildDoctorsReport = ({ doctors }) => {
  const citas = sum(doctors, "totalServicios");
  const ingresos = sum(doctors, "totalIngresos");

  return {
    title: "Productividad Médica",
    fileName: "productividad_medica",
    period: "Citas pagadas",
    boxes: [
      { label: "TOTAL INGRESOS", value: ingresos, money: true, span: [1, 2] },
      { label: "CITAS REALIZADAS", value: citas, span: [3, 3] },
      { label: "MÉDICOS", value: doctors.length, span: [4, 4] },
      { label: "MÁS CITAS", value: doctors[0]?.nombreMedico || "-", span: [5, 5] },
    ],
    columns: [
      { header: "Pos.", type: "number", align: "center", width: 13, pdfWidth: 20 },
      { header: "Médico", type: "text", align: "left", width: 36, fit: true },
      { header: "Citas realizadas", type: "number", align: "center", width: 24, pdfWidth: 45 },
      { header: "Ingresos", type: "money", align: "right", width: 26, pdfWidth: 50, highlight: true },
      { header: "Promedio por cita", type: "money", align: "right", width: 34, pdfWidth: 55 },
    ],
    rows: doctors.map((m, i) => ({
      values: [i + 1, m.nombreMedico, m.totalServicios, m.totalIngresos, average(m.totalIngresos, m.totalServicios)],
    })),
    footer: { label: "TOTAL", span: 2, totals: { 2: citas, 3: ingresos } },
  };
};

export const buildDoctorHistoryReport = ({ doctorName, citas }) => {
  const estadoDe = (c) => (c.estadoNombre || "").toLowerCase();
  const pagadas = citas.filter((c) => estadoDe(c) === "pagada");
  const ingresos = sum(pagadas, "precio");
  const noAtendidas = citas.filter((c) => ["cancelada", "no asistió"].includes(estadoDe(c)));

  return {
    title: `Historial de ${doctorName}`,
    sheetName: "Historial",
    fileName: `historial_${doctorName.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "_")}`,
    period: "Todas las citas",
    boxes: [
      { label: "INGRESOS (PAGADAS)", value: ingresos, money: true, span: [1, 2] },
      { label: "TOTAL CITAS", value: citas.length, span: [3, 3] },
      { label: "PAGADAS", value: pagadas.length, span: [4, 4] },
      { label: "CANCELADAS / NO ASISTIÓ", value: noAtendidas.length, span: [5, 6] },
    ],
    columns: [
      { header: "Fecha", type: "date", align: "center", width: 13, pdfWidth: 28 },
      { header: "Hora", type: "text", align: "center", width: 13, pdfWidth: 25 },
      { header: "Paciente", type: "text", align: "left", width: 36, fit: true },
      { header: "Servicio", type: "text", align: "left", width: 28, pdfWidth: 60, fit: true },
      { header: "Precio", type: "money", align: "right", width: 18, pdfWidth: 35, highlight: true },
      { header: "Estado", type: "text", align: "center", width: 24, pdfWidth: 45, highlight: true },
    ],
    rows: citas.map((c) => ({
      muted: noAtendidas.includes(c),
      values: [
        parseDate(c.fecha.slice(0, 10)),
        formatHora(c.hora),
        c.pacienteNombre || "-",
        c.servicioNombre || "-",
        Number(c.precio) || 0,
        c.estadoNombre || "-",
      ],
    })),
    footer: { label: "INGRESOS (solo citas pagadas)", span: 4, criterion: "Pagada", totals: { 4: ingresos } },
  };
};
