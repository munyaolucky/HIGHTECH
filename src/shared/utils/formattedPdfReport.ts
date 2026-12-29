import { jsPDF } from 'jspdf';

export interface PdfKeyValueMeta {
  label: string;
  value: string;
}

export interface PdfKpiItem {
  label: string;
  value: string;
  hint?: string;
}

export interface PdfTableColumn {
  header: string;
  /** Relative width weight (default 1) */
  width?: number;
  align?: 'left' | 'right' | 'center';
}

export interface PdfTableSection {
  title: string;
  subtitle?: string;
  columns: PdfTableColumn[];
  rows: Array<Array<string | number | null | undefined>>;
  emptyMessage?: string;
}

export interface FormattedPdfReportOptions {
  title: string;
  subtitle?: string;
  institutionName?: string;
  reference?: string;
  generatedBy?: string;
  generatedAt?: string;
  meta?: PdfKeyValueMeta[];
  kpis?: PdfKpiItem[];
  sections: PdfTableSection[];
  footerNote?: string;
  orientation?: 'portrait' | 'landscape';
}

const DEFAULT_INSTITUTION = 'HIGHTECH INTERNATIONAL COLLEGE';
const NAVY: [number, number, number] = [11, 33, 64];
const RED: [number, number, number] = [217, 35, 50];
const SLATE_DARK: [number, number, number] = [30, 41, 59];
const SLATE_MUTED: [number, number, number] = [100, 116, 139];
const BORDER: [number, number, number] = [226, 232, 240];
const SURFACE_ALT: [number, number, number] = [248, 250, 252];

export function sanitizePdfFilename(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 80);
  return cleaned || 'Hightech-Report';
}

function safeText(val: string | number | null | undefined): string {
  if (val === null || val === undefined || val === '') return '—';
  // Replace non-ASCII symbols unsupported by core Helvetica fonts cleanly
  return String(val)
    .replace(/\u2014|\u2013/g, '-')
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ');
}

/**
 * Generates a formatted A4 PDF report or statement with institutional masthead,
 * metadata strip, KPI cards, paginated multi-column tables, and page numbers.
 */
