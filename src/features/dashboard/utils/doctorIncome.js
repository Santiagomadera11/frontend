import { parseDate, toISODate } from "/src/shared/utils/dateUtils";

const estadoDe = (cita) => (cita.estadoNombre || "").toLowerCase();
const fechaDe = (cita) => (cita.fecha || "").slice(0, 10);
const precioDe = (cita) => Number(cita.precio) || 0;
const sumPrecios = (citas) => citas.reduce((sum, c) => sum + precioDe(c), 0);

const longDate = (iso) => parseDate(iso).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });

const addDays = (iso, days) => {
  const date = parseDate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
};

// `key` es el comienzo de la fecha de las citas que entran en cada barra.
const weekBuckets = (today) => {
  const monday = addDays(today, -((parseDate(today).getDay() + 6) % 7));
  return ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((label, i) => {
    const key = addDays(monday, i);
    return { key, label, title: longDate(key) };
  });
};

const monthBuckets = (today) => {
  const month = today.slice(0, 7);
  const [year, monthNumber] = month.split("-").map(Number);
  return Array.from({ length: new Date(year, monthNumber, 0).getDate() }, (_, i) => {
    const key = `${month}-${String(i + 1).padStart(2, "0")}`;
    return { key, label: String(i + 1), title: longDate(key) };
  });
};

const yearBuckets = (today) =>
  ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"].map((label, i) => {
    const key = `${today.slice(0, 4)}-${String(i + 1).padStart(2, "0")}`;
    return { key, label, title: parseDate(`${key}-01`).toLocaleDateString("es-CO", { month: "long", year: "numeric" }) };
  });

const PERIODS = [
  { id: "semana", label: "Esta semana", buckets: weekBuckets },
  { id: "mes", label: "Este mes", buckets: monthBuckets },
  { id: "anio", label: "Este año", buckets: yearBuckets },
];

// Ingresos por consultas cobradas. Las completadas que aún no se cobran se informan aparte.
export const getDoctorIncome = (citas, today) =>
  PERIODS.map(({ id, label, buckets }) => {
    const bars = buckets(today).map((b) => {
      const inBucket = citas.filter((c) => fechaDe(c).startsWith(b.key));
      const paid = inBucket.filter((c) => estadoDe(c) === "pagada");
      const unpaid = inBucket.filter((c) => estadoDe(c) === "completada");
      return { ...b, total: sumPrecios(paid), count: paid.length, unpaidTotal: sumPrecios(unpaid), unpaidCount: unpaid.length };
    });
    const sum = (field) => bars.reduce((acc, b) => acc + b[field], 0);
    return {
      id, label, bars,
      total: sum("total"), count: sum("count"),
      unpaidTotal: sum("unpaidTotal"), unpaidCount: sum("unpaidCount"),
    };
  });

export const getDoctors = (citas) =>
  [...new Map(citas.map((c) => [c.medicoId, c.medicoNombre || "Médico"]))]
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
