import type {
  BrandDefinition,
  BrandId,
  CategoryId,
  GllSummaryMetrics,
  SampleItem,
  StageDefinition,
  StageKey,
} from '../types/sampling';

export const DEFAULT_WORKSPACE_ID = 'dekko-sampling-team';

export const BRANDS: BrandDefinition[] = [
  {
    id: 'levis',
    name: "Levi's",
    categories: [
      {
        id: 'general',
        label: 'General Sampling',
        shortLabel: 'General',
        description: 'Sealer, Fit, FT / FDU, Test, and Development Samples',
      },
      {
        id: 'proto',
        label: 'Proto',
        shortLabel: 'Proto',
        description: 'On-Site Proto and First Proto',
      },
      {
        id: 'gll_lf_ms',
        label: 'GLL, LF & MS Sampling',
        shortLabel: 'GLL / LF / MS',
        description: 'Global Line Launch, Line Freeze & Merchandising Samples',
        hasGllSummary: true,
      },
    ],
  },
  {
    id: 'orbico',
    name: 'Orbico',
    categories: [
      {
        id: 'general',
        label: 'General Sampling',
        shortLabel: 'General',
        description: 'Test Sample and Development Sample',
      },
      {
        id: 'proto',
        label: 'Proto',
        shortLabel: 'Proto',
        description: 'Proto Samples',
      },
      {
        id: 'cs_sms',
        label: 'CS/SMS Sampling',
        shortLabel: 'CS / SMS',
        description: 'Counter Sample & Salesman Sample',
      },
    ],
  },
  {
    id: 'liverpool',
    name: 'Liverpool',
    categories: [
      {
        id: 'general',
        label: 'General Sampling',
        shortLabel: 'General',
        description: 'Test Sample and Development Sample',
      },
      {
        id: 'proto',
        label: 'Proto',
        shortLabel: 'Proto',
        description: 'Proto Samples',
      },
      {
        id: 'cs_sms',
        label: 'CS/SMS Sampling',
        shortLabel: 'CS / SMS',
        description: 'Counter Sample & Salesman Sample',
      },
    ],
  },
];

export const ALL_STAGES: StageDefinition[] = [
  { key: 'fabricInHouse', label: 'Fabric In-House', shortLabel: 'Fabric In' },
  { key: 'shrinkageDone', label: 'Shrinkage Done', shortLabel: 'Shrinkage' },
  { key: 'cuttingStatus', label: 'Cutting Status', shortLabel: 'Cutting' },
  { key: 'sewingInput', label: 'Sewing Input', shortLabel: 'Sew In' },
  { key: 'sewingOutput', label: 'Sewing Output', shortLabel: 'Sew Out' },
  { key: 'washSent', label: 'Wash Sent', shortLabel: 'Wash Sent' },
  { key: 'washCompleted', label: 'Wash Completed', shortLabel: 'Wash Done' },
  { key: 'washReceived', label: 'Wash Received', shortLabel: 'Wash Rcvd' },
  { key: 'inFinishing', label: 'In Finishing', shortLabel: 'Finishing' },
  { key: 'readyForReview', label: 'Ready for Review', shortLabel: 'Review Rdy' },
  { key: 'fitReviewStatus', label: 'Fit Review Status', shortLabel: 'Fit Review' },
  { key: 'finishReviewStatus', label: 'Finish Review Status', shortLabel: 'Finish Rev' },
  { key: 'readyToSend', label: 'Ready to Send', shortLabel: 'Ready Send' },
  { key: 'sendingDate', label: 'Sending Date', shortLabel: 'Sent Date' },
  { key: 'awb', label: 'AWB', shortLabel: 'AWB', isAwbField: true },
];

const STANDARD_STAGE_KEYS: StageKey[] = [
  'fabricInHouse',
  'shrinkageDone',
  'cuttingStatus',
  'sewingInput',
  'sewingOutput',
  'washSent',
  'washCompleted',
  'washReceived',
  'inFinishing',
  'readyForReview',
  'readyToSend',
  'sendingDate',
  'awb',
];

const EXTENDED_LEVIS_STAGE_KEYS: StageKey[] = [
  'fabricInHouse',
  'shrinkageDone',
  'cuttingStatus',
  'sewingInput',
  'sewingOutput',
  'washSent',
  'washCompleted',
  'washReceived',
  'inFinishing',
  'readyForReview',
  'fitReviewStatus',
  'finishReviewStatus',
  'readyToSend',
  'sendingDate',
  'awb',
];

const STAGE_MAP = new Map<StageKey, StageDefinition>(
  ALL_STAGES.map((stage) => [stage.key, stage])
);

export function getStagesForCategory(brand: BrandId, category: CategoryId): StageDefinition[] {
  const keys =
    brand === 'levis' && (category === 'proto' || category === 'gll_lf_ms')
      ? EXTENDED_LEVIS_STAGE_KEYS
      : STANDARD_STAGE_KEYS;

  return keys.map((key) => STAGE_MAP.get(key)!);
}

