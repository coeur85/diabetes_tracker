import type { jsPDF } from 'jspdf';
import {
  ARABIC_FONT,
  addArabicFont,
  bidiOptions,
  containsArabic,
  isRtl,
  wrapShaped,
} from './arabic';
import {
  ESTIMATE_NOTE,
  REPORT_NOTE,
  buildDayGroups,
  buildSummaryCards,
  daysInRange,
  formatGenerated,
  formatRangeLabel,
  formatRangeWithDays,
  includedTypes,
  reportHasEstimates,
  reportHasNutrition,
  type DayGroup,
  type LogEntry,
  type ReportData,
  type ReportType,
  type ReportTypes,
  type SummaryCard,
} from './report';

export interface ReportPdfOptions {
  from: string;
  to: string;
  types: ReportTypes;
  /** Time zone of the device; used for the "Generated" stamp. */
  timeZone: string;
  generatedAt: Date;
}

// Colours (kept in step with the tokens in src/index.css).
const INK = '#14212b';
const MUTED = '#46596a';
const HAIRLINE = '#cfd8dd';
const ROW_LINE = '#e6ecef';
const DAY_FILL = '#f2f5f6';
const ERROR = '#b3261e';
const TYPE_COLOR: Record<ReportType, string> = {
  glucose: '#0e6e8c',
  insulin: '#5b3fa8',
  meals: '#8f5600',
};
const TYPE_LABEL: Record<ReportType, string> = {
  glucose: 'Glucose',
  insulin: 'Insulin',
  meals: 'Meals',
};

// Layout, in millimetres (A4 portrait).
const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 14;
const MARGIN_TOP = 16;
const MARGIN_BOTTOM = 18;
const CONTENT_W = PAGE_W - 2 * MARGIN_X;
const TIME_COL_W = 20;
const GLUCOSE_COL_W = 40;
const INSULIN_COL_W = 26;
// With the nutrition columns, the narrower columns give the meals column room.
const NUTRITION_TIME_COL_W = 16;
const NUTRITION_GLUCOSE_COL_W = 36;
const NUTRITION_INSULIN_COL_W = 24;
const NUTRITION_COLUMNS = [
  { key: 'carbs', label: 'Carbs g', width: 15 },
  { key: 'protein', label: 'Prot g', width: 15 },
  { key: 'fat', label: 'Fat g', width: 12 },
  { key: 'kcal', label: 'Kcal', width: 13 },
] as const;
type NutritionKey = (typeof NUTRITION_COLUMNS)[number]['key'];
const CELL_PAD_X = 2.8;
const CELL_PAD_Y = 1.5;
const DAY_BAR_H = 7;
const HEAD_H = 6;
const FONT = 'helvetica';

type Doc = jsPDF;

function font(doc: Doc, style: 'normal' | 'bold', size: number, color: string) {
  doc.setFont(FONT, style);
  doc.setFontSize(size);
  doc.setTextColor(color);
}

/** Draws the title, range, generated stamp and the type legend. Returns the y below the rule. */
function drawHeader(doc: Doc, options: ReportPdfOptions): number {
  const top = MARGIN_TOP;
  font(doc, 'bold', 22, INK);
  doc.text('Diabetes report', MARGIN_X, top, { baseline: 'top' });
  font(doc, 'bold', 13, INK);
  doc.text(formatRangeWithDays(options.from, options.to), MARGIN_X, top + 10.5, {
    baseline: 'top',
  });

  const right = PAGE_W - MARGIN_X;
  font(doc, 'normal', 9, MUTED);
  doc.text(`Generated ${formatGenerated(options.generatedAt, options.timeZone)}`, right, top + 1, {
    align: 'right',
    baseline: 'top',
  });
  // Legend: dots and labels, laid out right to left.
  font(doc, 'bold', 9, INK);
  let x = right;
  for (const type of [...includedTypes(options.types)].reverse()) {
    const label = TYPE_LABEL[type];
    const w = doc.getTextWidth(label);
    doc.setTextColor(INK);
    doc.text(label, x - w, top + 7, { baseline: 'top' });
    doc.setFillColor(TYPE_COLOR[type]);
    doc.circle(x - w - 2.2, top + 8.4, 1.2, 'F');
    x -= w + 2.2 + 1.2 + 3;
  }

  const ruleY = top + 18;
  doc.setDrawColor(INK);
  doc.setLineWidth(0.7);
  doc.line(MARGIN_X, ruleY, PAGE_W - MARGIN_X, ruleY);
  return ruleY + 4.5;
}

