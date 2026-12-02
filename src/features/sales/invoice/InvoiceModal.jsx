import React, { useEffect, useMemo, useState } from "react";
import { X, Printer, FileText, ReceiptText, AlertTriangle, Loader2 } from "lucide-react";
import { getRoundLogo } from "../../../shared/reports/reportShared";
import { invoiceService } from "./invoiceService";
import { buildInvoiceData, buildInvoiceHtml, printInvoice } from "./invoiceHtml";

const ACCENTS = {
  emerald: { text: "text-emerald-600", header: "bg-emerald-50 border-emerald-200", btn: "bg-emerald-600 hover:bg-emerald-700", ring: "focus:border-emerald-500 focus:ring-emerald-100", active: "bg-emerald-600 text-white" },
  blue: { text: "text-blue-600", header: "bg-blue-50 border-blue-200", btn: "bg-blue-600 hover:bg-blue-700", ring: "focus:border-blue-500 focus:ring-blue-100", active: "bg-blue-600 text-white" },
};

const FORMATS = [
  { id: "carta", label: "Hoja carta", icon: FileText },
  { id: "tirilla", label: "Tirilla 80 mm", icon: ReceiptText },
];

const clientFromSale = (sale) => ({
  nombre: sale?.clienteNombre && sale.clienteNombre.toLowerCase() !== "consumidor final" ? sale.clienteNombre : "",
  documento: sale?.clienteDocumento || "",
  telefono: sale?.clienteTelefono || "",
});

export const InvoiceModal = ({ isOpen, onClose, sale, canEditClient = true, onSaleUpdated, accentColor = "emerald" }) => {
  const accent = ACCENTS[accentColor] || ACCENTS.emerald;
  const [business, setBusiness] = useState(null);
  const [logo, setLogo] = useState("");
  const [client, setClient] = useState(clientFromSale(sale));
  const [format, setFormat] = useState("carta");
  const [printing, setPrinting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setClient(clientFromSale(sale));
    setError("");
    invoiceService.getBusiness().then(setBusiness);
    getRoundLogo().then(setLogo).catch(() => setLogo(""));
  }, [isOpen, sale]);

  const html = useMemo(() => {
    if (!sale || !business) return "";
    return buildInvoiceHtml({ data: buildInvoiceData(sale, client), business, logo, format });
  }, [sale, business, logo, format, client]);

  if (!isOpen || !sale) return null;

  const original = clientFromSale(sale);
  const clientChanged = ["nombre", "documento", "telefono"].some((k) => client[k].trim() !== original[k].trim());

  const handlePrint = async () => {
    setError("");
    setPrinting(true);
    try {
      if (canEditClient && clientChanged) {
        const updated = await invoiceService.updateClient(sale.id, {
          nombre: client.nombre.trim() || "Consumidor Final",
          documento: client.documento.trim(),
          telefono: client.telefono.trim(),
        });
        onSaleUpdated?.(updated);
      }
      await printInvoice(html);
    } catch (err) {
      setError(err.response?.data?.message || "No se pudieron guardar los datos del cliente.");
    } finally {
      setPrinting(false);
    }
  };

  const setField = (key) => (e) => setClient((c) => ({ ...c, [key]: e.target.value }));
  const inputCls = `w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:ring-2 ${accent.ring} disabled:bg-gray-50 disabled:text-gray-500`;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[94vh]">
        <div className={`px-5 py-3.5 flex items-center justify-between border-b ${accent.header} flex-shrink-0`}>
          <div>
            <h2 className={`text-lg font-semibold ${accent.text}`}>Factura {sale.numeroVenta}</h2>
            <p className="text-xs text-gray-500">Revisa los datos, imprime o guárdala como PDF</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
          <div className="lg:w-72 flex-shrink-0 p-5 space-y-5 border-b lg:border-b-0 lg:border-r border-gray-100 lg:overflow-y-auto">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Datos del cliente</p>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nombre o razón social</label>
                <input value={client.nombre} onChange={setField("nombre")} maxLength={100} disabled={!canEditClient}
                  placeholder="Consumidor final" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">CC / NIT</label>
                <input value={client.documento} onChange={setField("documento")} maxLength={20} disabled={!canEditClient}
                  placeholder="Opcional" className={inputCls} />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Teléfono</label>
                <input value={client.telefono} onChange={setField("telefono")} maxLength={20} disabled={!canEditClient}
                  placeholder="Opcional" className={inputCls} />
              </div>
              {canEditClient && clientChanged && (
                <p className="text-[11px] text-gray-500">Los datos del cliente se guardan en la venta al imprimir.</p>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wide">Formato</p>
              <div className="grid grid-cols-2 gap-1 p-1 bg-gray-100 rounded-lg">
                {FORMATS.map(({ id, label, icon: Icon }) => (
                  <button key={id} onClick={() => setFormat(id)}
                    className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-md text-xs font-semibold transition-colors ${format === id ? accent.active : "text-gray-600 hover:bg-white"}`}>
                    <Icon size={14} /> {label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-gray-500">
                {format === "carta" ? "Para impresora normal o para enviar en PDF." : "Para impresora de recibos (POS)."}
              </p>
            </div>

            {business && !business.nombre && (
              <div className="flex gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
                <AlertTriangle size={16} className="flex-shrink-0 mt-0.5" />
                <span>Faltan los datos del negocio (nombre, NIT, dirección). El administrador los llena en <strong>Configuración › Parámetros</strong>.</span>
              </div>
            )}

            {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
          </div>

          <div className="flex-1 min-h-[420px] bg-gray-100 p-3 sm:p-5 flex">
            {html ? (
              <iframe title="Vista previa de la factura" srcDoc={html}
                className={`bg-white shadow-md rounded-md mx-auto h-full min-h-[420px] ${format === "tirilla" ? "w-[320px]" : "w-full max-w-[820px]"}`} />
            ) : (
              <div className="m-auto flex items-center gap-2 text-sm text-gray-400"><Loader2 size={16} className="animate-spin" /> Preparando factura...</div>
            )}
          </div>
        </div>

        <div className="bg-gray-50 px-5 py-3 border-t border-gray-200 flex justify-end gap-2 flex-shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors">
            Cerrar
          </button>
          <button onClick={handlePrint} disabled={!html || printing}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white rounded-lg ${accent.btn} disabled:opacity-50 transition-colors`}>
            {printing ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
            Imprimir o guardar PDF
          </button>
        </div>
      </div>
    </div>
  );
};

export default InvoiceModal;
