import React from 'react';
import type { GllSummaryMetrics } from '../types/sampling';

export type GllSummaryFilterKey =
  | 'all'
  | 'fabricInhouse'
  | 'shrinkageDone'
  | 'cuttingComplete'
  | 'cuttingPending'
  | 'sewingComplete'
  | 'inSewing'
  | 'sewingPending'
  | 'washReceive'
  | 'inFinishing'
  | 'readyForReview'
  | 'fitReview'
  | 'sentForFinishReview'
  | 'readyToSent';

interface GllSummaryDashboardProps {
  metrics: GllSummaryMetrics;
  activeMetricFilter: GllSummaryFilterKey;
  onSelectMetricFilter: (filter: GllSummaryFilterKey) => void;
}

interface MetricRow {
  key: GllSummaryFilterKey;
  label: string;
  value: number;
  tone?: 'default' | 'pending' | 'complete';
}

export function GllSummaryDashboard({
  metrics,
  activeMetricFilter,
  onSelectMetricFilter,
}: GllSummaryDashboardProps) {
  const rows: MetricRow[] = [
    { key: 'all', label: 'Total PC9', value: metrics.totalPc9 },
    { key: 'fabricInhouse', label: 'Fabric Inhouse', value: metrics.fabricInhouse },
    { key: 'shrinkageDone', label: 'Shrinkage Done', value: metrics.shrinkageDone },
    { key: 'cuttingComplete', label: 'Cutting Complete', value: metrics.cuttingComplete },
    { key: 'cuttingPending', label: 'Cutting Pending', value: metrics.cuttingPending, tone: 'pending' },
    { key: 'sewingComplete', label: 'Sewing Complete', value: metrics.sewingComplete },
    { key: 'inSewing', label: 'In Sewing', value: metrics.inSewing, tone: 'pending' },
    { key: 'sewingPending', label: 'Sewing Pending', value: metrics.sewingPending, tone: 'pending' },
    { key: 'washReceive', label: 'Wash Receive', value: metrics.washReceive },
    { key: 'inFinishing', label: 'In Finishing', value: metrics.inFinishing },
    { key: 'readyForReview', label: 'Ready for review', value: metrics.readyForReview },
    { key: 'fitReview', label: 'Fit Review', value: metrics.fitReview },
    { key: 'sentForFinishReview', label: 'Sent For Finish Review', value: metrics.sentForFinishReview },
    { key: 'readyToSent', label: 'Ready to sent', value: metrics.readyToSent, tone: 'complete' },
  ];

  const completionPct =
    metrics.totalPc9 > 0 ? Math.round((metrics.readyToSent / metrics.totalPc9) * 100) : 0;

  return (
    <section
      aria-label="Levi's GLL, LF and MS Summary Dashboard"
      data-testid="gll-summary-dashboard"
      className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-6 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-[#F3F4F6]">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#52525B]">
            Levi&apos;s · GLL, LF &amp; MS Sampling
          </p>
          <h2 className="text-lg font-semibold text-[#111827]">
            Individual Summary Dashboard
          </h2>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#52525B]">
          <div className="flex items-center gap-2">
            <span>Ready to Send</span>
            <span className="font-mono font-semibold text-[#111827] tabular-nums">
              {metrics.readyToSent}/{metrics.totalPc9} ({completionPct}%)
            </span>
          </div>
          {activeMetricFilter !== 'all' && (
            <button
              type="button"
              onClick={() => onSelectMetricFilter('all')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
            >
              Clear filter
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
        {rows.map((row) => {
          const isSelected = activeMetricFilter === row.key;
          const valueColor =
            row.tone === 'pending' && row.value > 0
              ? 'text-[#B45309]'
              : row.tone === 'complete' && row.value > 0
                ? 'text-[#15803D]'
                : 'text-[#111827]';

          return (
            <button
              key={row.key}
              type="button"
              onClick={() =>
                onSelectMetricFilter(isSelected && row.key !== 'all' ? 'all' : row.key)
              }
              aria-pressed={isSelected}
              className={`min-h-[68px] text-left px-3 py-2.5 rounded-xl border transition-colors flex flex-col justify-between gap-1 ${
                isSelected
                  ? 'bg-[#1E3A5F] border-[#1E3A5F] text-white'
                  : 'bg-[#FAFAFA] hover:bg-[#F3F4F6] border-[#E5E7EB] text-[#111827]'
              }`}
            >
              <span
                className={`text-[11px] font-medium leading-tight ${
                  isSelected ? 'text-white/80' : 'text-[#52525B]'
                }`}
              >
                {row.label}
              </span>
              <span
                className={`text-xl font-mono font-semibold tabular-nums leading-none ${
                  isSelected ? 'text-white' : valueColor
                }`}
              >
                {row.value}
              </span>
            </button>
          );
        })}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-[#52525B]">
          <span>
            Pipeline snapshot: {metrics.cuttingPending} cutting pending · {metrics.inSewing} in
            sewing · {metrics.sewingPending} sewing pending
          </span>
          <span className="font-mono tabular-nums text-[#111827]">
            {metrics.fabricInhouse} / {metrics.totalPc9} fabric in-house
          </span>
        </div>
        <div className="h-1.5 w-full bg-[#F3F4F6] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#1E3A5F] transition-all duration-200"
            style={{
              width: `${
                metrics.totalPc9 > 0
                  ? Math.min(100, Math.round((metrics.fabricInhouse / metrics.totalPc9) * 100))
                  : 0
              }%`,
            }}
          />
        </div>
      </div>
    </section>
  );
}
