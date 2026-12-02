import { DEFAULT_TITLE } from "./invoiceService";

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const money = (v) => `$${Math.round(Number(v || 0)).toLocaleString("es-CO")}`;

const formatDate = (value) => {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  const date = d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" });
  const time = d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true }).replace(/\s/g, " ");
  return `${date} · ${time}`;
};

const formLabel = (d) => {
  const tipo = d.formaVentaTipo;
  if (!tipo || tipo.toLowerCase() === "unidad") return "";
  const nombre = tipo.toLowerCase() === "blister" ? "Blíster" : tipo;
  return d.factorUnidades > 1 ? `${nombre} x${d.factorUnidades}` : nombre;
};

/** Convierte una venta del backend en los datos que muestra la factura. */
export const buildInvoiceData = (sale, client) => {
  const items = [
    ...(sale.detalles || []).map((d) => ({
      nombre: d.productoNombre || "Producto",
      detalle: formLabel(d),
      cantidad: d.cantidad,
      precio: d.precioUnitario,
      total: d.subtotal ?? d.cantidad * d.precioUnitario,
    })),
    ...(sale.servicios || []).map((s) => ({
      nombre: s.servicioNombre || "Servicio",
      detalle: "Servicio",
      cantidad: s.cantidad,
      precio: s.precioUnitario,
      total: s.subtotal ?? s.cantidad * s.precioUnitario,
    })),
  ];
  const subtotal = sale.subtotal ?? items.reduce((s, i) => s + i.total, 0);
  return {
    numero: sale.numeroVenta || `#${sale.id}`,
    fecha: formatDate(sale.fechaVenta),
    atendio: sale.usuarioNombre || "",
    metodoPago: sale.metodoPagoNombre || "Efectivo",
    referencia: sale.referenciasPago || "",
    estado: (sale.estadoNombre || "").toLowerCase(),
    cliente: {
      nombre: client?.nombre?.trim() || "Consumidor final",
      documento: client?.documento?.trim() || "",
      telefono: client?.telefono?.trim() || "",
    },
    items,
    subtotal,
    porcentajeIva: sale.porcentajeIva || 0,
    iva: sale.iva || 0,
    total: sale.total ?? subtotal,
  };
};

