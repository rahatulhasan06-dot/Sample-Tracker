import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import type { SampleItem, StageKey } from '../types/sampling';
import { getStagesForCategory } from '../utils/samplingConfig';

interface StageChecklistPanelProps {
  sample: SampleItem;
  onToggleStage: (sample: SampleItem, stageKey: StageKey, nextDone: boolean) => void;
  onChangeStageDate: (sample: SampleItem, stageKey: StageKey, nextDate: string) => void;
  onChangeAwb: (sample: SampleItem, nextAwb: string) => void;
}

export function StageChecklistPanel({
  sample,
  onToggleStage,
  onChangeStageDate,
  onChangeAwb,
}: StageChecklistPanelProps) {
  const stages = getStagesForCategory(sample.brand, sample.category);
  const [awbDraft, setAwbDraft] = useState(sample.awb);

  useEffect(() => {
    setAwbDraft(sample.awb);
  }, [sample.awb]);

  return (
    <div className="bg-[#FAFAFA] border-t border-[#E5E7EB] px-4 py-4 sm:px-6 sm:py-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52525B]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-medium text-[#111827]">{stages.length} Tracking Stages</span>
          <span aria-hidden="true">·</span>
          <span>Checking a box auto-records date, time, and your name</span>
        </div>
        {sample.fabricDetails && (
          <span className="font-mono text-[11px] text-[#52525B] truncate max-w-full sm:max-w-md">
            {sample.fabricDetails}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
        {stages.map((stage, idx) => {
          const entry = sample.stages?.[stage.key];
          const isDone = Boolean(entry?.done);
          const dateValue = entry?.date ?? '';
          const updatedBy = entry?.updatedBy;
          const checkboxId = `stage-chk-${sample.id}-${stage.key}`;
          const dateId = `stage-date-${sample.id}-${stage.key}`;

          return (
            <div
              key={stage.key}
              className={`rounded-xl border px-3 py-2.5 transition-colors space-y-2 ${
                isDone
                  ? 'bg-white border-[#D1D5DB]'
                  : 'bg-white/75 border-[#E5E7EB]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={checkboxId}
                  className="flex items-center gap-2.5 min-h-[36px] cursor-pointer select-none flex-1 min-w-0"
                >
                  <span className="relative inline-flex items-center justify-center shrink-0">
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={isDone}
                      onChange={(e) => onToggleStage(sample, stage.key, e.target.checked)}
                      aria-label={`${stage.label} for ${sample.pc9}`}
                      className="peer sr-only"
                    />
                    <span
                      className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-[#1E3A5F] peer-focus-visible:ring-offset-1 ${
                        isDone
                          ? 'bg-[#1E3A5F] border-[#1E3A5F] text-white'
                          : 'bg-white border-[#CBD5E1] text-transparent hover:border-[#64748B]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="text-xs font-medium text-[#111827] truncate">
                    <span className="font-mono text-[#71717A] mr-1.5 tabular-nums">
                      {`${String(idx + 1).padStart(2, '0')} `}
                    </span>
                    {stage.label}
                  </span>
                </label>

                {updatedBy && (
                  <span
                    className="text-[11px] font-medium text-[#1E3A5F] whitespace-nowrap shrink-0"
                    title={`Last updated by ${updatedBy}`}
                  >
                    {updatedBy}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  id={dateId}
                  type="text"
                  aria-label={`${stage.label} date for ${sample.pc9}`}
                  value={dateValue}
                  placeholder="YYYY-MM-DD HH:mm"
                  onChange={(e) => onChangeStageDate(sample, stage.key, e.target.value)}
                  className="w-full min-h-[36px] px-2.5 py-1 text-xs font-mono tabular-nums bg-[#F8F9FA] border border-[#E5E7EB] focus:bg-white focus:border-[#1E3A5F] rounded-lg text-[#111827] placeholder:text-[#9CA3AF] transition-colors"
                />
              </div>

              {stage.isAwbField && (
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    id={`awb-input-${sample.id}`}
                    type="text"
                    aria-label={`AWB number for ${sample.pc9}`}
                    value={awbDraft}
                    placeholder="Enter AWB tracking number..."
                    onChange={(e) => setAwbDraft(e.target.value)}
                    onBlur={() => {
                      if (awbDraft.trim() !== sample.awb.trim()) {
                        onChangeAwb(sample, awbDraft.trim());
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.currentTarget.blur();
                      }
                    }}
                    className="w-full min-h-[36px] px-2.5 py-1 text-xs font-mono bg-white border border-[#D1D5DB] focus:border-[#1E3A5F] rounded-lg text-[#111827] placeholder:text-[#9CA3AF]"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {(sample.remarks || sample.merchandiser || sample.size) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-[#E5E7EB] text-xs text-[#52525B]">
          {sample.merchandiser && <span>Merchandiser: {sample.merchandiser}</span>}
          {sample.gender && <span>Gender: {sample.gender}</span>}
          {sample.size && <span>Size: {sample.size}</span>}
          {sample.remarks && <span>Remarks: {sample.remarks}</span>}
        </div>
      )}
    </div>
  );
}
