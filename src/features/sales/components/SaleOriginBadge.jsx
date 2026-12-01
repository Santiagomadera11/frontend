import React from "react";
import { Calendar, Globe, User } from "lucide-react";

const ORIGINS = {
  web: { label: "Web", icon: Globe, style: "bg-purple-50 text-purple-700 border-purple-100" },
  cita: { label: "Cita", icon: Calendar, style: "bg-violet-50 text-violet-700 border-violet-100" },
  venta: { label: "Venta", icon: User, style: "bg-blue-50 text-blue-700 border-blue-100" },
};

const getOrigin = (sale) => {
  if ((sale.origen || "").toUpperCase() === "WEB") return "web";
  const hasProductos = (sale.detalles?.length || 0) > 0;
  const hasServicios = (sale.servicios?.length || 0) > 0;
  return !hasProductos && hasServicios ? "cita" : "venta";
};

export const SaleOriginBadge = ({ sale }) => {
  const { label, icon: Icon, style } = ORIGINS[getOrigin(sale)];
  return (
    <span className={`${style} border px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 w-fit`}>
      <Icon size={10} /> {label}
    </span>
  );
};
