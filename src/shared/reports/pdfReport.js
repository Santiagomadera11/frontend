import { downloadBlob, getRoundLogo, getSubtitle } from "./reportShared";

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

const money = (v) => `${v < 0 ? "-" : ""}$${Math.abs(Number(v || 0)).toLocaleString("es-CO", { maximumFractionDigits: 0 })}`;

const formatValue = (value, type) => {
  if (type === "money") return money(value);
  if (type === "date") return value.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" });
  return String(value);
};

const drawHeader = (doc, { title, period }, { width, logo }) => {
  doc.setFillColor(...GREEN).rect(MARGIN, MARGIN, width, 24, "F");
  if (logo) doc.addImage(logo, "PNG", MARGIN + 4, MARGIN + 3, 18, 18);
  const x = MARGIN + (logo ? 27 : 5);
  doc.setTextColor(...WHITE).setFont("helvetica", "bold").setFontSize(18).text("SysPharma", x, MARGIN + 9);
  doc.setFontSize(11).text(title, x, MARGIN + 15);
  doc.setFont("helvetica", "normal").setFontSize(8.5).text(getSubtitle(period), x, MARGIN + 20.5);
};

const drawSummary = (doc, { boxes }, width) => {
  const gap = 2;
  const y = MARGIN + 27;
  const boxWidth = (width - gap * (boxes.length - 1)) / boxes.length;
  boxes.forEach((box, i) => {
    const x = MARGIN + i * (boxWidth + gap);
    doc.setFillColor(...(i === 0 ? GREEN_SOFT : GREEN_PALE)).rect(x, y, boxWidth, 16, "F");
    doc.setFillColor(...GREEN).rect(x, y + 16, boxWidth, 0.8, "F");
    doc.setFont("helvetica", "bold").setFontSize(7).setTextColor(...MUTED).text(box.label, x + boxWidth / 2, y + 5.5, { align: "center" });
    const value = box.money ? money(box.value) : String(box.value);
    let size = 14;
    doc.setFontSize(size);
    while (size > 5 && doc.getTextWidth(value) > boxWidth - 4) doc.setFontSize(--size);
    doc.setTextColor(...(i === 0 ? GREEN_DARK : TEXT)).text(value, x + boxWidth / 2, y + 12.5, { align: "center" });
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

export const exportPdfReport = async (report) => {
  const [{ jsPDF }, { default: autoTable }, logo] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    getRoundLogo().catch(() => null),
  ]);

  const { columns, rows, footer } = report;
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  doc.setProperties({ title: report.title, author: "SysPharma" });
  const width = doc.internal.pageSize.getWidth() - MARGIN * 2;

  drawHeader(doc, report, { width, logo });
  drawSummary(doc, report, width);

  const footCells = [{ content: footer.label, colSpan: footer.span }];
  for (let i = footer.span; i < columns.length; i++) {
    footCells.push(i in footer.totals ? formatValue(footer.totals[i], columns[i].type) : "");
  }

  autoTable(doc, {
    startY: MARGIN + 48,
    margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: 13 },
    theme: "plain",
    showHead: "everyPage",
    showFoot: "lastPage",
    rowPageBreak: "avoid",
    head: [columns.map((col) => col.pdfHeader || col.header)],
    body: rows.map(({ values }) => values.map((value, i) => formatValue(value, columns[i].type))),
    foot: [footCells],
    styles: { font: "helvetica", fontSize: 8, cellPadding: { vertical: 1.8, horizontal: 2 }, textColor: TEXT, valign: "middle", overflow: "linebreak" },
    headStyles: { fillColor: GREEN, textColor: WHITE, fontStyle: "bold", fontSize: 8.5, cellPadding: 2.2 },
    bodyStyles: { lineColor: BORDER, lineWidth: { bottom: 0.1 } },
    footStyles: { fillColor: GREEN_DARK, textColor: WHITE, fontStyle: "bold", fontSize: 8.5, cellPadding: 2.2 },
    columnStyles: Object.fromEntries(columns.flatMap((col, i) => (col.pdfWidth ? [[i, { cellWidth: col.pdfWidth }]] : []))),
    didParseCell: ({ section, column, row, cell }) => {
      const col = columns[column.index];
      cell.styles.halign = section === "foot" && column.index === 0 ? "left" : col.align;
      if (section !== "body") return;
      const { muted } = rows[row.index];
      const isEstado = column.index === columns.length - 1;
      cell.styles.fillColor = muted ? RED_PALE : row.index % 2 ? GREEN_PALE : WHITE;
      if (col.highlight) cell.styles.fontStyle = "bold";
      if (muted) cell.styles.textColor = isEstado ? RED : MUTED;
      else if (col.highlight) cell.styles.textColor = GREEN;
    },
  });

  drawFooters(doc);
  downloadBlob(doc.output("blob"), report.fileName, "pdf");
};
