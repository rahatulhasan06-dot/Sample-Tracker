import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { BrandId, CategoryId, ParsedRequisitionRow, SampleItem } from '../types/sampling';
import { BRANDS, getBrandById } from '../utils/samplingConfig';

interface SampleFormModalProps {
  isOpen: boolean;
  defaultBrand: BrandId;
  defaultCategory: CategoryId;
  editingSample: SampleItem | null;
  onClose: () => void;
  onSaveNew: (row: ParsedRequisitionRow) => void;
  onSaveEdit: (sampleId: string, updates: Partial<SampleItem>) => void;
}

export function SampleFormModal({
  isOpen,
  defaultBrand,
  defaultCategory,
  editingSample,
  onClose,
  onSaveNew,
  onSaveEdit,
}: SampleFormModalProps) {
  const [brand, setBrand] = useState<BrandId>(defaultBrand);
  const [category, setCategory] = useState<CategoryId>(defaultCategory);
  const [sampleType, setSampleType] = useState('');
  const [pc5, setPc5] = useState('');
  const [pc9, setPc9] = useState('');
  const [color, setColor] = useState('');
  const [fabricCode, setFabricCode] = useState('');
  const [fabricDetails, setFabricDetails] = useState('');
  const [gender, setGender] = useState("Women's");
  const [size, setSize] = useState('As per TP');
  const [qty, setQty] = useState('3');
  const [merchandiser, setMerchandiser] = useState('');
  const [deadline, setDeadline] = useState('');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (editingSample) {
      setBrand(editingSample.brand);
      setCategory(editingSample.category);
      setSampleType(editingSample.sampleType);
      setPc5(editingSample.pc5);
      setPc9(editingSample.pc9);
      setColor(editingSample.color);
      setFabricCode(editingSample.fabricCode);
      setFabricDetails(editingSample.fabricDetails);
      setGender(editingSample.gender);
      setSize(editingSample.size);
      setQty(String(editingSample.qty));
      setMerchandiser(editingSample.merchandiser);
      setDeadline(editingSample.deadline);
      setRemarks(editingSample.remarks);
    } else {
      setBrand(defaultBrand);
      setCategory(defaultCategory);
      setSampleType(
        defaultCategory === 'gll_lf_ms'
          ? 'GLL Sample'
          : defaultCategory === 'proto'
            ? 'First Proto'
            : defaultCategory === 'cs_sms'
              ? 'CS/SMS Sample'
              : 'Test Sample'
      );
      setPc5('');
      setPc9('');
      setColor('');
      setFabricCode('');
      setFabricDetails('');
      setGender("Women's");
      setSize('As per TP');
      setQty('3');
      setMerchandiser('');
      setDeadline('');
      setRemarks('');
    }
  }, [isOpen, editingSample, defaultBrand, defaultCategory]);

  if (!isOpen) return null;

  const brandDef = getBrandById(brand);

  const handleBrandChange = (nextBrand: BrandId) => {
    setBrand(nextBrand);
    const validCats = getBrandById(nextBrand).categories.map((c) => c.id);
    if (!validCats.includes(category)) {
      setCategory(validCats[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pc9.trim()) {
      setError('PC9 is required to save a sample.');
      return;
    }

    const parsedQty = Math.max(1, Number.parseInt(qty, 10) || 1);

    if (editingSample) {
      onSaveEdit(editingSample.id, {
        brand,
        category,
        sampleType: sampleType.trim(),
        pc5: pc5.trim() || (pc9.includes('-') ? pc9.split('-')[0].trim() : ''),
        pc9: pc9.trim(),
        color: color.trim(),
        fabricCode: fabricCode.trim(),
        fabricDetails: fabricDetails.trim(),
        gender: gender.trim(),
        size: size.trim(),
        qty: parsedQty,
        merchandiser: merchandiser.trim(),
        deadline: deadline.trim(),
        remarks: remarks.trim(),
      });
    } else {
      onSaveNew({
        tempId: `manual-${Date.now()}`,
        brand,
        category,
        sampleType: sampleType.trim() || 'General Sample',
        pc5: pc5.trim() || (pc9.includes('-') ? pc9.split('-')[0].trim() : ''),
        pc9: pc9.trim(),
        color: color.trim(),
        fabricCode: fabricCode.trim(),
        fabricDetails: fabricDetails.trim(),
        gender: gender.trim(),
        size: size.trim(),
        qty: parsedQty,
        merchandiser: merchandiser.trim(),
        deadline: deadline.trim(),
        remarks: remarks.trim(),
      });
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sample-form-title"
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-6"
    >
      <div className="bg-white w-full sm:max-w-2xl max-h-[92vh] rounded-t-3xl sm:rounded-2xl border border-[#E5E7EB] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-[#E5E7EB]">
          <h2 id="sample-form-title" className="text-base sm:text-lg font-semibold text-[#111827]">
            {editingSample ? `Edit ${editingSample.pc9}` : 'Add Sample'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sample form"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#52525B] hover:text-[#111827] hover:bg-[#F3F4F6] flex items-center justify-center"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 flex-1" noValidate>
          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2"
            >
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label htmlFor="sf-brand" className="block text-xs font-medium text-[#374151]">
                Brand
              </label>
              <select
                id="sf-brand"
                value={brand}
                onChange={(e) => handleBrandChange(e.target.value as BrandId)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              >
                {BRANDS.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-category" className="block text-xs font-medium text-[#374151]">
                Sub-Category
              </label>
              <select
                id="sf-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as CategoryId)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              >
                {brandDef.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-pc9" className="block text-xs font-medium text-[#374151]">
                PC9 *
              </label>
              <input
                id="sf-pc9"
                type="text"
                required
                placeholder="e.g. 0084U-0016"
                value={pc9}
                onChange={(e) => {
                  setPc9(e.target.value);
                  if (error) setError(null);
                }}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-pc5" className="block text-xs font-medium text-[#374151]">
                PC5
              </label>
              <input
                id="sf-pc5"
                type="text"
                placeholder="e.g. 0084U"
                value={pc5}
                onChange={(e) => setPc5(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-sample-type" className="block text-xs font-medium text-[#374151]">
                Sample Type
              </label>
              <input
                id="sf-sample-type"
                type="text"
                placeholder="e.g. Sealer Sample, Fit Sample, First Proto"
                value={sampleType}
                onChange={(e) => setSampleType(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-fa-code" className="block text-xs font-medium text-[#374151]">
                FA / Fabric Code
              </label>
              <input
                id="sf-fa-code"
                type="text"
                placeholder="e.g. FA160532"
                value={fabricCode}
                onChange={(e) => setFabricCode(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="sf-color" className="block text-xs font-medium text-[#374151]">
                Color
              </label>
              <input
                id="sf-color"
                type="text"
                placeholder="e.g. DA0GMB Sandra Stripe CLOUD DANCER"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="sf-fabric" className="block text-xs font-medium text-[#374151]">
                Fabric Description
              </label>
              <input
                id="sf-fabric"
                type="text"
                placeholder="e.g. FA160532 Y/D PLAINWEAVE LINEN/ECOVERO/CTTN 4.1OZ"
                value={fabricDetails}
                onChange={(e) => setFabricDetails(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-deadline" className="block text-xs font-medium text-[#374151]">
                Deadline
              </label>
              <input
                id="sf-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label htmlFor="sf-qty" className="block text-xs font-medium text-[#374151]">
                  Sample Copy
                </label>
                <input
                  id="sf-qty"
                  type="number"
                  min={1}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-mono bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="sf-size" className="block text-xs font-medium text-[#374151]">
                  Size
                </label>
                <input
                  id="sf-size"
                  type="text"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-merchandiser" className="block text-xs font-medium text-[#374151]">
                Merchandiser
              </label>
              <input
                id="sf-merchandiser"
                type="text"
                placeholder="e.g. Ratul"
                value={merchandiser}
                onChange={(e) => setMerchandiser(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="sf-gender" className="block text-xs font-medium text-[#374151]">
                Gender
              </label>
              <input
                id="sf-gender"
                type="text"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="sf-remarks" className="block text-xs font-medium text-[#374151]">
                Remarks
              </label>
              <input
                id="sf-remarks"
                type="text"
                placeholder="Wash or fit notes..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D1D5DB] rounded-lg text-[#111827]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#F3F4F6]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#52525B] hover:text-[#111827] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] rounded-lg transition-colors"
            >
              {editingSample ? 'Save Changes' : 'Add Sample'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
