import React, { useEffect, useState } from "react";
import { Store, Loader2 } from "lucide-react";
import { invoiceService, EMPTY_BUSINESS, DEFAULT_TITLE } from "../../sales/invoice/invoiceService";

const FIELDS = [
  { key: "nombre", label: "Nombre del negocio", placeholder: "Droguería ...", max: 120 },
  { key: "nit", label: "NIT", placeholder: "900.123.456-7", max: 30 },
  { key: "telefono", label: "Teléfono", placeholder: "300 000 0000", max: 40 },
  { key: "correo", label: "Correo", placeholder: "contacto@...", max: 120 },
  { key: "direccion", label: "Dirección", placeholder: "Calle ... # ... , Ciudad", max: 200, wide: true },
  { key: "titulo", label: "Título del documento", placeholder: DEFAULT_TITLE, max: 60 },
];

const BusinessDataCard = ({ theme, onNotify }) => {
  const [data, setData] = useState(EMPTY_BUSINESS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    invoiceService.getBusiness().then((b) => { setData(b); setLoading(false); });
  }, []);

  const save = async () => {
    if (!data.nombre.trim()) {
      onNotify?.({ message: "Escribe el nombre del negocio", type: "error" });
      return;
    }
    setSaving(true);
    try {
      setData(await invoiceService.saveBusiness(data));
      onNotify?.({ message: "Datos del negocio guardados", type: "success" });
    } catch (err) {
      onNotify?.({ message: err.response?.data?.message || "No se pudieron guardar los datos", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  const input = `w-full px-3 py-2 border-2 border-slate-100 rounded-xl text-sm font-semibold ${theme.focus} outline-none`;

  return (
    <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-6">
      <div className="flex items-center gap-3 mb-2">
        <Store size={24} className={theme.text} />
        <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Datos del negocio</h3>
      </div>
      <p className="text-xs text-slate-500 mb-6 pb-4 border-b border-slate-100">Así aparecen en las facturas que se imprimen desde Ventas.</p>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Cargando...</div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FIELDS.map((f) => (
              <div key={f.key} className={f.wide ? "md:col-span-2" : ""}>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-widest">{f.label}</label>
                <input value={data[f.key]} maxLength={f.max} placeholder={f.placeholder}
                  onChange={(e) => setData((d) => ({ ...d, [f.key]: e.target.value }))} className={input} />
              </div>
            ))}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-widest">Texto al pie de la factura</label>
              <textarea value={data.pie} maxLength={500} rows={3}
                placeholder="Ej: Régimen simple de tributación · Resolución DIAN No. ... · No se aceptan devoluciones de medicamentos refrigerados"
                onChange={(e) => setData((d) => ({ ...d, pie: e.target.value }))} className={`${input} resize-none`} />
            </div>
          </div>
          <button onClick={save} disabled={saving}
            className={`px-6 py-2.5 ${theme.bg} ${theme.bgHover} text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-md transition-all active:scale-95 disabled:opacity-50`}>
            {saving ? "Guardando..." : "Guardar"}
          </button>
        </div>
      )}
    </div>
  );
};

export default BusinessDataCard;
