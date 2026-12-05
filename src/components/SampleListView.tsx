import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { BrandId, CategoryId, SampleItem, StageKey } from '../types/sampling';
import {
  getBrandById,
  getDeadlineStatus,
  getSampleProgress,
  getStagesForCategory,
  isStageDone,
} from '../utils/samplingConfig';
import { StageChecklistPanel } from './StageChecklistPanel';

interface SampleListViewProps {
  samples: SampleItem[];
  activeBrand: BrandId;
  activeCategory: CategoryId;
  expandedId: string | null;
  onToggleExpand: (id: string) => void;
  onToggleStage: (sample: SampleItem, stageKey: StageKey, nextDone: boolean) => void;
  onChangeStageDate: (sample: SampleItem, stageKey: StageKey, nextDate: string) => void;
  onChangeAwb: (sample: SampleItem, nextAwb: string) => void;
  onReorderSamples: (draggedId: string, targetId: string) => void;
  onMoveSampleCategory: (sample: SampleItem, nextCategory: CategoryId) => void;
  onEditSample: (sample: SampleItem) => void;
  onDeleteSample: (sample: SampleItem) => void;
  onOpenUpload: () => void;
  onOpenAdd: () => void;
}

export function SampleListView({
  samples,
  activeBrand,
  activeCategory,
  expandedId,
  onToggleExpand,
  onToggleStage,
  onChangeStageDate,
  onChangeAwb,
  onReorderSamples,
  onMoveSampleCategory,
  onEditSample,
  onDeleteSample,
  onOpenUpload,
  onOpenAdd,
}: SampleListViewProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const brandDef = getBrandById(activeBrand);

  if (samples.length === 0) {
    return (
      <div className="bg-white border border-[#E5E7EB] rounded-2xl px-6 py-12 text-center space-y-4">
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="text-base font-semibold text-[#111827]">No samples in this view yet</h3>
          <p className="text-sm text-[#52525B]">
            Upload an Excel or CSV requisition sheet to auto-sort items into {brandDef.name}, or
            add a sample manually.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenUpload}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] rounded-lg transition-colors whitespace-nowrap"
          >
            Upload Requisition Excel
          </button>
          <button
            type="button"
            onClick={onOpenAdd}
            className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#111827] bg-[#F8F9FA] hover:bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg transition-colors whitespace-nowrap"
          >
            Add Sample Manually
          </button>
        </div>
      </div>
    );
  }

  const getNextPendingStage = (sample: SampleItem) => {
    const stages = getStagesForCategory(sample.brand, sample.category);
    return stages.find((st) => !isStageDone(sample, st.key)) ?? null;
  };

  return (
    <div className="space-y-3" data-testid="sample-list-container">
      {/* Desktop High-Density Table */}
      <div className="hidden lg:block bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        <div className="grid grid-cols-[28px_118px_90px_minmax(170px,1.5fr)_110px_110px_130px_150px_96px] items-center gap-3 px-4 py-3 bg-[#FAFAFA] border-b border-[#E5E7EB] text-xs font-medium text-[#52525B]">
          <span aria-hidden="true" />
          <span className="whitespace-nowrap">PC9 / PC5</span>
          <span className="whitespace-nowrap">Type</span>
          <span className="whitespace-nowrap">Color &amp; Fabric</span>
          <span className="whitespace-nowrap">FA Code</span>
          <span className="whitespace-nowrap">Deadline</span>
          <span className="whitespace-nowrap">Progress</span>
          <span className="whitespace-nowrap">Last Update</span>
          <span className="text-right whitespace-nowrap">Actions</span>
        </div>

        <div className="divide-y divide-[#F3F4F6]">
          {samples.map((sample, index) => {
            const isExpanded = expandedId === sample.id;
            const progress = getSampleProgress(sample);
            const deadlineState = getDeadlineStatus(sample.deadline);
            const nextStage = getNextPendingStage(sample);
            const isDragTarget = dragOverId === sample.id && draggedId !== sample.id;

            return (
              <div
                key={sample.id}
                draggable
                onDragStart={(e) => {
                  setDraggedId(sample.id);
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (draggedId && draggedId !== sample.id) {
                    setDragOverId(sample.id);
                  }
                }}
                onDragLeave={() => {
                  if (dragOverId === sample.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedId && draggedId !== sample.id) {
                    onReorderSamples(draggedId, sample.id);
                  }
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                onDragEnd={() => {
                  setDraggedId(null);
                  setDragOverId(null);
                }}
                className={`transition-colors ${
                  isDragTarget ? 'ring-2 ring-inset ring-[#1E3A5F]/40 bg-[#F8FAFC]' : ''
                }`}
              >
                <div className="grid grid-cols-[28px_118px_90px_minmax(170px,1.5fr)_110px_110px_130px_150px_96px] items-center gap-3 px-4 py-3 hover:bg-[#FAFAFA] transition-colors">
                  <div
                    className="flex items-center justify-center text-[#9CA3AF] hover:text-[#52525B] cursor-grab active:cursor-grabbing"
                    title="Drag row to reorder"
                  >
                    <GripVertical className="w-4 h-4" aria-hidden="true" />
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleExpand(sample.id)}
                    aria-expanded={isExpanded}
                    className="text-left min-w-0 group"
                  >
                    <div className="font-mono text-sm font-semibold text-[#111827] group-hover:text-[#1E3A5F] tabular-nums truncate">
                      {sample.pc9}
                    </div>
                    <div className="text-xs font-mono text-[#71717A] tabular-nums truncate">
                      {sample.pc5 || '—'} · Qty {sample.qty}
                    </div>
                  </button>

                  <div className="text-xs text-[#374151] truncate" title={sample.sampleType}>
                    {sample.sampleType || 'General'}
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleExpand(sample.id)}
                    className="text-left min-w-0"
                  >
                    <div className="text-xs font-medium text-[#111827] truncate" title={sample.color}>
                      {sample.color || '—'}
                    </div>
                    <div
                      className="text-[11px] text-[#71717A] truncate"
                      title={sample.fabricDetails || sample.remarks}
                    >
                      {sample.fabricDetails || sample.remarks || 'No fabric details'}
                    </div>
                  </button>

                  <div className="font-mono text-xs text-[#111827] tabular-nums truncate">
                    {sample.fabricCode || '—'}
                  </div>

                  <div
                    className={`font-mono text-xs tabular-nums truncate ${
                      deadlineState === 'overdue'
                        ? 'text-[#B91C1C] font-semibold'
                        : deadlineState === 'soon'
                          ? 'text-[#B45309] font-medium'
                          : 'text-[#374151]'
                    }`}
                  >
                    {sample.deadline || '—'}
                    {deadlineState === 'overdue' && (
                      <span className="block text-[10px] font-sans font-medium text-[#B91C1C]">
                        Overdue
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center justify-between text-[11px] text-[#52525B]">
                      <span className="truncate">{progress.currentStageLabel}</span>
                      <span className="font-mono tabular-nums font-medium text-[#111827] shrink-0 ml-1">
                        {progress.completed}/{progress.total}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#F3F4F6] rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          progress.percent === 100 ? 'bg-[#15803D]' : 'bg-[#1E3A5F]'
                        }`}
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#111827] truncate">
                      {sample.lastUpdatedBy}
                    </div>
                    <div
                      className="text-[11px] text-[#71717A] truncate"
                      title={sample.lastUpdatedAction}
                    >
                      {sample.lastUpdatedAction || 'Updated'}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1">
                    {nextStage && (
                      <button
                        type="button"
                        onClick={() => onToggleStage(sample, nextStage.key, true)}
                        title={`Quick check ${nextStage.label}`}
                        aria-label={`Quick check ${nextStage.label} for ${sample.pc9}`}
                        className="w-8 h-8 rounded-lg text-[#1E3A5F] hover:bg-[#1E3A5F]/10 flex items-center justify-center transition-colors"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditSample(sample)}
                      aria-label={`Edit ${sample.pc9}`}
                      className="w-8 h-8 rounded-lg text-[#52525B] hover:text-[#111827] hover:bg-[#F3F4F6] flex items-center justify-center transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleExpand(sample.id)}
                      aria-label={`${isExpanded ? 'Collapse' : 'Expand'} stages for ${sample.pc9}`}
                      aria-expanded={isExpanded}
                      className="w-8 h-8 rounded-lg text-[#52525B] hover:text-[#111827] hover:bg-[#F3F4F6] flex items-center justify-center transition-colors"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div>
                    <div className="bg-[#FAFAFA] border-t border-[#F3F4F6] px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`move-cat-desktop-${sample.id}`}
                          className="text-[#52525B]"
                        >
                          Category:
                        </label>
                        <select
                          id={`move-cat-desktop-${sample.id}`}
                          value={sample.category}
                          onChange={(e) =>
                            onMoveSampleCategory(sample, e.target.value as CategoryId)
                          }
                          className="px-2.5 py-1 bg-white border border-[#D1D5DB] rounded-md text-xs text-[#111827]"
                        >
                          {brandDef.categories.map((cat) => (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() =>
                            index > 0 && onReorderSamples(sample.id, samples[index - 1].id)
                          }
                          className="px-2 py-1 text-xs text-[#52525B] hover:text-[#111827] disabled:opacity-40"
                        >
                          Move up
                        </button>
                        <button
                          type="button"
                          disabled={index === samples.length - 1}
                          onClick={() =>
                            index < samples.length - 1 &&
                            onReorderSamples(sample.id, samples[index + 1].id)
                          }
                          className="px-2 py-1 text-xs text-[#52525B] hover:text-[#111827] disabled:opacity-40"
                        >
                          Move down
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSample(sample)}
                          aria-label={`Delete ${sample.pc9}`}
                          className="px-2.5 py-1 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>

                    <StageChecklistPanel
                      sample={sample}
                      onToggleStage={onToggleStage}
                      onChangeStageDate={onChangeStageDate}
                      onChangeAwb={onChangeAwb}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile & Tablet Touch-First Cards */}
      <div className="lg:hidden space-y-3">
        {samples.map((sample, index) => {
          const isExpanded = expandedId === sample.id;
          const progress = getSampleProgress(sample);
          const deadlineState = getDeadlineStatus(sample.deadline);
          const nextStage = getNextPendingStage(sample);

          return (
            <article
              key={sample.id}
              className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden"
            >
              <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleExpand(sample.id)}
                    aria-expanded={isExpanded}
                    className="text-left flex-1 min-w-0 space-y-1"
                  >
                    <div className="flex items-center gap-2 text-xs text-[#52525B]">
                      <span>{sample.sampleType || 'General'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{sample.fabricCode || 'No FA'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">Qty {sample.qty}</span>
                    </div>
                    <h3 className="text-base font-mono font-semibold text-[#111827] tabular-nums truncate">
                      {sample.pc9}
                    </h3>
                    <p className="text-xs text-[#52525B] line-clamp-2">{sample.color || '—'}</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleExpand(sample.id)}
                    aria-label={`${isExpanded ? 'Collapse' : 'Expand'} stages for ${sample.pc9}`}
                    aria-expanded={isExpanded}
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-[#F8F9FA] text-[#111827] flex items-center justify-center shrink-0"
                  >
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="w-5 h-5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#52525B] truncate">
                      {progress.currentStageLabel} ·{' '}
                      <span className="font-medium text-[#111827]">{sample.lastUpdatedBy}</span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-[#111827] shrink-0 ml-2">
                      {progress.completed}/{progress.total}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F3F4F6] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${
                        progress.percent === 100 ? 'bg-[#15803D]' : 'bg-[#1E3A5F]'
                      }`}
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="text-xs font-mono tabular-nums text-[#52525B]">
                    Due:{' '}
                    <span
                      className={
                        deadlineState === 'overdue'
                          ? 'text-[#B91C1C] font-semibold'
                          : deadlineState === 'soon'
                            ? 'text-[#B45309] font-medium'
                            : 'text-[#111827]'
                      }
                    >
                      {sample.deadline || '—'}
                    </span>
                  </div>

                  {nextStage ? (
                    <button
                      type="button"
                      onClick={() => onToggleStage(sample, nextStage.key, true)}
                      className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#1E3A5F] text-white text-xs font-medium flex items-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-transform"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Check {nextStage.shortLabel}</span>
                    </button>
                  ) : (
                    <span className="text-xs font-medium text-[#15803D]">All stages complete</span>
                  )}
                </div>
              </div>

              {isExpanded && (
                <div>
                  <div className="bg-[#FAFAFA] border-t border-[#E5E7EB] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() =>
                          index > 0 && onReorderSamples(sample.id, samples[index - 1].id)
                        }
                        aria-label={`Move ${sample.pc9} up`}
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E7EB] bg-white flex items-center justify-center text-[#111827] disabled:opacity-35"
                      >
                        <ArrowUp className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={index === samples.length - 1}
                        onClick={() =>
                          index < samples.length - 1 &&
                          onReorderSamples(sample.id, samples[index + 1].id)
                        }
                        aria-label={`Move ${sample.pc9} down`}
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E7EB] bg-white flex items-center justify-center text-[#111827] disabled:opacity-35"
                      >
                        <ArrowDown className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <select
                        aria-label={`Move ${sample.pc9} category`}
                        value={sample.category}
                        onChange={(e) =>
                          onMoveSampleCategory(sample, e.target.value as CategoryId)
                        }
                        className="min-h-[44px] px-2.5 bg-white border border-[#E5E7EB] rounded-xl text-xs text-[#111827]"
                      >
                        {brandDef.categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.shortLabel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditSample(sample)}
                        aria-label={`Edit ${sample.pc9}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5E7EB] bg-white flex items-center justify-center text-[#111827]"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSample(sample)}
                        aria-label={`Delete ${sample.pc9}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-[#FECACA] bg-[#FEF2F2] flex items-center justify-center text-[#B91C1C]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <StageChecklistPanel
                    sample={sample}
                    onToggleStage={onToggleStage}
                    onChangeStageDate={onChangeStageDate}
                    onChangeAwb={onChangeAwb}
                  />
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