/** Draws the summary cards side by side. Returns the y below them. */
function drawSummary(doc: Doc, cards: SummaryCard[], y: number): number {
  if (cards.length === 0) return y;
  const gap = 3;
  const w = (CONTENT_W - gap * (cards.length - 1)) / cards.length;
  const textW = w - 7;
  font(doc, 'normal', 9, MUTED);
  const wrapped = cards.map((c) =>
    c.lines.flatMap((l) => doc.splitTextToSize(l, textW) as string[]),
  );
  const maxLines = Math.max(...wrapped.map((l) => l.length));
  const h = 1.4 + 3 + 3.5 + 1.5 + 8 + 1 + maxLines * 4.1 + 3;

  cards.forEach((card, i) => {
    const x = MARGIN_X + i * (w + gap);
    doc.setDrawColor(HAIRLINE);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, w, h, 1.5, 1.5, 'S');
    doc.setFillColor(TYPE_COLOR[card.type]);
    doc.rect(x, y, w, 1.4, 'F');

    const tx = x + 3.5;
    font(doc, 'bold', 8, MUTED);
    doc.text(card.title.toUpperCase(), tx, y + 4.4, { baseline: 'top' });
    font(doc, 'bold', 18, INK);
    doc.text(card.big, tx, y + 9.2, { baseline: 'top' });
    const bigW = doc.getTextWidth(card.big);
    font(doc, 'bold', 10, INK);
    doc.text(card.bigLabel, tx + bigW + 1.6, y + 11.7, { baseline: 'top' });
    font(doc, 'normal', 9, MUTED);
    (wrapped[i] ?? []).forEach((line, n) => {
      doc.text(line, tx, y + 19 + n * 4.1, { baseline: 'top' });
    });
  });
  return y + h + 6;
}

interface ColumnSpec {
  type: 'time' | 'nutrition' | ReportType;
  label: string;
  width: number;
  /** Set on nutrition columns. */
  nutrition?: NutritionKey;
}

function columnsFor(types: ReportTypes, withNutrition: boolean): ColumnSpec[] {
  const shown = includedTypes(types);
  const timeW = withNutrition ? NUTRITION_TIME_COL_W : TIME_COL_W;
  const nutritionW = withNutrition ? NUTRITION_COLUMNS.reduce((sum, c) => sum + c.width, 0) : 0;
  const rest = CONTENT_W - timeW - nutritionW;
  // With meals shown, glucose and insulin get narrow fixed columns and meals take the rest (as in the
  // approved design); otherwise the remaining columns share the width.
  const fixed: Partial<Record<ReportType, number>> = types.meals
    ? {
        glucose: withNutrition ? NUTRITION_GLUCOSE_COL_W : GLUCOSE_COL_W,
        insulin: withNutrition ? NUTRITION_INSULIN_COL_W : INSULIN_COL_W,
      }
    : {};
  const fixedTotal = shown.reduce((sum, t) => sum + (fixed[t] ?? 0), 0);
  const flexible = shown.filter((t) => fixed[t] === undefined).length;
  const flexW = (rest - fixedTotal) / Math.max(flexible, 1);
  return [
    { type: 'time', label: 'Time', width: timeW },
    ...shown.map((t) => ({ type: t, label: TYPE_LABEL[t], width: fixed[t] ?? flexW })),
    ...(withNutrition
      ? NUTRITION_COLUMNS.map((c) => ({
          type: 'nutrition' as const,
          label: c.label,
          width: c.width,
          nutrition: c.key,
        }))
      : []),
  ];
}

type CellDrawer = (x: number, y: number) => void;

