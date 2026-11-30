import { nowColombia } from "/src/shared/utils/dateUtils";
import { ANULADA_ID, downloadBlob, getPeriod, getRoundLogo, sumCantidad } from "./salesReportShared";

const GREEN = [5, 150, 105];
const GREEN_DARK = [6, 95, 70];
const GREEN_SOFT = [209, 250, 229];
const GREEN_PALE = [236, 253, 245];
const WHITE = [255, 255, 255];
const TEXT = [31, 41, 55];
const MUTED = [107, 114, 128];
const BORDER = [209, 213, 219];
const RED = [220, 38, 38];
const RED_PALE = [254, 242, 242];

const MARGIN = 10;
const HEADERS = ["Fecha", "Número", "Cliente", "Documento", "Método de pago", "Prod.", "Serv.", "Subtotal", "IVA", "Total", "Estado"];

const money = (v) => `$${Number(v || 0).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;

const drawHeader = (doc, { width, logo, period }) => {
  const now = nowColombia();
  doc.setFillColor(...GREEN).rect(MARGIN, MARGIN, width, 24, "F");
  if (logo) doc.addImage(logo, "PNG", MARGIN + 4, MARGIN + 3, 18, 18);
  const x = MARGIN + (logo ? 27 : 5);
  doc.setTextColor(...WHITE).setFont("helvetica", "bold").setFontSize(18).text("SysPharma", x, MARGIN + 9);
  doc.setFontSize(11).text("Reporte de Ventas", x, MARGIN + 15);
  doc.setFont("helvetica", "normal").setFontSize(8.5).text(
    `${period}  ·  Generado el ${now.toLocaleDateString("es-CO")} a las ${now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }).replace(/\s/g, " ")}`,
    x, MARGIN + 20.5
  );
};

const drawSummary = (doc, { width, stats }) => {
  const boxes = [
    ["TOTAL VENTAS", money(stats.total)],
    ["SUBTOTAL", money(stats.subtotal)],
    ["IVA", money(stats.iva)],
    ["TRANSACCIONES", String(stats.count)],
    ["ITEMS VENDIDOS", String(stats.items)],
  ];
  const gap = 2;
  const y = MARGIN + 27;
  const boxWidth = (width - gap * (boxes.length - 1)) / boxes.length;
  boxes.forEach(([label, value], i) => {
    const x = MARGIN + i * (boxWidth + gap);
    doc.setFillColor(...(i === 0 ? GREEN_SOFT : GREEN_PALE)).rect(x, y, boxWidth, 16, "F");
    doc.setFillColor(...GREEN).rect(x, y + 16, boxWidth, 0.8, "F");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...MUTED).text(label, x + boxWidth / 2, y + 5.5, { align: "center" });
    doc.setFontSize(14).setTextColor(...(i === 0 ? GREEN_DARK : TEXT)).text(value, x + boxWidth / 2, y + 12.5, { align: "center" });
  });
};

const drawFooters = (doc) => {
  const pages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const y = doc.internal.pageSize.getHeight() - 6;
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page).setFont("helvetica", "normal").setFontSize(8).setTextColor(...MUTED);
    doc.text("SysPharma", MARGIN, y);
    doc.text(`Página ${page} de ${pages}`, pageWidth - MARGIN, y, { align: "right" });
  }
};

export const exportSalesPdf = async ({ sales, stats, startDate, endDate }) => {
  const [{ jsPDF }, { default: autoTable }, logo] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    getRoundLogo().catch(() => null),
  ]);

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: "Reporte de Ventas", author: "SysPharma" });
  const width = doc.internal.pageSize.getWidth() - MARGIN * 2;

  drawHeader(doc, { width, logo, period: getPeriod(startDate, endDate) });
  drawSummary(doc, { width, stats });

  const servicios = sales
    .filter((s) => s.estadoId !== ANULADA_ID)
    .reduce((sum, s) => sum + sumCantidad(s.servicios), 0);

  autoTable(doc, {
    startY: MARGIN + 48,
    margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: 13 },
    theme: "plain",
    showHead: "everyPage",
    showFoot: "lastPage",
    rowPageBreak: "avoid",
    head: [HEADERS],
    body: sales.map((s) => [
      new Date(s.fechaVenta).toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" }),
      String(s.numeroVenta || s.id),
      s.clienteNombre || "Consumidor Final",
      s.clienteDocumento || "-",
      s.metodoPagoNombre || "-",
      sumCantidad(s.detalles),
      sumCantidad(s.servicios),
      money(s.subtotal),
      money(s.iva),
      money(s.total),
      s.estadoId === ANULADA_ID ? "Anulada" : s.estadoNombre || "Completada",
    ]),
    foot: [[
      { content: "TOTAL (sin ventas anuladas)", colSpan: 5 },
      stats.items, servicios, money(stats.subtotal), money(stats.iva), money(stats.total), "",
    ]],
    styles: { font: "helvetica", fontSize: 8, cellPadding: { vertical: 1.8, horizontal: 2 }, textColor: TEXT, valign: "middle", overflow: "linebreak" },
    headStyles: { fillColor: GREEN, textColor: WHITE, fontStyle: "bold", fontSize: 8.5, cellPadding: 2.2 },
    bodyStyles: { lineColor: BORDER, lineWidth: { bottom: 0.1 } },
    footStyles: { fillColor: GREEN_DARK, textColor: WHITE, fontStyle: "bold", fontSize: 8.5, cellPadding: 2.2 },
    columnStyles: {
      0: { cellWidth: 21 }, 1: { cellWidth: 40 }, 3: { cellWidth: 27 }, 4: { cellWidth: 36 },
      5: { cellWidth: 13 }, 6: { cellWidth: 13 }, 7: { cellWidth: 25 }, 8: { cellWidth: 22 }, 9: { cellWidth: 26 }, 10: { cellWidth: 23 },
    },
    didParseCell: ({ section, column, row, cell }) => {
      const i = column.index;
      cell.styles.halign = i >= 7 && i <= 9 ? "right" : i === 0 || i === 5 || i === 6 || i === 10 ? "center" : "left";
      if (section === "foot" && i === 0) cell.styles.halign = "left";
      if (section !== "body") return;
      const anulada = sales[row.index].estadoId === ANULADA_ID;
      cell.styles.fillColor = anulada ? RED_PALE : row.index % 2 ? GREEN_PALE : WHITE;
      if (i >= 9) cell.styles.fontStyle = "bold";
      if (anulada) cell.styles.textColor = i === 10 ? RED : MUTED;
      else if (i >= 9) cell.styles.textColor = GREEN;
    },
  });

  drawFooters(doc);
  downloadBlob(doc.output("blob"), "pdf");
};
