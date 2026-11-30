const DIAS_POR_VENCER = 7;

const toISODate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const todayISO = () => toISODate(new Date());

const addDaysISO = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
};

export const formatISODate = (iso) => (iso ? iso.split("T")[0].split("-").reverse().join("/") : "-");

export const getInvoiceStatus = (compra) => {
  if ((compra.estadoNombre || "").toLowerCase() === "cancelada") return "cancelada";
  if (compra.fechaPago) return "pagada";
  if (!compra.fechaVencimientoFactura) return "sinFactura";
  if (compra.fechaVencimientoFactura < todayISO()) return "vencida";
  if (compra.fechaVencimientoFactura <= addDaysISO(DIAS_POR_VENCER)) return "porVencer";
  return "alDia";
};

export const getPaidInvoices = (compras) =>
  compras
    .filter((c) => c.fechaPago)
    .sort((a, b) => b.fechaPago.localeCompare(a.fechaPago) || b.id - a.id);

export const INVOICE_FILTERS = {
  porPagar: ["alDia", "porVencer", "vencida"],
  vencidas: ["vencida"],
  porVencer: ["porVencer"],
};

export const matchesInvoiceFilter = (compra, filter) =>
  !filter || INVOICE_FILTERS[filter].includes(getInvoiceStatus(compra));

export const getInvoiceSummary = (compras) =>
  Object.fromEntries(
    Object.keys(INVOICE_FILTERS).map((key) => {
      const facturas = compras.filter((c) => matchesInvoiceFilter(c, key));
      return [key, {
        total: facturas.reduce((sum, c) => sum + Number(c.total || 0), 0),
        cantidad: facturas.length,
      }];
    })
  );