/** How an entry's cell in `column` is drawn, plus its wrapped text lines (these only set the row height). */
function cellFor(
  doc: Doc,
  entry: LogEntry,
  column: ColumnSpec,
): { lines: string[]; draw: CellDrawer | null } {
  if (column.type === 'time') {
    return {
      lines: [entry.time],
      draw: (x, y) => {
        font(doc, 'normal', 9.5, MUTED);
        doc.text(entry.time, x, y, { baseline: 'top' });
      },
    };
  }
  if (column.type === 'nutrition' && column.nutrition) {
    const text = entry.meal?.nutrition?.[column.nutrition] ?? '';
    return {
      lines: [text || ' '],
      draw: text
        ? (x, y) => {
            font(doc, 'normal', 9, INK);
            doc.text(text, x, y, { baseline: 'top' });
          }
        : null,
    };
  }
  if (column.type === 'glucose' && entry.glucose) {
    const g = entry.glucose;
    return {
      lines: [g.value],
      draw: (x, y) => {
        font(doc, 'bold', 9.5, TYPE_COLOR.glucose);
        doc.text(g.value, x, y, { baseline: 'top' });
        let cx = x + doc.getTextWidth(g.value) + 1.2;
        font(doc, 'normal', 8.5, MUTED);
        doc.text(g.unit, cx, y + 0.2, { baseline: 'top' });
        if (g.low) {
          cx += doc.getTextWidth(g.unit) + 1.8;
          font(doc, 'bold', 7.5, ERROR);
          const w = doc.getTextWidth('low');
          doc.setDrawColor(ERROR);
          doc.setLineWidth(0.25);
          doc.roundedRect(cx, y - 0.2, w + 2, 3.9, 0.8, 0.8, 'S');
          doc.text('low', cx + 1, y + 0.5, { baseline: 'top' });
        }
      },
    };
  }
  if (column.type === 'insulin' && entry.insulin !== undefined) {
    const text = entry.insulin;
    return {
      lines: [text],
      draw: (x, y) => {
        const [num, ...rest] = text.split(' ');
        font(doc, 'bold', 9.5, TYPE_COLOR.insulin);
        doc.text(num ?? text, x, y, { baseline: 'top' });
        if (rest.length > 0) {
          font(doc, 'normal', 8.5, MUTED);
          doc.text(rest.join(' '), x + doc.getTextWidth(num ?? '') + 1.2, y + 0.2, {
            baseline: 'top',
          });
        }
      },
    };
  }
  if (column.type === 'meals' && entry.meal) {
    const { category, items } = entry.meal;
    font(doc, 'bold', 9.5, INK);
    const catW = doc.getTextWidth(category) + 1.6;
    // Helvetica has no Arabic glyphs: Arabic items use the embedded font (it covers Latin too), and are
    // reordered for display with the direction of the whole entry so wrapped lines stay consistent.
    const arabic = containsArabic(items);
    const itemFont = () => {
      font(doc, 'normal', 9.5, INK);
      if (arabic) doc.setFont(ARABIC_FONT, 'normal');
    };
    const textOptions = { baseline: 'top' as const, ...(arabic ? bidiOptions(isRtl(items)) : {}) };
    itemFont();
    const maxW = column.width - 2 * CELL_PAD_X;
    // First line shares the row with the bold category label; later lines use the full width.
    let firstLine: string;
    let rest: string[];
    if (arabic) {
      [firstLine = '', ...rest] = wrapShaped(doc, items, maxW - catW, maxW);
    } else {
      const first = doc.splitTextToSize(items, maxW - catW) as string[];
      firstLine = first[0] ?? '';
      const restText = items.slice(firstLine.length).trim();
      rest = restText ? (doc.splitTextToSize(restText, maxW) as string[]) : [];
    }
    const lines = [firstLine || ' ', ...rest];
    return {
      lines,
      draw: (x, y) => {
        font(doc, 'bold', 9.5, TYPE_COLOR.meals);
        doc.text(category, x, y, { baseline: 'top' });
        itemFont();
        doc.text(firstLine, x + catW, y, textOptions);
        rest.forEach((line, n) => doc.text(line, x, y + (n + 1) * 4.2, textOptions));
      },
    };
  }
  return { lines: [''], draw: null };
}

