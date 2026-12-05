import * as XLSX from 'xlsx';
import type { BrandId, CategoryId, ParsedRequisitionRow } from '../types/sampling';

function normalizeCell(value: unknown): string {
  if (value == null) return '';
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const yyyy = value.getFullYear();
    const mm = String(value.getMonth() + 1).padStart(2, '0');
    const dd = String(value.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  return String(value).replace(/\r?\n/g, ' ').trim();
}

export function detectBrand(rawText: string, fallback: BrandId = 'levis'): BrandId {
  const text = rawText.toLowerCase();
  if (text.includes('orbico')) return 'orbico';
  if (text.includes('liverpool')) return 'liverpool';
  if (text.includes("levi's") || text.includes('levis') || text.includes('levi ')) return 'levis';
  return fallback;
}

export function detectCategory(brand: BrandId, sampleTypeRaw: string, sheetContext = ''): CategoryId {
  const combined = `${sampleTypeRaw} ${sheetContext}`.toLowerCase();
  const sampleType = sampleTypeRaw.toLowerCase();

  if (brand === 'levis') {
    if (
      /\bgll\b/.test(sampleType) ||
      /\blf\b/.test(sampleType) ||
      /\bms\b/.test(sampleType) ||
      sampleType.includes('line freeze') ||
      sampleType.includes('global line') ||
      sampleType.includes('merchandising sample') ||
      sampleType.includes('market sample')
    ) {
      return 'gll_lf_ms';
    }
    if (
      sampleType.includes('on-site proto') ||
      sampleType.includes('onsite proto') ||
      sampleType.includes('first proto') ||
      sampleType.includes('1st proto') ||
      sampleType.includes('proto')
    ) {
      return 'proto';
    }
    if (
      sampleType.includes('sealer') ||
      sampleType.includes('fit') ||
      /\bft\b/.test(sampleType) ||
      /\bfdu\b/.test(sampleType) ||
      sampleType.includes('test') ||
      sampleType.includes('dev')
    ) {
      return 'general';
    }
    if (/\bgll\b|\blf\b|\bms\b/.test(combined)) return 'gll_lf_ms';
    if (combined.includes('proto')) return 'proto';
    return 'general';
  }

  // Orbico & Liverpool
  if (
    sampleType.includes('proto') ||
    sampleType.includes('first proto') ||
    sampleType.includes('1st proto')
  ) {
    return 'proto';
  }
  if (
    /\bcs\b/.test(sampleType) ||
    /\bsms\b/.test(sampleType) ||
    sampleType.includes('cs/sms') ||
    sampleType.includes('salesman') ||
    sampleType.includes('counter sample')
  ) {
    return 'cs_sms';
  }
  if (sampleType.includes('test') || sampleType.includes('dev')) {
    return 'general';
  }
  if (combined.includes('cs/sms') || /\bsms\b/.test(combined)) return 'cs_sms';
  if (combined.includes('proto')) return 'proto';
  return 'general';
}

export function extractFabricCode(fabricText: string, explicitCode = ''): {
  fabricCode: string;
  fabricDetails: string;
} {
  const cleanExplicit = explicitCode.trim();
  const cleanText = fabricText.trim();
  if (cleanExplicit) {
    return { fabricCode: cleanExplicit, fabricDetails: cleanText || cleanExplicit };
  }
  const faMatch = cleanText.match(/\b(FA[A-Z0-9-]{4,}|FAB[-_]?[A-Z0-9-]+|[A-Z]{2}\d{5,})\b/i);
  if (faMatch) {
    return {
      fabricCode: faMatch[1].toUpperCase(),
      fabricDetails: cleanText,
    };
  }
  const firstToken = cleanText.split(/\s+/)[0] ?? '';
  return {
    fabricCode: firstToken.slice(0, 32),
    fabricDetails: cleanText,
  };
}

function findHeaderRowIndex(rows: string[][]): number {
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    const joined = rows[i].map((c) => c.toLowerCase()).join(' | ');
    const hasPc = joined.includes('pc9') || joined.includes('pc5') || joined.includes('style');
    const hasSupporting =
      joined.includes('color') ||
      joined.includes('colour') ||
      joined.includes('fabric') ||
      joined.includes('sample type') ||
      joined.includes('fa code') ||
      joined.includes('deadline') ||
      joined.includes('delivery');
    if (hasPc && hasSupporting) {
      return i;
    }
  }
  return -1;
}

function findColumnIndex(headers: string[], candidates: string[]): number {
  const normalized = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
  for (const candidate of candidates) {
    const exact = normalized.findIndex((h) => h === candidate);
    if (exact !== -1) return exact;
  }
  for (const candidate of candidates) {
    const partial = normalized.findIndex((h) => h.includes(candidate));
    if (partial !== -1) return partial;
  }
  return -1;
}

