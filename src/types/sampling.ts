export type BrandId = 'levis' | 'orbico' | 'liverpool';

export type CategoryId = 'general' | 'proto' | 'gll_lf_ms' | 'cs_sms';

export type StageKey =
  | 'fabricInHouse'
  | 'shrinkageDone'
  | 'cuttingStatus'
  | 'sewingInput'
  | 'sewingOutput'
  | 'washSent'
  | 'washCompleted'
  | 'washReceived'
  | 'inFinishing'
  | 'readyForReview'
  | 'fitReviewStatus'
  | 'finishReviewStatus'
  | 'readyToSend'
  | 'sendingDate'
  | 'awb';

export interface StageEntry {
  done: boolean;
  date: string;
  updatedBy?: string;
  updatedAt?: string;
}

export type StageMap = Partial<Record<StageKey, StageEntry>>;

export interface SampleItem {
  id: string;
  workspaceId: string;
  brand: BrandId;
  category: CategoryId;
  sampleType: string;
  pc5: string;
  pc9: string;
  color: string;
  fabricCode: string;
  fabricDetails: string;
  gender: string;
  size: string;
  qty: number;
  merchandiser: string;
  deadline: string;
  remarks: string;
  awb: string;
  sortOrder: number;
  stages: StageMap;
  createdByUid: string;
  createdByName: string;
  lastUpdatedBy: string;
  lastUpdatedAction: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  workspaceId: string;
  sampleId: string;
  pc9: string;
  brand: BrandId;
  actorUid: string;
  actorName: string;
  summary: string;
  createdAt: string;
}

export interface StageDefinition {
  key: StageKey;
  label: string;
  shortLabel: string;
  isAwbField?: boolean;
}

export interface CategoryDefinition {
  id: CategoryId;
  label: string;
  shortLabel: string;
  description: string;
  hasGllSummary?: boolean;
}

export interface BrandDefinition {
  id: BrandId;
  name: string;
  categories: CategoryDefinition[];
}

export interface GllSummaryMetrics {
  totalPc9: number;
  fabricInhouse: number;
  shrinkageDone: number;
  cuttingComplete: number;
  cuttingPending: number;
  sewingComplete: number;
  inSewing: number;
  sewingPending: number;
  washReceive: number;
  inFinishing: number;
  readyForReview: number;
  fitReview: number;
  sentForFinishReview: number;
  readyToSent: number;
}

export interface ParsedRequisitionRow {
  tempId: string;
  brand: BrandId;
  category: CategoryId;
  sampleType: string;
  pc5: string;
  pc9: string;
  color: string;
  fabricCode: string;
  fabricDetails: string;
  gender: string;
  size: string;
  qty: number;
  merchandiser: string;
  deadline: string;
  remarks: string;
}