/** Draws one day: grey heading bar, then the table of its entries. Returns the y below it. */
async function drawDay(doc: Doc, day: DayGroup, columns: ColumnSpec[], y: number): Promise<number> {
  const { autoTable } = await import('jspdf-autotable');

  // Keep the bar together with the table header and at least one row.
  if (y + DAY_BAR_H + HEAD_H + 7 > PAGE_H - MARGIN_BOTTOM) {
    doc.addPage();
    y = MARGIN_TOP;
  }
  doc.setFillColor(DAY_FILL);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, DAY_BAR_H, 1, 1, 'F');
  font(doc, 'bold', 11, INK);
  doc.text(day.heading, MARGIN_X + 2.8, y + 1.9, { baseline: 'top' });
  font(doc, 'normal', 9, MUTED);
  doc.text(day.counts, PAGE_W - MARGIN_X - 2.8, y + 2.3, { align: 'right', baseline: 'top' });

  const drawers = new Map<string, CellDrawer>();
  const body = day.entries.map((entry, r) =>
    columns.map((column, c) => {
      const cell = cellFor(doc, entry, column);
      if (cell.draw) drawers.set(`${r}:${c}`, cell.draw);
      return cell.lines.join('\n');
    }),
  );

  autoTable(doc, {
    startY: y + DAY_BAR_H,
    margin: { left: MARGIN_X, right: MARGIN_X, top: MARGIN_TOP, bottom: MARGIN_BOTTOM },
    theme: 'plain',
    head: [columns.map((c) => c.label.toUpperCase())],
    body,
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    tableWidth: CONTENT_W,
    styles: {
      font: FONT,
      fontSize: 9.5,
      cellPadding: { top: CELL_PAD_Y, bottom: CELL_PAD_Y, left: CELL_PAD_X, right: CELL_PAD_X },
      minCellHeight: 6,
      lineWidth: 0,
      overflow: 'visible',
    },
    headStyles: { fontSize: 7.5, fontStyle: 'bold', minCellHeight: HEAD_H, valign: 'bottom' },
    columnStyles: Object.fromEntries(columns.map((c, i) => [i, { cellWidth: c.width }])),
    didParseCell: (data) => {
      if (data.section === 'head') {
        const column = columns[data.column.index];
        data.cell.styles.textColor =
          column && column.type !== 'time'
            ? TYPE_COLOR[column.type === 'nutrition' ? 'meals' : column.type]
            : MUTED;
      }
    },
    willDrawCell: (data) => {
      // Body cells are drawn by hand (mixed weights and colours); keep the table from drawing them too.
      if (data.section === 'body' && drawers.has(`${data.row.index}:${data.column.index}`)) {
        data.cell.text = [];
      }
    },
    didDrawCell: (data) => {
      const { cell, section } = data;
      if (section === 'body') {
        drawers.get(`${data.row.index}:${data.column.index}`)?.(
          cell.x + CELL_PAD_X,
          cell.y + CELL_PAD_Y + 0.4,
        );
      }
      doc.setDrawColor(section === 'head' ? HAIRLINE : ROW_LINE);
      doc.setLineWidth(0.2);
      doc.line(cell.x, cell.y + cell.height, cell.x + cell.width, cell.y + cell.height);
    },
  });

  const finalY = (doc as Doc & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  return finalY + 5;
}

function drawFooters(doc: Doc, rangeLabel: string) {
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    const y = PAGE_H - 10;
    doc.setDrawColor(HAIRLINE);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X, y - 2.5, PAGE_W - MARGIN_X, y - 2.5);
    font(doc, 'normal', 8, MUTED);
    doc.text(`Diabetes report · ${rangeLabel}`, MARGIN_X, y, { baseline: 'top' });
    doc.text(`Page ${page} of ${pages}`, PAGE_W - MARGIN_X, y, { align: 'right', baseline: 'top' });
  }
}

/**
 * Builds the report as an A4 PDF. jsPDF is loaded on demand so it stays out of the main bundle.
 * Nothing is stored anywhere; the caller decides what to do with the Blob.
 */
export async function buildReportPdf(data: ReportData, options: ReportPdfOptions): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  doc.setProperties({ title: `Diabetes report ${formatRangeLabel(options.from, options.to)}` });
  if (options.types.meals && data.meals.some((m) => containsArabic(m.description))) {
    await addArabicFont(doc);
  }

  const days = daysInRange(options.from, options.to);
  let y = drawHeader(doc, options);
  y = drawSummary(doc, buildSummaryCards(data, options.types, days), y);

  font(doc, 'bold', 12, INK);
  doc.text('Daily log', MARGIN_X, y, { baseline: 'top' });
  y += 8;

  const columns = columnsFor(options.types, reportHasNutrition(data, options.types));
  for (const day of buildDayGroups(data, options.types)) {
    y = await drawDay(doc, day, columns, y);
  }

  font(doc, 'normal', 8.5, MUTED);
  const noteText = reportHasEstimates(data, options.types)
    ? `${REPORT_NOTE} ${ESTIMATE_NOTE}`
    : REPORT_NOTE;
  const note = doc.splitTextToSize(noteText, CONTENT_W) as string[];
  if (y + note.length * 3.8 > PAGE_H - MARGIN_BOTTOM) {
    doc.addPage();
    y = MARGIN_TOP;
  }
  doc.text(note, MARGIN_X, y + 1, { baseline: 'top' });

  drawFooters(doc, formatRangeLabel(options.from, options.to));
  return doc.output('blob');
}

/** Saves a Blob through a temporary link, then releases it. */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