function extractSheetMetadata(rows: string[][], headerIndex: number): {
  buyer: string;
  merchandiser: string;
  sheetDate: string;
  contextText: string;
} {
  let buyer = '';
  let merchandiser = '';
  let sheetDate = '';
  const contextParts: string[] = [];

  const limit = headerIndex > 0 ? headerIndex : Math.min(rows.length, 8);
  for (let r = 0; r < limit; r++) {
    const row = rows[r];
    contextParts.push(row.join(' '));
    for (let c = 0; c < row.length; c++) {
      const cell = row[c].toLowerCase().trim();
      const nextVal = row.slice(c + 1).find((v) => v.trim().length > 0)?.trim() ?? '';

      if (!buyer && (cell.startsWith('buyer') || cell.startsWith('brand'))) {
        buyer = cell.includes(':') && cell.split(':')[1].trim() ? row[c].split(':')[1].trim() : nextVal;
      }
      if (!merchandiser && cell.startsWith('merchandiser')) {
        merchandiser =
          cell.includes(':') && cell.split(':')[1].trim() ? row[c].split(':')[1].trim() : nextVal;
      }
      if (!sheetDate && (cell === 'date:' || cell === 'date' || cell.startsWith('req date'))) {
        sheetDate = nextVal;
      }
    }
  }

  return {
    buyer,
    merchandiser,
    sheetDate,
    contextText: contextParts.join(' '),
  };
}

export function parseRequisitionMatrix(
  rawRows: unknown[][],
  fileName = ''
): {
  rows: ParsedRequisitionRow[];
  detectedBrand: BrandId;
  detectedMerchandiser: string;
  warnings: string[];
} {
  const rows: string[][] = rawRows.map((row) =>
    Array.isArray(row) ? row.map((cell) => normalizeCell(cell)) : []
  );
  const warnings: string[] = [];
  const headerIdx = findHeaderRowIndex(rows);

  if (headerIdx === -1) {
    return {
      rows: [],
      detectedBrand: detectBrand(fileName),
      detectedMerchandiser: '',
      warnings: [
        'Could not locate a header row containing PC9/PC5, Color, Fabric, or Sample Type.',
      ],
    };
  }

  const meta = extractSheetMetadata(rows, headerIdx);
  const sheetBrand = detectBrand(`${meta.buyer} ${meta.contextText} ${fileName}`, 'levis');
  const headers = rows[headerIdx];

  const colBrand = findColumnIndex(headers, ['buyer', 'brand']);
  const colCategory = findColumnIndex(headers, ['category', 'sub category', 'subcategory', 'section']);
  const colPc5 = findColumnIndex(headers, ['pc5', 'style no', 'style']);
  const colPc9 = findColumnIndex(headers, ['pc9', 'style color', 'sku', 'article']);
  const colGender = findColumnIndex(headers, ['gender', 'dept', 'department']);
  const colColor = findColumnIndex(headers, ['color', 'colour', 'wash', 'shade']);
  const colFaCode = findColumnIndex(headers, ['fa code', 'fabric code', 'fab code', 'fa no', 'fa#']);
  const colFabric = findColumnIndex(headers, ['fabric', 'fabrication', 'fabric details']);
  const colSampleType = findColumnIndex(headers, ['sample type', 'type', 'stage type', 'sample']);
  const colSize = findColumnIndex(headers, ['size']);
  const colQty = findColumnIndex(headers, ['sample copy', 'qty', 'quantity', 'pcs', 'copies']);
  const colDeadline = findColumnIndex(headers, [
    'deadline',
    'delivery date',
    'target date',
    'due date',
    'ex factory',
    'req date',
  ]);
  const colMerchandiser = findColumnIndex(headers, ['merchandiser', 'merchant', 'owner']);
  const colRemarks = findColumnIndex(headers, ['remarks', 'remark', 'notes', 'comment']);

  const parsed: ParsedRequisitionRow[] = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    const nonEmptyCells = row.filter((c) => c.length > 0);
    if (nonEmptyCells.length === 0) {
      if (parsed.length > 0) {
        // Check if next non-empty line starts the trim checklist ("Item Description" / "Total")
        continue;
      }
      continue;
    }

    const rowJoinedLower = nonEmptyCells.join(' ').toLowerCase();
    if (
      rowJoinedLower.startsWith('total') ||
      rowJoinedLower.includes('item description') ||
      rowJoinedLower.includes('washing instruction') ||
      rowJoinedLower.includes('check list of fabric')
    ) {
      break;
    }

    const pc5 = colPc5 >= 0 ? row[colPc5] ?? '' : '';
    const pc9 = colPc9 >= 0 ? row[colPc9] ?? '' : '';
    const color = colColor >= 0 ? row[colColor] ?? '' : '';
    const rawFabric = colFabric >= 0 ? row[colFabric] ?? '' : '';
    const rawFaCode = colFaCode >= 0 ? row[colFaCode] ?? '' : '';
    const sampleType = colSampleType >= 0 ? row[colSampleType] ?? '' : '';

    if (!pc9 && !pc5) {
      continue;
    }

    const rowBrandText = colBrand >= 0 ? row[colBrand] ?? '' : '';
    const brand = rowBrandText ? detectBrand(rowBrandText, sheetBrand) : sheetBrand;

    const categoryHint = colCategory >= 0 ? row[colCategory] ?? '' : '';
    const category = detectCategory(
      brand,
      `${sampleType} ${categoryHint}`.trim(),
      `${fileName} ${meta.contextText}`
    );

    const { fabricCode, fabricDetails } = extractFabricCode(rawFabric, rawFaCode);
    const qtyRaw = colQty >= 0 ? row[colQty] ?? '' : '';
    const qtyNum = Number.parseInt(qtyRaw.replace(/[^0-9]/g, ''), 10);
    const deadlineCell = colDeadline >= 0 ? row[colDeadline] ?? '' : '';

    parsed.push({
      tempId: `import-${r}-${pc9 || pc5}`,
      brand,
      category,
      sampleType: sampleType || (category === 'proto' ? 'Proto Sample' : 'General Sample'),
      pc5: pc5 || (pc9.includes('-') ? pc9.split('-')[0] : ''),
      pc9: pc9 || pc5,
      color,
      fabricCode,
      fabricDetails,
      gender: colGender >= 0 ? row[colGender] ?? '' : '',
      size: colSize >= 0 ? row[colSize] ?? '' : '',
      qty: Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 1,
      merchandiser: (colMerchandiser >= 0 ? row[colMerchandiser] : '') || meta.merchandiser,
      deadline: deadlineCell || meta.sheetDate,
      remarks: colRemarks >= 0 ? row[colRemarks] ?? '' : '',
    });
  }

  if (parsed.length === 0) {
    warnings.push('Header row found, but no sample rows with PC5 or PC9 values were extracted.');
  }

  return {
    rows: parsed,
    detectedBrand: sheetBrand,
    detectedMerchandiser: meta.merchandiser,
    warnings,
  };
}

