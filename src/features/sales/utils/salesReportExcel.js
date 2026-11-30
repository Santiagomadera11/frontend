import logoUrl from "../../../assets/icono1.png";

const COLORS = {
  green: "FF059669",
  greenDark: "FF065F46",
  greenSoft: "FFD1FAE5",
  greenPale: "FFECFDF5",
  white: "FFFFFFFF",
  text: "FF1F2937",
  muted: "FF6B7280",
  border: "FFD1D5DB",
  red: "FFDC2626",
  redPale: "FFFEF2F2",
};

const FONT = "Calibri";
const MONEY = '"$"#,##0';
const ANULADA_ID = 3;
const LAST_COL = 11;
const HEADER_ROW = 8;

const COLUMNS = [
  { header: "Fecha", width: 13, align: "center", format: "dd/mm/yyyy" },
  { header: "Número", width: 25, align: "left" },
  { header: "Cliente", width: 30, align: "left" },
  { header: "Documento", width: 17, align: "left" },
  { header: "Método de pago", width: 24, align: "left" },
  { header: "Productos", width: 13, align: "center", format: "#,##0" },
  { header: "Servicios", width: 13, align: "center", format: "#,##0" },
  { header: "Subtotal", width: 16, align: "right", format: MONEY },
  { header: "IVA", width: 14, align: "right", format: MONEY },
  { header: "Total", width: 16, align: "right", format: MONEY },
  { header: "Estado", width: 15, align: "center" },
];

const solid = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const line = (argb) => ({ style: "thin", color: { argb } });
const sumCantidad = (rows) => (rows || []).reduce((sum, r) => sum + (r.cantidad || 0), 0);
const formatISO = (iso) => iso.split("-").reverse().join("/");

// Excel no maneja zonas horarias: se guarda la fecha local como si fuera UTC para que no cambie de día.
const toExcelDate = (value) => {
  const d = new Date(value);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};

const getPeriod = (startDate, endDate) => {
  if (startDate && endDate) return `Del ${formatISO(startDate)} al ${formatISO(endDate)}`;
  if (startDate) return `Desde el ${formatISO(startDate)}`;
  if (endDate) return `Hasta el ${formatISO(endDate)}`;
  return "Todas las fechas";
};

