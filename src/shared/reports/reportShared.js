import { nowColombia, todayISO } from "/src/shared/utils/dateUtils";
import logoUrl from "../../assets/icono1.png";

/*
 * Estructura de un reporte (la usan excelReport y pdfReport):
 *   title, fileName, period, sheetName (opcional)
 *   boxes:   [{ label, value, money, span: [columnaInicial, columnaFinal] }]
 *   columns: [{ header, pdfHeader, type: "date" | "money" | "number" | "text", align, width, pdfWidth, fit, highlight }]
 *            La última columna es el estado si se usa footer.criterion.
 *   rows:    [{ values, muted }]
 *   footer:  { label, span, criterion (opcional), totals: { indiceColumna: valor } }
 */

export const formatISO = (iso) => iso.split("-").reverse().join("/");

export const formatHora = (hora) => {
  if (!hora) return "-";
  const [h, m] = hora.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

export const getPeriod = (startDate, endDate) => {
  if (startDate && endDate) return `Del ${formatISO(startDate)} al ${formatISO(endDate)}`;
  if (startDate) return `Desde el ${formatISO(startDate)}`;
  if (endDate) return `Hasta el ${formatISO(endDate)}`;
  return "Todas las fechas";
};

export const getSubtitle = (period) => {
  const now = nowColombia();
  const time = now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }).replace(/\s/g, " ");
  return `${period}  ·  Generado el ${now.toLocaleDateString("es-CO")} a las ${time}`;
};

export const getRoundLogo = async () => {
  const img = new Image();
  img.src = logoUrl;
  await img.decode();
  const size = 160;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.clip();
  const side = img.naturalWidth * 0.84;
  ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2 - img.naturalHeight * 0.04, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/png");
};

export const downloadBlob = (blob, fileName, extension) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${fileName}_${todayISO()}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