export function buildFormattedReportPdf(options: FormattedPdfReportOptions): jsPDF {
  const orientation = options.orientation ?? 'portrait';
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 52;

  const institution = safeText(options.institutionName || DEFAULT_INSTITUTION);
  const generatedAtLabel = safeText(
    options.generatedAt || new Date().toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' }),
  );

  let y = 0;

  // Institutional Masthead Band
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, pageWidth, 82, 'F');
  doc.setFillColor(...RED);
  doc.rect(0, 82, pageWidth, 3, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(institution.toUpperCase(), marginX, 28);

  doc.setFontSize(17);
  const titleLines = doc.splitTextToSize(safeText(options.title), contentWidth - 150) as string[];
  doc.text(titleLines[0] || 'Official Report', marginX, 52);

  if (options.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(203, 213, 225);
    doc.text(safeText(options.subtitle).slice(0, 110), marginX, 68);
  }

  // Right-aligned reference & timestamp block inside header
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(226, 232, 240);
  if (options.reference) {
    doc.text(`Ref: ${safeText(options.reference)}`, pageWidth - marginX, 34, { align: 'right' });
  }
  doc.text(`Generated: ${generatedAtLabel}`, pageWidth - marginX, 49, { align: 'right' });
  if (options.generatedBy) {
    doc.text(`Prepared by: ${safeText(options.generatedBy)}`, pageWidth - marginX, 64, { align: 'right' });
  }

  y = 104;

  // Metadata Strip
  if (options.meta && options.meta.length > 0) {
    const perRow = Math.min(options.meta.length, 3);
    const colW = contentWidth / perRow;
    const rows = Math.ceil(options.meta.length / perRow);
    const stripHeight = rows * 28 + 14;

    doc.setFillColor(...SURFACE_ALT);
    doc.setDrawColor(...BORDER);
    doc.roundedRect(marginX, y, contentWidth, stripHeight, 4, 4, 'FD');

    options.meta.forEach((item, idx) => {
      const r = Math.floor(idx / perRow);
      const c = idx % perRow;
      const mx = marginX + c * colW + 10;
      const my = y + 18 + r * 28;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(safeText(item.label).toUpperCase(), mx, my);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...SLATE_DARK);
      const clipped = doc.splitTextToSize(safeText(item.value), colW - 20) as string[];
      doc.text(clipped[0] || '—', mx, my + 12);
    });

    y += stripHeight + 16;
  }

  // KPI Summary Strip
  if (options.kpis && options.kpis.length > 0) {
    const count = Math.min(options.kpis.length, 4);
    const gap = 10;
    const cardW = (contentWidth - gap * (count - 1)) / count;
    const cardH = 52;

    options.kpis.slice(0, 4).forEach((kpi, idx) => {
      const kx = marginX + idx * (cardW + gap);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...BORDER);
      doc.roundedRect(kx, y, cardW, cardH, 4, 4, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(safeText(kpi.label), kx + 10, y + 16);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(...NAVY);
      const valText = doc.splitTextToSize(safeText(kpi.value), cardW - 20) as string[];
      doc.text(valText[0] || '—', kx + 10, y + 34);

      if (kpi.hint) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7);
        doc.setTextColor(...SLATE_MUTED);
        const hintText = doc.splitTextToSize(safeText(kpi.hint), cardW - 20) as string[];
        doc.text(hintText[0] || '', kx + 10, y + 45);
      }
    });

    y += cardH + 18;
  }

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      y = 44;
      return true;
    }
    return false;
  };

  // Sections & Tables
  for (const section of options.sections) {
    ensureSpace(64);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...NAVY);
    doc.text(safeText(section.title), marginX, y);
    y += 6;

    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 10;

    if (section.subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(safeText(section.subtitle), marginX, y + 2);
      y += 14;
    }

    const colCount = Math.max(section.columns.length, 1);
    const totalWeight = section.columns.reduce((sum, col) => sum + (col.width ?? 1), 0) || colCount;
    const colWidths = section.columns.map((col) => ((col.width ?? 1) / totalWeight) * contentWidth);

    const drawTableHeader = () => {
      doc.setFillColor(...NAVY);
      doc.rect(marginX, y, contentWidth, 22, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(255, 255, 255);

      let cx = marginX;
      section.columns.forEach((col, i) => {
        const w = colWidths[i];
        const align = col.align ?? 'left';
        const tx = align === 'right' ? cx + w - 6 : align === 'center' ? cx + w / 2 : cx + 6;
        doc.text(safeText(col.header), tx, y + 14, { align });
        cx += w;
      });
      y += 22;
    };

    drawTableHeader();

    if (section.rows.length === 0) {
      doc.setFillColor(...SURFACE_ALT);
      doc.setDrawColor(...BORDER);
      doc.rect(marginX, y, contentWidth, 24, 'FD');
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(...SLATE_MUTED);
      doc.text(safeText(section.emptyMessage || 'No records available for this section.'), marginX + 10, y + 15);
      y += 38;
      continue;
    }

    section.rows.forEach((row, rowIndex) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);

      const wrappedCells = section.columns.map((_col, ci) => {
        const text = safeText(row[ci]);
        return doc.splitTextToSize(text, Math.max(colWidths[ci] - 12, 24)) as string[];
      });
      const maxLines = Math.max(...wrappedCells.map((lines) => Math.max(lines.length, 1)), 1);
      const rowHeight = maxLines * 11 + 8;

      if (ensureSpace(rowHeight + 6)) {
        drawTableHeader();
      }

      if (rowIndex % 2 === 1) {
        doc.setFillColor(...SURFACE_ALT);
        doc.rect(marginX, y, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.5);
      doc.line(marginX, y + rowHeight, pageWidth - marginX, y + rowHeight);

      doc.setTextColor(...SLATE_DARK);
      let cx = marginX;
      section.columns.forEach((col, ci) => {
        const w = colWidths[ci];
        const align = col.align ?? 'left';
        const tx = align === 'right' ? cx + w - 6 : align === 'center' ? cx + w / 2 : cx + 6;
        doc.text(wrappedCells[ci], tx, y + 12, { align });
        cx += w;
      });

      y += rowHeight;
    });

    y += 18;
  }

  // Footers & Page Numbers
  const totalPages = doc.getNumberOfPages();
  const footerNote = safeText(
    options.footerNote ||
      'Computer-generated official document. Verify institutional authenticity via the college portal.',
  );

  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.75);
    doc.line(marginX, pageHeight - 34, pageWidth - marginX, pageHeight - 34);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(footerNote, marginX, pageHeight - 20);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 20, { align: 'right' });
  }

  return doc;
}

export function exportFormattedReportPdfBytes(options: FormattedPdfReportOptions): Uint8Array {
  const doc = buildFormattedReportPdf(options);
  return new Uint8Array(doc.output('arraybuffer'));
}

export function downloadFormattedReportPdf(
  options: FormattedPdfReportOptions,
  baseFileName?: string,
): string {
  const doc = buildFormattedReportPdf(options);
  const dateToken = new Date().toISOString().slice(0, 10);
  const fileName = `${sanitizePdfFilename(baseFileName || options.title)}-${dateToken}.pdf`;
  doc.save(fileName);
  return fileName;
}