const getRoundLogo = async () => {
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

const addTitle = (ws, { period, logoId }) => {
  for (let r = 1; r <= 3; r++) {
    for (let c = 1; c <= LAST_COL; c++) ws.getCell(r, c).fill = solid(COLORS.green);
  }
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 18;
  ws.getRow(4).height = 10;
  ws.mergeCells("B1:K1");
  ws.mergeCells("B2:K2");
  ws.mergeCells("B3:K3");

  const now = new Date();
  [
    ["B1", "SysPharma", { size: 22, bold: true }],
    ["B2", "Reporte de Ventas", { size: 13, bold: true }],
    ["B3", `${period}  ·  Generado el ${now.toLocaleDateString("es-CO")} a las ${now.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`, { size: 10 }],
  ].forEach(([ref, value, font]) => {
    const cell = ws.getCell(ref);
    cell.value = value;
    cell.font = { name: FONT, color: { argb: COLORS.white }, ...font };
    cell.alignment = { vertical: "middle" };
  });

  if (logoId !== null) ws.addImage(logoId, { tl: { col: 0.2, row: 0.25 }, ext: { width: 72, height: 72 } });
};

const addSummary = (ws, stats) => {
  const boxes = [
    [1, 2, "TOTAL VENTAS", stats.total, MONEY],
    [3, 3, "SUBTOTAL", stats.subtotal, MONEY],
    [4, 5, "IVA", stats.iva, MONEY],
    [6, 8, "TRANSACCIONES", stats.count, "#,##0"],
    [9, 11, "ITEMS VENDIDOS", stats.items, "#,##0"],
  ];
  ws.getRow(5).height = 20;
  ws.getRow(6).height = 30;
  ws.getRow(7).height = 12;

  boxes.forEach(([from, to, label, value, format], i) => {
    const main = i === 0;
    const bg = main ? COLORS.greenSoft : COLORS.greenPale;
    [5, 6].forEach((r) => {
      for (let c = from; c <= to; c++) {
        ws.getCell(r, c).fill = solid(bg);
        ws.getCell(r, c).border = {
          ...(r === 6 && { bottom: { style: "medium", color: { argb: COLORS.green } } }),
          ...(c === from && i > 0 && { left: { style: "thick", color: { argb: COLORS.white } } }),
        };
      }
      if (to > from) ws.mergeCells(r, from, r, to);
    });
    const labelCell = ws.getCell(5, from);
    labelCell.value = label;
    labelCell.font = { name: FONT, size: 9, bold: true, color: { argb: COLORS.muted } };
    labelCell.alignment = { horizontal: "center", vertical: "bottom" };
    const valueCell = ws.getCell(6, from);
    valueCell.value = value;
    valueCell.numFmt = format;
    valueCell.font = { name: FONT, size: 18, bold: true, color: { argb: main ? COLORS.greenDark : COLORS.text } };
    valueCell.alignment = { horizontal: "center", vertical: "middle" };
  });
};

const addTable = (ws, sales) => {
  const header = ws.getRow(HEADER_ROW);
  header.height = 24;
  COLUMNS.forEach((col, i) => {
    const cell = header.getCell(i + 1);
    cell.value = col.header;
    cell.fill = solid(COLORS.green);
    cell.font = { name: FONT, size: 11, bold: true, color: { argb: COLORS.white } };
    cell.alignment = { horizontal: col.align, vertical: "middle" };
  });

  sales.forEach((sale, index) => {
    const anulada = sale.estadoId === ANULADA_ID;
    const row = ws.getRow(HEADER_ROW + 1 + index);
    row.height = 19;
    const values = [
      toExcelDate(sale.fechaVenta),
      String(sale.numeroVenta || sale.id),
      sale.clienteNombre || "Consumidor Final",
      sale.clienteDocumento || "-",
      sale.metodoPagoNombre || "-",
      sumCantidad(sale.detalles),
      sumCantidad(sale.servicios),
      sale.subtotal || 0,
      sale.iva || 0,
      sale.total || 0,
      anulada ? "Anulada" : sale.estadoNombre || "Completada",
    ];
    values.forEach((value, i) => {
      const col = COLUMNS[i];
      const cell = row.getCell(i + 1);
      const isTotal = i === 9;
      const isEstado = i === 10;
      cell.value = value;
      if (col.format) cell.numFmt = col.format;
      cell.alignment = { horizontal: col.align, vertical: "middle" };
      cell.fill = solid(anulada ? COLORS.redPale : index % 2 ? COLORS.greenPale : COLORS.white);
      cell.border = { bottom: line(COLORS.border) };
      cell.font = {
        name: FONT,
        size: 10,
        bold: isTotal || isEstado,
        strike: anulada && !isEstado,
        color: { argb: anulada ? (isEstado ? COLORS.red : COLORS.muted) : isTotal || isEstado ? COLORS.green : COLORS.text },
      };
    });
  });
};

const addTotals = (ws, sales, stats) => {
  const first = HEADER_ROW + 1;
  const last = HEADER_ROW + sales.length;
  const row = ws.getRow(last + 1);
  row.height = 24;
  for (let c = 1; c <= LAST_COL; c++) {
    const cell = row.getCell(c);
    cell.fill = solid(COLORS.greenDark);
    cell.font = { name: FONT, size: 11, bold: true, color: { argb: COLORS.white } };
    cell.alignment = { horizontal: COLUMNS[c - 1].align, vertical: "middle" };
  }
  ws.mergeCells(last + 1, 1, last + 1, 5);
  row.getCell(1).value = "TOTAL (sin ventas anuladas)";
  row.getCell(1).alignment = { horizontal: "left", vertical: "middle", indent: 1 };

  const validas = sales.filter((s) => s.estadoId !== ANULADA_ID);
  const servicios = validas.reduce((sum, s) => sum + sumCantidad(s.servicios), 0);
  [["F", stats.items], ["G", servicios], ["H", stats.subtotal], ["I", stats.iva], ["J", stats.total]].forEach(([col, result]) => {
    const cell = ws.getCell(`${col}${last + 1}`);
    cell.value = { formula: `SUMIFS(${col}${first}:${col}${last},K${first}:K${last},"<>Anulada")`, result };
    cell.numFmt = COLUMNS[col.charCodeAt(0) - 65].format;
  });
  ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: last, column: LAST_COL } };
};

export const exportSalesExcel = async ({ sales, stats, startDate, endDate }) => {
  const [{ default: ExcelJS }, logo] = await Promise.all([import("exceljs"), getRoundLogo().catch(() => null)]);

  const wb = new ExcelJS.Workbook();
  wb.creator = "SysPharma";
  wb.created = new Date();
  const ws = wb.addWorksheet("Reporte de Ventas", {
    properties: { tabColor: { argb: COLORS.green } },
    views: [{ state: "frozen", ySplit: HEADER_ROW, showGridLines: false }],
    pageSetup: {
      paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
      printTitlesRow: `${HEADER_ROW}:${HEADER_ROW}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: "&LSysPharma&RPágina &P de &N" },
  });
  COLUMNS.forEach((col, i) => { ws.getColumn(i + 1).width = col.width; });
  const longestName = Math.max(0, ...sales.map((s) => (s.clienteNombre || "").length));
  ws.getColumn(3).width = Math.min(Math.max(COLUMNS[2].width, longestName + 2), 50);

  addTitle(ws, {
    period: getPeriod(startDate, endDate),
    logoId: logo ? wb.addImage({ base64: logo, extension: "png" }) : null,
  });
  addSummary(ws, stats);
  addTable(ws, sales);
  addTotals(ws, sales, stats);

  const buffer = await wb.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `reporte_ventas_${new Date().toLocaleDateString("en-CA")}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