export function getBrandById(brandId: BrandId): BrandDefinition {
  return BRANDS.find((b) => b.id === brandId) ?? BRANDS[0];
}

export function getCategoryLabel(brand: BrandId, category: CategoryId): string {
  const brandDef = getBrandById(brand);
  return brandDef.categories.find((c) => c.id === category)?.label ?? category;
}

export function isValidCategoryForBrand(brand: BrandId, category: CategoryId): boolean {
  const brandDef = getBrandById(brand);
  return brandDef.categories.some((c) => c.id === category);
}

export function formatShortName(fullName: string): string {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return 'Team';
  const parts = cleaned.split(' ');
  if (parts.length === 1) {
    return parts[0].slice(0, 14);
  }
  const first = parts[0].slice(0, 10);
  const lastInitial = parts[parts.length - 1][0]?.toUpperCase() ?? '';
  return lastInitial ? `${first} ${lastInitial}.` : first;
}

export function formatCurrentDateTime(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const yyyy = now.getFullYear();
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  const hh = pad(now.getHours());
  const min = pad(now.getMinutes());
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

export function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return '';
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return isoDate;
  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return 'just now';
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function isStageDone(sample: SampleItem, key: StageKey): boolean {
  return Boolean(sample.stages?.[key]?.done);
}

export function getSampleProgress(sample: SampleItem): {
  completed: number;
  total: number;
  percent: number;
  currentStageLabel: string;
} {
  const stages = getStagesForCategory(sample.brand, sample.category);
  const total = stages.length;
  let completed = 0;
  let lastDoneLabel = 'Not started';

  for (const stage of stages) {
    if (isStageDone(sample, stage.key)) {
      completed += 1;
      lastDoneLabel = stage.label;
    }
  }

  return {
    completed,
    total,
    percent: total > 0 ? Math.round((completed / total) * 100) : 0,
    currentStageLabel: lastDoneLabel,
  };
}

/**
 * Computes the individual Summary Dashboard strictly for Levi's GLL, LF & MS Sampling.
 * Matches the factory tracking logic:
 * - Cutting Pending = Fabric In-House done & Cutting NOT complete
 * - In Sewing = Sewing Input done & Sewing Output NOT complete
 * - Sewing Pending = Cutting Complete & Sewing Input NOT done & Sewing Output NOT complete
 */
export function computeGllSummary(samples: SampleItem[]): GllSummaryMetrics {
  const gllSamples = samples.filter(
    (item) => item.brand === 'levis' && item.category === 'gll_lf_ms'
  );

  let fabricInhouse = 0;
  let shrinkageDone = 0;
  let cuttingComplete = 0;
  let cuttingPending = 0;
  let sewingComplete = 0;
  let inSewing = 0;
  let sewingPending = 0;
  let washReceive = 0;
  let inFinishing = 0;
  let readyForReview = 0;
  let fitReview = 0;
  let sentForFinishReview = 0;
  let readyToSent = 0;

  for (const item of gllSamples) {
    const fab = isStageDone(item, 'fabricInHouse');
    const shrink = isStageDone(item, 'shrinkageDone');
    const cut = isStageDone(item, 'cuttingStatus');
    const sewIn = isStageDone(item, 'sewingInput');
    const sewOut = isStageDone(item, 'sewingOutput');

    if (fab) fabricInhouse += 1;
    if (shrink) shrinkageDone += 1;
    if (cut) cuttingComplete += 1;
    if (fab && !cut) cuttingPending += 1;

    if (sewOut) sewingComplete += 1;
    if (sewIn && !sewOut) inSewing += 1;
    if (cut && !sewIn && !sewOut) sewingPending += 1;

    if (isStageDone(item, 'washReceived')) washReceive += 1;
    if (isStageDone(item, 'inFinishing')) inFinishing += 1;
    if (isStageDone(item, 'readyForReview')) readyForReview += 1;
    if (isStageDone(item, 'fitReviewStatus')) fitReview += 1;
    if (isStageDone(item, 'finishReviewStatus')) sentForFinishReview += 1;
    if (isStageDone(item, 'readyToSend')) readyToSent += 1;
  }

  return {
    totalPc9: gllSamples.length,
    fabricInhouse,
    shrinkageDone,
    cuttingComplete,
    cuttingPending,
    sewingComplete,
    inSewing,
    sewingPending,
    washReceive,
    inFinishing,
    readyForReview,
    fitReview,
    sentForFinishReview,
    readyToSent,
  };
}

export function getDeadlineStatus(deadline: string): 'overdue' | 'soon' | 'normal' | 'none' {
  if (!deadline.trim()) return 'none';
  const parsed = Date.parse(deadline);
  if (Number.isNaN(parsed)) return 'normal';
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const diffDays = Math.ceil((parsed - todayStart) / 86_400_000);
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 3) return 'soon';
  return 'normal';
}
