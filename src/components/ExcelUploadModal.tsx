import React, { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { BrandId, CategoryId, ParsedRequisitionRow } from '../types/sampling';
import { BRANDS, getBrandById } from '../utils/samplingConfig';
import {
  downloadRequisitionTemplate,
  parseExcelOrCsvFile,
  parseRequisitionMatrix,
} from '../utils/excelParser';

interface ExcelUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportRows: (rows: ParsedRequisitionRow[]) => void;
}

const SAMPLE_H127_MATRIX: unknown[][] = [
  ['DEKKO ISHO GROUP', '', '', '', '', '', '', '', '', ''],
  ['Sample Requisition', '', '', '', '', '', '', '', '', ''],
  ['Buyer:', "Levi's", '', '', '', '', '', 'DGL', 'Date:', '2026-12-18'],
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
    'DA0GMB Sandra Stripe CLOUD DANCER Stripe ST0087_WT_H127',
    'FA160532 Y/D PLAINWEAVE LINEN/ECOVERO/CTTN 4.1OZ',
    'Test Sample',
    'As per TP',
    3,
    '2026-12-18',
    'From H127 sheet',
  ],
  [
    '0084V',
    '0084V-0038',
    "Women's",
    'DA0JK2 Britta Stripe INDIGO MIST ST1275_WT_H127',
    'FA160532 Y/D PLAINWEAVE LINEN/ECOVERO/CTTN 4.1OZ',
    'On-Site Proto',
    'As per TP',
    2,
    '2026-12-20',
    'Proto fit check',
  ],
  [
    '00A9S',
    '00A9S-0014',
    "Men's",
    '0014 RINSE DENIM',
    'FA170811 12.2OZ RIGID DENIM',
    'GLL Sample',
    '32x32',
    4,
    '2026-12-22',
    'GLL presentation piece',
  ],
];

