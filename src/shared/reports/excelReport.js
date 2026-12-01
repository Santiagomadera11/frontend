import { downloadBlob, getRoundLogo, getSubtitle } from "./reportShared";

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
const FORMATS = { date: "dd/mm/yyyy", money: '"$"#,##0', number: "#,##0" };
const HEADER_ROW = 8;

const solid = (argb) => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const line = (argb) => ({ style: "thin", color: { argb } });
const letter = (index) => String.fromCharCode(65 + index);

// Excel no maneja zonas horarias: se guarda la fecha local como si fuera UTC para que no cambie de día.
const toExcelDate = (d) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));

const addTitle = (ws, { title, period, columns }, logoId) => {
  const lastCol = columns.length;
  for (let r = 1; r <= 3; r++) {
    for (let c = 1; c <= lastCol; c++) ws.getCell(r, c).fill = solid(COLORS.green);
  }
  ws.getRow(1).height = 30;
  ws.getRow(2).height = 20;
  ws.getRow(3).height = 18;
  ws.getRow(4).height = 10;
  for (let r = 1; r <= 3; r++) ws.mergeCells(r, 2, r, lastCol);

  [
    ["B1", "SysPharma", { size: 22, bold: true }],
    ["B2", title, { size: 13, bold: true }],
    ["B3", getSubtitle(period), { size: 10 }],
  ].forEach(([ref, value, font]) => {
    const cell = ws.getCell(ref);
    cell.value = value;
    cell.font = { name: FONT, color: { argb: COLORS.white }, ...font };
    cell.alignment = { vertical: "middle" };
  });

  if (logoId !== null) ws.addImage(logoId, { tl: { col: 0.2, row: 0.25 }, ext: { width: 72, height: 72 } });
};

const addSummary = (ws, { boxes }) => {
  ws.getRow(5).height = 20;
  ws.getRow(6).height = 30;
  ws.getRow(7).height = 12;

  boxes.forEach(({ label, value, money, span: [from, to] }, i) => {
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
    valueCell.numFmt = money ? FORMATS.money : FORMATS.number;
    valueCell.font = { name: FONT, size: 18, bold: true, color: { argb: main ? COLORS.greenDark : COLORS.text } };
    valueCell.alignment = { horizontal: "center", vertical: "middle", ...(typeof value === "string" && { shrinkToFit: true }) };
  });
};

const addTable = (ws, { columns, rows }) => {
  const header = ws.getRow(HEADER_ROW);
  header.height = 24;
  columns.forEach((col, i) => {
    const cell = header.getCell(i + 1);
    cell.value = col.header;
    cell.fill = solid(COLORS.green);
    cell.font = { name: FONT, size: 11, bold: true, color: { argb: COLORS.white } };
    cell.alignment = { horizontal: col.align, vertical: "middle" };
  });

  rows.forEach(({ values, muted }, index) => {
    const row = ws.getRow(HEADER_ROW + 1 + index);
    row.height = 19;
    values.forEach((value, i) => {
      const col = columns[i];
      const cell = row.getCell(i + 1);
      const isEstado = i === columns.length - 1;
      cell.value = col.type === "date" ? toExcelDate(value) : value;
      if (FORMATS[col.type]) cell.numFmt = FORMATS[col.type];
      cell.alignment = { horizontal: col.align, vertical: "middle" };
      cell.fill = solid(muted ? COLORS.redPale : index % 2 ? COLORS.greenPale : COLORS.white);
      cell.border = { bottom: line(COLORS.border) };
      cell.font = {
        name: FONT,
        size: 10,
        bold: !!col.highlight,
        strike: !!muted && !isEstado,
        color: { argb: muted ? (isEstado ? COLORS.red : COLORS.muted) : col.highlight ? COLORS.green : COLORS.text },
      };
    });
  });
};

const addTotals = (ws, { columns, rows, footer }) => {
  const lastCol = columns.length;
  const first = HEADER_ROW + 1;
  const last = HEADER_ROW + rows.length;
  const row = ws.getRow(last + 1);
  row.height = 24;
  for (let c = 1; c <= lastCol; c++) {
    const cell = row.getCell(c);
    cell.fill = solid(COLORS.greenDark);
    cell.font = { name: FONT, size: 11, bold: true, color: { argb: COLORS.white } };
    cell.alignment = { horizontal: columns[c - 1].align, vertical: "middle" };
  }
  if (footer.span > 1) ws.mergeCells(last + 1, 1, last + 1, footer.span);
  row.getCell(1).value = footer.label;
  row.getCell(1).alignment = { horizontal: "left", vertical: "middle", indent: 1 };

  const estado = letter(lastCol - 1);
  Object.entries(footer.totals).forEach(([index, result]) => {
    const col = letter(Number(index));
    const cell = ws.getCell(`${col}${last + 1}`);
    const range = `${col}${first}:${col}${last}`;
    const formula = footer.criterion
      ? `SUMIFS(${range},${estado}${first}:${estado}${last},"${footer.criterion}")`
      : `SUM(${range})`;
    cell.value = { formula, result };
    cell.numFmt = FORMATS[columns[index].type];
  });
  ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: last, column: lastCol } };
};

export const exportExcelReport = async (report) => {
  const [{ default: ExcelJS }, logo] = await Promise.all([import("exceljs"), getRoundLogo().catch(() => null)]);

  const wb = new ExcelJS.Workbook();
  wb.creator = "SysPharma";
  wb.created = new Date();
  const ws = wb.addWorksheet(report.sheetName || report.title, {
    properties: { tabColor: { argb: COLORS.green } },
    views: [{ state: "frozen", ySplit: HEADER_ROW, showGridLines: false }],
    pageSetup: {
      paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0, horizontalCentered: true,
      printTitlesRow: `${HEADER_ROW}:${HEADER_ROW}`,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.3, footer: 0.3 },
    },
    headerFooter: { oddFooter: "&LSysPharma&RPágina &P de &N" },
  });
  report.columns.forEach((col, i) => {
    const longest = col.fit ? Math.max(0, ...report.rows.map((r) => String(r.values[i]).length)) : 0;
    ws.getColumn(i + 1).width = Math.max(col.width, Math.min(longest + 2, 50));
  });

  addTitle(ws, report, logo ? wb.addImage({ base64: logo, extension: "png" }) : null);
  addSummary(ws, report);
  addTable(ws, report);
  addTotals(ws, report);

  const buffer = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), report.fileName, "xlsx");
};
