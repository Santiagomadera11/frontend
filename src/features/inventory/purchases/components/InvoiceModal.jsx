import React, { useState } from "react";
import { X } from "lucide-react";
import { todayISO } from "../utils/invoiceStatus";

export const InvoiceModal = ({ compra, theme, onClose, onSave }) => {
  const [numeroFactura, setNumeroFactura] = useState(compra.numeroFactura || "");
  const [vencimiento, setVencimiento] = useState(compra.fechaVencimientoFactura || "");
  const [pagada, setPagada] = useState(!!compra.fechaPago);
  const [fechaPago, setFechaPago] = useState(compra.fechaPago || todayISO());
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!pagada && !vencimiento) { setError("Ingresa la fecha de vencimiento de la factura."); return; }
    if (pagada && !fechaPago) { setError("Ingresa la fecha de pago."); return; }
    setError("");
    setSaving(true);
    try {
      await onSave({
        numeroFactura: numeroFactura.trim() || null,
        fechaVencimientoFactura: vencimiento || null,
        fechaPago: pagada ? fechaPago : null,
      });
    } catch (err) {
      setError(err?.response?.data?.message || "Error al guardar la factura");
      setSaving(false);
    }
  };

  const inputClass = `w-full text-sm border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none ${theme.focus}`;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden">
        <div className={`${theme.light} px-6 py-4 border-b ${theme.border} flex justify-between items-center`}>
          <div>
            <h3 className="font-bold text-gray-900 text-lg">Factura</h3>
            <p className="text-xs text-gray-500">{compra.numeroCompra} · {compra.proveedorNombre} · ${Number(compra.total || 0).toLocaleString("es-CO")}</p>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700" aria-label="Cerrar"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-3">
          {error && <div className="px-3 py-2 bg-red-50 border border-red-200 rounded text-xs text-red-600 font-medium">{error}</div>}
          <label className="block text-xs font-bold text-gray-700">
            <span className="block mb-1">Número de factura</span>
            <input type="text" maxLength={50} className={inputClass} value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} />
          </label>
          <label className="block text-xs font-bold text-gray-700">
            <span className="block mb-1">Vence{pagada ? "" : " *"}</span>
            <input type="date" className={inputClass} value={vencimiento} onChange={(e) => setVencimiento(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
            <input type="checkbox" checked={pagada} onChange={(e) => setPagada(e.target.checked)} />
            Factura pagada
          </label>
          {pagada && (
            <label className="block text-xs font-bold text-gray-700">
              <span className="block mb-1">Fecha de pago *</span>
              <input type="date" className={inputClass} value={fechaPago} onChange={(e) => setFechaPago(e.target.value)} />
            </label>
          )}
        </div>
        <div className={`${theme.light} border-t ${theme.border} p-4 flex gap-2`}>
          <button onClick={onClose} className="flex-1 py-2 text-sm text-gray-500 hover:bg-gray-100 rounded-lg">Cancelar</button>
          <button onClick={handleSave} disabled={saving}
            className={`flex-1 py-2 text-sm text-white font-bold rounded-lg disabled:opacity-50 ${theme.main} ${theme.hover}`}>
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </div>
    </div>
  );
};