export function ExcelUploadModal({ isOpen, onClose, onImportRows }: ExcelUploadModalProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [fileName, setFileName] = useState<string>('');
  const [rows, setRows] = useState<ParsedRequisitionRow[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setIsParsing(true);
    setWarnings([]);
    setFileName(file.name);
    try {
      const result = await parseExcelOrCsvFile(file);
      setRows(result.rows);
      setWarnings(result.warnings);
    } catch (err) {
      setRows([]);
      setWarnings([
        err instanceof Error ? err.message : 'Unable to read this spreadsheet file.',
      ]);
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSampleRequisition = () => {
    const result = parseRequisitionMatrix(
      SAMPLE_H127_MATRIX,
      'H127_00A9S-0002_Sealer_Sample_Requisition_Form.csv'
    );
    setFileName('H127_00A9S-0002_Sealer_Sample_Requisition_Form.csv');
    setRows(result.rows);
    setWarnings(result.warnings);
  };

  const updateRow = (tempId: string, patch: Partial<ParsedRequisitionRow>) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.tempId !== tempId) return row;
        const nextBrand = patch.brand ?? row.brand;
        const validCats = getBrandById(nextBrand).categories.map((c) => c.id);
        let nextCat = patch.category ?? row.category;
        if (!validCats.includes(nextCat)) {
          nextCat = validCats[0];
        }
        return { ...row, ...patch, brand: nextBrand, category: nextCat };
      })
    );
  };

  const removeRow = (tempId: string) => {
    setRows((prev) => prev.filter((r) => r.tempId !== tempId));
  };

  const handleConfirmImport = () => {
    if (rows.length === 0) return;
    onImportRows(rows);
    setRows([]);
    setFileName('');
    setWarnings([]);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-upload-title"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6"
    >
      <div className="bg-white w-full sm:max-w-4xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-[#E5E7EB] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#E5E7EB]">
          <div>
            <h2 id="excel-upload-title" className="text-base sm:text-lg font-semibold text-[#111827]">
              Upload Requisition Sheet
            </h2>
            <p className="text-xs text-[#52525B]">
              Automatically extracts Brand, Category, PC5, PC9, Color, FA Code, and Deadline from
              Excel or CSV sheets.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Excel upload dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#52525B] hover:text-[#111827] hover:bg-[#F3F4F6] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFile(file);
            }}
            className={`rounded-2xl border-2 border-dashed p-6 text-center space-y-3 transition-colors ${
              isDragging
                ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                : 'border-[#D1D5DB] bg-[#FAFAFA]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFile(file);
                e.target.value = '';
              }}
            />
            <div className="w-10 h-10 rounded-xl bg-white border border-[#E5E7EB] mx-auto flex items-center justify-center text-[#1E3A5F]">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#111827]">
                {fileName ? `Loaded: ${fileName}` : 'Drop your Excel (.xlsx, .xls) or CSV requisition here'}
              </p>
              <p className="text-xs text-[#52525B]">
                Supports standard Dekko Isho requisition forms and tabular sampling sheets
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] rounded-lg inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{isParsing ? 'Analyzing...' : 'Choose File'}</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSampleRequisition}
                className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-[#111827] bg-white hover:bg-[#F3F4F6] border border-[#D1D5DB] rounded-lg whitespace-nowrap"
              >
                Load Sample H127 Sheet
              </button>
              <button
                type="button"
                onClick={downloadRequisitionTemplate}
                className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-[#52525B] hover:text-[#111827] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Template</span>
              </button>
            </div>
          </div>

          {warnings.length > 0 && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#B91C1C] space-y-1"
            >
              {warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#52525B]">
                <span className="font-medium text-[#111827]">
                  Auto-Sorted Preview ({rows.length} {rows.length === 1 ? 'item' : 'items'})
                </span>
                <span>Adjust brand or sub-category if needed before importing</span>
              </div>

              <div className="border border-[#E5E7EB] rounded-xl overflow-x-auto">
                <table className="w-full text-left text-xs min-w-[680px]">
                  <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB] text-[#52525B]">
                    <tr>
                      <th className="py-2.5 px-3 font-medium">Brand</th>
                      <th className="py-2.5 px-3 font-medium">Sub-Category</th>
                      <th className="py-2.5 px-3 font-medium">PC5 / PC9</th>
                      <th className="py-2.5 px-3 font-medium">Color</th>
                      <th className="py-2.5 px-3 font-medium">FA Code</th>
                      <th className="py-2.5 px-3 font-medium">Deadline</th>
                      <th className="py-2.5 px-3 font-medium text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3F4F6]">
                    {rows.map((row) => {
                      const brandDef = getBrandById(row.brand);
                      return (
                        <tr key={row.tempId} className="bg-white">
                          <td className="py-2 px-3">
                            <select
                              aria-label={`Brand for ${row.pc9}`}
                              value={row.brand}
                              onChange={(e) =>
                                updateRow(row.tempId, { brand: e.target.value as BrandId })
                              }
                              className="px-2 py-1 bg-[#F8F9FA] border border-[#D1D5DB] rounded-md text-xs text-[#111827]"
                            >
                              {BRANDS.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-3">
                            <select
                              aria-label={`Category for ${row.pc9}`}
                              value={row.category}
                              onChange={(e) =>
                                updateRow(row.tempId, {
                                  category: e.target.value as CategoryId,
                                })
                              }
                              className="px-2 py-1 bg-[#F8F9FA] border border-[#D1D5DB] rounded-md text-xs text-[#111827]"
                            >
                              {brandDef.categories.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                  {cat.label}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums">
                            <div className="font-semibold text-[#111827]">{row.pc9}</div>
                            <div className="text-[11px] text-[#71717A]">
                              {row.pc5 || '—'} · {row.sampleType}
                            </div>
                          </td>
                          <td className="py-2 px-3 max-w-[180px] truncate" title={row.color}>
                            {row.color || '—'}
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-[#111827]">
                            {row.fabricCode || '—'}
                          </td>
                          <td className="py-2 px-3 font-mono tabular-nums text-[#52525B]">
                            {row.deadline || '—'}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => removeRow(row.tempId)}
                              aria-label={`Remove ${row.pc9} from import`}
                              className="p-1.5 text-[#71717A] hover:text-[#B91C1C] rounded-md"
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-[#E5E7EB] bg-[#FAFAFA] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#52525B] hover:text-[#111827] rounded-lg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleConfirmImport}
            className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] disabled:opacity-45 rounded-lg transition-colors whitespace-nowrap"
          >
            Import {rows.length > 0 ? `${rows.length} Samples` : 'Samples'}
          </button>
        </div>
      </div>
    </div>
  );
}