const STYLES = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #fff; }
  body { font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif; color: #1f2937; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .muted { color: #6b7280; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }

  /* ---------- Carta ---------- */
  .carta { width: 100%; max-width: 780px; margin: 0 auto; padding: 36px 40px 28px; }
  .carta .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 22px; border-bottom: 2px solid #059669; }
  .carta .brand { display: flex; gap: 14px; align-items: center; min-width: 0; }
  .carta .brand img { width: 62px; height: 62px; border-radius: 50%; flex-shrink: 0; }
  .carta .brand h1 { font-size: 22px; font-weight: 800; color: #064e3b; letter-spacing: -0.3px; }
  .carta .brand p { font-size: 11.5px; line-height: 1.55; color: #4b5563; }
  .carta .doc { text-align: right; flex-shrink: 0; }
  .carta .doc .title { font-size: 11px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #059669; }
  .carta .doc .number { display: inline-block; margin-top: 6px; padding: 6px 12px; border-radius: 8px; background: #ecfdf5; color: #065f46; font-size: 17px; font-weight: 800; }
  .carta .doc .date { margin-top: 8px; font-size: 11.5px; color: #4b5563; }
  .carta .cards { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 22px 0; }
  .carta .card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px; }
  .carta .card h3 { font-size: 10px; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; color: #059669; margin-bottom: 8px; }
  .carta .card .row { display: flex; justify-content: space-between; gap: 10px; font-size: 12px; padding: 2px 0; }
  .carta .card .row span:last-child { font-weight: 600; text-align: right; }
  .carta table { width: 100%; border-collapse: separate; border-spacing: 0; font-size: 12px; }
  .carta thead th { background: #059669; color: #fff; font-size: 10.5px; font-weight: 700; letter-spacing: 0.8px; text-transform: uppercase; padding: 9px 12px; text-align: left; }
  .carta thead th:first-child { border-radius: 8px 0 0 8px; }
  .carta thead th:last-child { border-radius: 0 8px 8px 0; }
  .carta tbody td { padding: 9px 12px; border-bottom: 1px solid #f0f1f3; vertical-align: top; }
  .carta tbody tr:nth-child(even) td { background: #f9fafb; }
  .carta tbody .item small { display: block; font-size: 10.5px; color: #6b7280; margin-top: 1px; }
  .carta .bottom { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; margin-top: 18px; }
  .carta .note { flex: 1; font-size: 11px; color: #4b5563; line-height: 1.55; white-space: pre-line; }
  .carta .totals { width: 280px; flex-shrink: 0; }
  .carta .totals .row { display: flex; justify-content: space-between; font-size: 12.5px; padding: 5px 4px; }
  .carta .totals .grand { margin-top: 6px; padding: 12px 14px; border-radius: 10px; background: #059669; color: #fff; font-size: 17px; font-weight: 800; }
  .carta .thanks { margin-top: 30px; padding-top: 14px; border-top: 1px dashed #d1d5db; text-align: center; font-size: 11px; color: #6b7280; }
  .carta .thanks strong { display: block; font-size: 13px; color: #065f46; margin-bottom: 2px; }
  .stamp { display: inline-block; margin-top: 8px; padding: 3px 10px; border: 2px solid #dc2626; border-radius: 6px; color: #dc2626; font-size: 11px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; }
  .stamp.warn { border-color: #d97706; color: #d97706; }

  /* ---------- Tirilla 80 mm ---------- */
  .tirilla { width: 72mm; margin: 0 auto; padding: 4mm 1mm; font-size: 11px; line-height: 1.35; color: #000; }
  .tirilla .center { text-align: center; }
  .tirilla img { width: 44px; height: 44px; border-radius: 50%; display: block; margin: 0 auto 4px; }
  .tirilla h1 { font-size: 15px; font-weight: 800; }
  .tirilla .sep { border-top: 1px dashed #000; margin: 6px 0; }
  .tirilla .title { font-weight: 800; text-transform: uppercase; letter-spacing: 1px; }
  .tirilla .row { display: flex; justify-content: space-between; gap: 6px; }
  .tirilla .item { margin: 3px 0; }
  .tirilla .item .name { font-weight: 600; }
  .tirilla .grand { font-size: 15px; font-weight: 800; }
  .tirilla .note { white-space: pre-line; font-size: 10px; }

  @page { margin: 10mm; }
  @media print { .carta { padding: 0; max-width: none; } }
  @media screen and (max-width: 600px) {
    .carta { padding: 20px 16px; }
    .carta .top { flex-direction: column; gap: 14px; }
    .carta .doc { text-align: left; }
    .carta .brand h1 { font-size: 18px; }
    .carta .cards { grid-template-columns: 1fr; }
    .carta .bottom { flex-direction: column-reverse; }
    .carta .totals { width: 100%; }
    .carta thead th, .carta tbody td { padding: 8px 6px; }
  }
`;

const businessLines = (b) =>
  [b.nit && `NIT ${esc(b.nit)}`, esc(b.direccion), b.telefono && `Tel. ${esc(b.telefono)}`, esc(b.correo)].filter(Boolean);

const stampHtml = (estado) => {
  if (estado === "anulada") return `<div class="stamp">Venta anulada</div>`;
  if (estado === "devolucion" || estado === "devolución") return `<div class="stamp warn">Con devolución</div>`;
  return "";
};

const cartaHtml = (data, b, logo) => {
  const lines = businessLines(b);
  const rows = data.items.map((i) => `
    <tr>
      <td class="item">${esc(i.nombre)}${i.detalle ? `<small>${esc(i.detalle)}</small>` : ""}</td>
      <td class="num">${esc(i.cantidad)}</td>
      <td class="num">${money(i.precio)}</td>
      <td class="num"><strong>${money(i.total)}</strong></td>
    </tr>`).join("");
  return `
  <div class="carta">
    <div class="top">
      <div class="brand">
        ${logo ? `<img src="${logo}" alt="">` : ""}
        <div>
          <h1>${esc(b.nombre || "Mi droguería")}</h1>
          <p>${lines.join("<br>")}</p>
        </div>
      </div>
      <div class="doc">
        <div class="title">${esc(b.titulo || DEFAULT_TITLE)}</div>
        <div class="number">${esc(data.numero)}</div>
        <div class="date">${esc(data.fecha)}</div>
        ${stampHtml(data.estado)}
      </div>
    </div>

    <div class="cards">
      <div class="card">
        <h3>Cliente</h3>
        <div class="row"><span class="muted">Nombre</span><span>${esc(data.cliente.nombre)}</span></div>
        ${data.cliente.documento ? `<div class="row"><span class="muted">CC / NIT</span><span>${esc(data.cliente.documento)}</span></div>` : ""}
        ${data.cliente.telefono ? `<div class="row"><span class="muted">Teléfono</span><span>${esc(data.cliente.telefono)}</span></div>` : ""}
      </div>
      <div class="card">
        <h3>Pago</h3>
        <div class="row"><span class="muted">Método</span><span>${esc(data.metodoPago)}</span></div>
        ${data.referencia ? `<div class="row"><span class="muted">Referencia</span><span>${esc(data.referencia)}</span></div>` : ""}
        ${data.atendio ? `<div class="row"><span class="muted">Atendido por</span><span>${esc(data.atendio)}</span></div>` : ""}
      </div>
    </div>

    <table>
      <thead><tr><th>Descripción</th><th class="num">Cant.</th><th class="num">Vr. unitario</th><th class="num">Total</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="bottom">
      <div class="note">${esc(b.pie)}</div>
      <div class="totals">
        <div class="row"><span class="muted">Subtotal</span><span class="num">${money(data.subtotal)}</span></div>
        ${data.porcentajeIva > 0 ? `<div class="row"><span class="muted">IVA (${esc(data.porcentajeIva)}%)</span><span class="num">${money(data.iva)}</span></div>` : ""}
        <div class="row grand"><span>Total</span><span class="num">${money(data.total)}</span></div>
      </div>
    </div>

    <div class="thanks"><strong>¡Gracias por su compra!</strong>${data.items.length} ${data.items.length === 1 ? "artículo" : "artículos"} · Generado con SysPharma</div>
  </div>`;
};

const tirillaHtml = (data, b, logo) => {
  const lines = businessLines(b);
  const items = data.items.map((i) => `
    <div class="item">
      <div class="name">${esc(i.nombre)}${i.detalle ? ` (${esc(i.detalle)})` : ""}</div>
      <div class="row"><span>${esc(i.cantidad)} x ${money(i.precio)}</span><span>${money(i.total)}</span></div>
    </div>`).join("");
  return `
  <div class="tirilla">
    <div class="center">
      ${logo ? `<img src="${logo}" alt="">` : ""}
      <h1>${esc(b.nombre || "Mi droguería")}</h1>
      ${lines.map((l) => `<div>${l}</div>`).join("")}
    </div>
    <div class="sep"></div>
    <div class="center title">${esc(b.titulo || DEFAULT_TITLE)}</div>
    <div class="center"><strong>${esc(data.numero)}</strong></div>
    <div class="center">${esc(data.fecha)}</div>
    ${data.estado === "anulada" ? `<div class="center title">*** VENTA ANULADA ***</div>` : ""}
    <div class="sep"></div>
    <div>Cliente: <strong>${esc(data.cliente.nombre)}</strong></div>
    ${data.cliente.documento ? `<div>CC / NIT: ${esc(data.cliente.documento)}</div>` : ""}
    ${data.cliente.telefono ? `<div>Tel.: ${esc(data.cliente.telefono)}</div>` : ""}
    <div class="sep"></div>
    ${items}
    <div class="sep"></div>
    <div class="row"><span>Subtotal</span><span>${money(data.subtotal)}</span></div>
    ${data.porcentajeIva > 0 ? `<div class="row"><span>IVA (${esc(data.porcentajeIva)}%)</span><span>${money(data.iva)}</span></div>` : ""}
    <div class="row grand"><span>TOTAL</span><span>${money(data.total)}</span></div>
    <div class="sep"></div>
    <div class="row"><span>Pago</span><span>${esc(data.metodoPago)}</span></div>
    ${data.referencia ? `<div class="row"><span>Ref.</span><span>${esc(data.referencia)}</span></div>` : ""}
    ${data.atendio ? `<div class="row"><span>Atendió</span><span>${esc(data.atendio)}</span></div>` : ""}
    ${b.pie ? `<div class="sep"></div><div class="note center">${esc(b.pie)}</div>` : ""}
    <div class="sep"></div>
    <div class="center"><strong>¡Gracias por su compra!</strong></div>
  </div>`;
};

export const buildInvoiceHtml = ({ data, business, logo, format = "carta" }) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${esc(data.numero)}</title>
<style>${STYLES}${format === "tirilla" ? "@page { margin: 0; }" : ""}</style></head>
<body>${format === "tirilla" ? tirillaHtml(data, business, logo) : cartaHtml(data, business, logo)}</body></html>`;

/** Abre el diálogo de impresión del navegador (desde ahí también se guarda como PDF). */
export const printInvoice = (html) =>
  new Promise((resolve) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    const images = [...doc.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = r; img.onerror = r; })));
    Promise.all(images).then(() => {
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => { frame.remove(); resolve(); }, 1000);
    });
  });
