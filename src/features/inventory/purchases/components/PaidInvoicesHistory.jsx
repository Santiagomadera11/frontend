import React, { useState } from "react";
import { Eye, Receipt, Search } from "lucide-react";
import { Pagination } from "../../../../shared/ui/Pagination";
import { formatISODate, getPaidInvoices } from "../utils/invoiceStatus";

const ITEMS_PER_PAGE = 10;
const BADGE = "px-2 py-0.5 rounded text-[11px] font-bold border whitespace-nowrap";

const fmt = (v) => `$${Number(v || 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;

const getPaymentBadge = (compra) => {
  if ((compra.estadoNombre || "").toLowerCase() === "cancelada")
    return <span className={`${BADGE} bg-gray-50 text-gray-600 border-gray-200`}>Compra cancelada</span>;
  if (!compra.fechaVencimientoFactura)
    return <span className={`${BADGE} bg-blue-50 text-blue-700 border-blue-200`}>De contado</span>;
  if (compra.fechaPago > compra.fechaVencimientoFactura)
    return <span className={`${BADGE} bg-red-50 text-red-700 border-red-200`}>Pagada tarde</span>;
  return <span className={`${BADGE} bg-emerald-50 text-emerald-700 border-emerald-200`}>A tiempo</span>;
};

export const PaidInvoicesHistory = ({ tabs, compras, loading, theme, accentColor, canEdit, onView, onEditInvoice }) => {
  const [search, setSearch] = useState("");
  const [month, setMonth] = useState("");
  const [page, setPage] = useState(1);

  const text = search.trim().toLowerCase();
  const invoices = getPaidInvoices(compras).filter((c) =>
    (!month || c.fechaPago.startsWith(month)) &&
    [c.numeroFactura, c.numeroCompra, c.proveedorNombre].some((v) => (v || "").toLowerCase().includes(text))
  );
  const total = invoices.reduce((sum, c) => sum + Number(c.total || 0), 0);
  const totalPages = Math.ceil(invoices.length / ITEMS_PER_PAGE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const currentItems = invoices.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);
  const inputClass = `py-1.5 rounded-md border border-gray-300 focus:outline-none ${theme.focus} text-sm bg-white`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 mb-3 flex-shrink-0">
        {tabs}
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
          <input type="text" placeholder="Buscar factura o proveedor..." className={`w-full pl-9 pr-3 ${inputClass}`}
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-500 whitespace-nowrap">
          Mes de pago
          <input type="month" className={`w-40 px-2 ${inputClass}`}
            value={month} onChange={(e) => { setMonth(e.target.value); setPage(1); }} />
        </label>
        <div className={`px-3 py-1.5 rounded-md whitespace-nowrap border ${theme.light} ${theme.border}`}>
          <span className="text-xs text-gray-500">Pagado ({invoices.length}): </span>
          <span className={`text-sm font-bold tabular-nums ${theme.text}`}>{fmt(total)}</span>
        </div>
      </div>

      <div className="flex-1 min-h-[240px] bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse">
            <thead className={`${theme.main} text-white sticky top-0 z-10`}>
              <tr>
                {["Factura", "Compra", "Proveedor", "Vencía", "Pagada el", "Pago", "Total", "Acciones"].map((h) => (
                  <th key={h} className={`py-2 px-2.5 text-[11px] font-bold uppercase tracking-wider ${h === "Total" ? "text-right" : h === "Acciones" ? "text-center" : ""}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={8} className="py-8 text-center text-gray-400 text-xs">Cargando facturas...</td></tr>
              ) : currentItems.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-gray-400 text-xs">
                  {text || month ? "Ninguna factura pagada coincide con la búsqueda." : "Aún no hay facturas pagadas."}
                </td></tr>
              ) : (
                currentItems.map((compra) => (
                  <tr key={compra.id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-1.5 px-2.5 text-xs 2xl:text-sm font-bold text-gray-900 whitespace-nowrap">{compra.numeroFactura || "Sin número"}</td>
                    <td className="py-1.5 px-2.5 text-xs 2xl:text-sm text-gray-600 whitespace-nowrap">{compra.numeroCompra}</td>
                    <td className="py-1.5 px-2.5 text-xs 2xl:text-sm font-medium text-gray-700"><span className="block truncate max-w-[200px]" title={compra.proveedorNombre}>{compra.proveedorNombre}</span></td>
                    <td className="py-1.5 px-2.5 text-xs 2xl:text-sm text-gray-500">{formatISODate(compra.fechaVencimientoFactura)}</td>
                    <td className="py-1.5 px-2.5 text-xs 2xl:text-sm font-medium text-gray-700">{formatISODate(compra.fechaPago)}</td>
                    <td className="py-1.5 px-2.5">{getPaymentBadge(compra)}</td>
                    <td className={`py-1.5 px-2.5 text-xs 2xl:text-sm font-bold text-right tabular-nums ${theme.text}`}>{fmt(compra.total)}</td>
                    <td className="py-1.5 px-2.5">
                      <div className="flex items-center justify-center gap-0.5">
                        <button onClick={() => onView(compra)} className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 transition-colors" title="Ver detalle"><Eye size={16} /></button>
                        {canEdit && (compra.estadoNombre || "").toLowerCase() !== "cancelada" && (
                          <button onClick={() => onEditInvoice(compra)} className="p-1.5 rounded-md text-purple-600 hover:bg-purple-50 transition-colors" title="Corregir factura o pago"><Receipt size={16} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage}
          totalItems={invoices.length} itemsPerPage={ITEMS_PER_PAGE} accentColor={accentColor} />
      </div>
    </>
  );
};
