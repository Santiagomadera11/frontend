const TIME_ZONE = "America/Bogota";

// El backend guarda y devuelve hora de Colombia sin zona horaria. Esta fecha muestra la hora
// actual de Colombia aunque el equipo esté configurado en otra zona.
export const nowColombia = () => new Date(new Date().toLocaleString("en-US", { timeZone: TIME_ZONE }));

export const toISODate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const todayISO = () => toISODate(nowColombia());

// "2026-11-30" sin hora se interpreta como UTC y en Colombia se vería el día anterior.
export const parseDate = (value) =>
  new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
