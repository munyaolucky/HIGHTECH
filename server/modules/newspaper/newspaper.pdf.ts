import type { NewspaperArticle, NewspaperAuthor, NewspaperEdition, NewspaperSettings } from './newspaper.types.ts';

function sanitizePdfText(value: string): string {
  return String(value ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = sanitizePdfText(text).replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface PdfLine {
  text: string;
  size: number;
  bold?: boolean;
  colorRgb: [number, number, number];
  leading: number;
  ruleAfter?: boolean;
}

function buildMultiPagePdf(lines: PdfLine[], footerLabel: string): Buffer {
  const pageWidth = 595; // A4 pt
  const pageHeight = 842; // A4 pt
  const marginX = 48;
  const topY = 786;
  const bottomY = 58;

  const pages: string[] = [];
  let stream = '';
  let y = topY;

  const flushPage = () => {
    // Footer hairline + label
    stream += '0.78 0.74 0.68 RG 0.6 w 48 44 m 547 44 l S\n';
    stream += 'BT /F1 8 Tf 0.35 0.40 0.46 rg 48 31 Td (';
    stream += sanitizePdfText(`${footerLabel}   |   Page ${pages.length + 1}`);
    stream += ') Tj ET\n';
    pages.push(stream);
    stream = '';
    y = topY;
  };

  for (const line of lines) {
    if (y - line.leading < bottomY) {
      flushPage();
    }
    const fontKey = line.bold ? '/F2' : '/F1';
    const [r, g, b] = line.colorRgb;
    if (line.text) {
      stream += `BT ${fontKey} ${line.size} Tf ${r.toFixed(2)} ${g.toFixed(2)} ${b.toFixed(2)} rg ${marginX} ${y.toFixed(1)} Td (${sanitizePdfText(line.text)}) Tj ET\n`;
    }
    y -= line.leading;
    if (line.ruleAfter) {
      stream += `0.72 0.20 0.20 RG 1.2 w ${marginX} ${(y + 6).toFixed(1)} m ${(pageWidth - marginX)} ${(y + 6).toFixed(1)} l S\n`;
      y -= 8;
    }
  }
  flushPage();

  // Assemble PDF objects
  const objects: string[] = [];
  const addObject = (body: string) => {
    objects.push(body);
    return objects.length; // 1-based
  };

  const catalogId = addObject(''); // placeholder 1
  const pagesId = addObject(''); // placeholder 2
  const fontRegularId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>');

  const pageIds: number[] = [];
  for (const pageStream of pages) {
    const contentBytes = Buffer.byteLength(pageStream, 'utf8');
    const contentId = addObject(`<< /Length ${contentBytes} >>\nstream\n${pageStream}endstream`);
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  let byteOffset = Buffer.byteLength(chunks[0], 'utf8');

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteOffset);
    const entry = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    chunks.push(entry);
    byteOffset += Buffer.byteLength(entry, 'utf8');
  }

  const xrefOffset = byteOffset;
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(xref, trailer);

  return Buffer.from(chunks.join(''), 'utf8');
}

export function generateEditionPdfBuffer(params: {
  settings: NewspaperSettings;
  edition: NewspaperEdition;
  articles: NewspaperArticle[];
  authorsById: Map<string, NewspaperAuthor>;
  categoriesBySlug: Map<string, string>;
}): Buffer {
  const { settings, edition, articles, authorsById, categoriesBySlug } = params;
  const navy: [number, number, number] = [0.06, 0.18, 0.31];
  const crimson: [number, number, number] = [0.72, 0.2, 0.2];
  const ink: [number, number, number] = [0.12, 0.16, 0.22];
  const muted: [number, number, number] = [0.35, 0.4, 0.48];

  const lines: PdfLine[] = [
    { text: settings.institutionName.toUpperCase(), size: 9, bold: false, colorRgb: muted, leading: 14 },
    { text: settings.publicationName.toUpperCase(), size: 28, bold: true, colorRgb: navy, leading: 32 },
    {
      text: `${edition.volume}  |  ${edition.issueNumber}  |  ${edition.title}`,
      size: 10,
      bold: false,
      colorRgb: crimson,
      leading: 16,
      ruleAfter: true,
    },
    { text: settings.tagline, size: 10, bold: false, colorRgb: muted, leading: 18 },
  ];

  for (const l of wrapText(edition.summary, 86)) {
    lines.push({ text: l, size: 10.5, bold: false, colorRgb: ink, leading: 15 });
  }
  lines.push({ text: '', size: 8, colorRgb: ink, leading: 10 });
  lines.push({ text: 'IN THIS EDITION', size: 11, bold: true, colorRgb: navy, leading: 16 });
  for (const item of edition.highlights) {
    for (const l of wrapText(`- ${item}`, 84)) {
      lines.push({ text: l, size: 10, colorRgb: ink, leading: 14 });
    }
  }
  lines.push({ text: '', size: 8, colorRgb: ink, leading: 12 });

  for (const article of articles) {
    const categoryName = categoriesBySlug.get(article.categorySlug) ?? article.categorySlug;
    const author = authorsById.get(article.authorId);
    const pubDate = article.publishedAt ? article.publishedAt.slice(0, 10) : article.createdAt.slice(0, 10);

    lines.push({
      text: `${categoryName.toUpperCase()}  |  ${pubDate}  |  ${article.readTimeMinutes} min read`,
      size: 8.5,
      colorRgb: crimson,
      leading: 14,
    });
    for (const l of wrapText(article.title, 60)) {
      lines.push({ text: l, size: 15, bold: true, colorRgb: navy, leading: 19 });
    }
    if (author) {
      lines.push({ text: `By ${author.name}, ${author.role}`, size: 9, colorRgb: muted, leading: 14 });
    }
    for (const paragraph of article.bodyParagraphs) {
      for (const l of wrapText(paragraph, 88)) {
        lines.push({ text: l, size: 10, colorRgb: ink, leading: 14 });
      }
      lines.push({ text: '', size: 6, colorRgb: ink, leading: 7 });
    }
    if (article.pullQuote) {
      for (const l of wrapText(`"${article.pullQuote}"`, 76)) {
        lines.push({ text: l, size: 10.5, bold: true, colorRgb: navy, leading: 14 });
      }
      lines.push({ text: '', size: 6, colorRgb: ink, leading: 8 });
    }
    lines.push({ text: '', size: 6, colorRgb: ink, leading: 10, ruleAfter: true });
  }

  lines.push({ text: settings.printerNotice, size: 9, colorRgb: muted, leading: 14 });
  return buildMultiPagePdf(lines, `${settings.publicationName} - ${edition.title} (${edition.issueNumber})`);
}

export function generateArticlePdfBuffer(params: {
  settings: NewspaperSettings;
  article: NewspaperArticle;
  author?: NewspaperAuthor;
  categoryName: string;
}): Buffer {
  const { settings, article, author, categoryName } = params;
  const navy: [number, number, number] = [0.06, 0.18, 0.31];
  const crimson: [number, number, number] = [0.72, 0.2, 0.2];
  const ink: [number, number, number] = [0.12, 0.16, 0.22];
  const muted: [number, number, number] = [0.35, 0.4, 0.48];
  const pubDate = article.publishedAt ? article.publishedAt.slice(0, 10) : article.createdAt.slice(0, 10);

  const lines: PdfLine[] = [
    { text: settings.publicationName.toUpperCase(), size: 18, bold: true, colorRgb: navy, leading: 22 },
    { text: `${categoryName.toUpperCase()}  |  ${pubDate}  |  ${article.readTimeMinutes} min read`, size: 9, colorRgb: crimson, leading: 15, ruleAfter: true },
  ];

  for (const l of wrapText(article.title, 54)) {
    lines.push({ text: l, size: 19, bold: true, colorRgb: navy, leading: 24 });
  }
  lines.push({ text: '', size: 6, colorRgb: ink, leading: 6 });
  for (const l of wrapText(article.subtitle, 80)) {
    lines.push({ text: l, size: 11.5, colorRgb: muted, leading: 16 });
  }
  lines.push({ text: '', size: 6, colorRgb: ink, leading: 6 });
  if (author) {
    lines.push({ text: `By ${author.name} - ${author.role} (${author.department})`, size: 9.5, colorRgb: ink, leading: 15 });
  }
  lines.push({ text: '', size: 8, colorRgb: ink, leading: 10 });

  for (const p of article.bodyParagraphs) {
    for (const l of wrapText(p, 88)) {
      lines.push({ text: l, size: 10.5, colorRgb: ink, leading: 15 });
    }
    lines.push({ text: '', size: 6, colorRgb: ink, leading: 8 });
  }

  if (article.pullQuote) {
    lines.push({ text: '', size: 6, colorRgb: ink, leading: 6 });
    for (const l of wrapText(`"${article.pullQuote}"`, 74)) {
      lines.push({ text: l, size: 11.5, bold: true, colorRgb: navy, leading: 16 });
    }
    if (article.pullQuoteAttribution) {
      lines.push({ text: `- ${article.pullQuoteAttribution}`, size: 9.5, colorRgb: crimson, leading: 14 });
    }
  }

  lines.push({ text: '', size: 8, colorRgb: ink, leading: 14, ruleAfter: true });
  lines.push({ text: settings.printerNotice, size: 8.5, colorRgb: muted, leading: 12 });

  return buildMultiPagePdf(lines, `${settings.publicationName} - ${article.title.slice(0, 48)}`);
}
