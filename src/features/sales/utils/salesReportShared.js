import { todayISO } from "/src/shared/utils/dateUtils";
import logoUrl from "../../../assets/icono1.png";

export const ANULADA_ID = 3;

export const sumCantidad = (rows) => (rows || []).reduce((sum, r) => sum + (r.cantidad || 0), 0);

const formatISO = (iso) => iso.split("-").reverse().join("/");

export const getPeriod = (startDate, endDate) => {
  if (startDate && endDate) return `Del ${formatISO(startDate)} al ${formatISO(endDate)}`;
  if (startDate) return `Desde el ${formatISO(startDate)}`;
  if (endDate) return `Hasta el ${formatISO(endDate)}`;
  return "Todas las fechas";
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

export const downloadBlob = (blob, extension) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `reporte_ventas_${todayISO()}.${extension}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