export async function parseExcelOrCsvFile(file: File): Promise<{
  rows: ParsedRequisitionRow[];
  detectedBrand: BrandId;
  detectedMerchandiser: string;
  warnings: string[];
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const allRows: ParsedRequisitionRow[] = [];
  const warnings: string[] = [];
  let detectedBrand: BrandId = detectBrand(file.name);
  let detectedMerchandiser = '';

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) continue;
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      blankrows: true,
    });
    const result = parseRequisitionMatrix(matrix, `${file.name} ${sheetName}`);
    if (result.rows.length > 0) {
      allRows.push(...result.rows);
      detectedBrand = result.detectedBrand;
      if (!detectedMerchandiser && result.detectedMerchandiser) {
        detectedMerchandiser = result.detectedMerchandiser;
      }
    } else if (workbook.SheetNames.length === 1) {
      warnings.push(...result.warnings);
    }
  }

  if (allRows.length === 0 && warnings.length === 0) {
    warnings.push('No sample rows were detected in any worksheet of this file.');
  }

  return {
    rows: allRows,
    detectedBrand,
    detectedMerchandiser,
    warnings,
  };
}

export function downloadRequisitionTemplate(): void {
  const rows = [
    ['DEKKO ISHO GROUP', '', '', '', '', '', '', '', '', ''],
    ['Sample Requisition', '', '', '', '', '', '', '', '', ''],
    ['Buyer:', "Levi's", '', '', '', '', '', 'DGL', 'Date:', '2026-12-20'],
    ['Merchandiser:', 'Ratul', '', '', '', '', '', '', 'REF:', 'H127'],
    [
      'PC5',
      'PC9',
      'Gender',
      'Color',
      'Fabric',
      'Sample Type',
      'Size',
      'Sample Copy',
      'Delivery Date',
      'Remarks',
    ],
    [
      '0084U',
      '0084U-0016',
      "Women's",
      'DA0GMB Sandra Stripe CLOUD DANCER',
      'FA160532 Y/D PLAINWEAVE LINEN/ECOVERO/CTTN 4.1OZ',
      'Test Sample',
      'As per TP',
      3,
      '2026-12-18',
      'Standard wash',
    ],
    [
      '00A9S',
      '00A9S-0002',
      "Men's",
      '0002 INDIGO RIGID',
      'FA160410 12.5OZ DENIM TWILL',
      'GLL Sample',
      '32x32',
      4,
      '2026-12-22',
      'GLL line freeze review',
    ],
    [
      'ORB21',
      'ORB21-0104',
      "Women's",
      'WASHED STONE',
      'FA220190 STRETCH DENIM 10.5OZ',
      'CS/SMS Sample',
      'M',
      2,
      '2026-12-24',
      'Orbico SMS batch',
    ],
  ];

  const sheet = XLSX.utils.aoa_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Requisition');
  XLSX.writeFile(workbook, 'Sample_Requisition_Template.xlsx');
}
