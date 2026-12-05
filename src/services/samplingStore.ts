import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { SEED_ACTIVITY, SEED_SAMPLES } from '../data/seedSamples';
import type {
  ActivityLog,
  BrandId,
  CategoryId,
  ParsedRequisitionRow,
  SampleItem,
  StageMap,
} from '../types/sampling';
import { DEFAULT_WORKSPACE_ID, formatShortName } from '../utils/samplingConfig';

const LOCAL_SAMPLES_KEY = 'atelier_track_samples_v1';
const LOCAL_ACTIVITY_KEY = 'atelier_track_activity_v1';
const LOCAL_MEMBER_UID_KEY = 'atelier_track_member_uid_v1';
const BROADCAST_CHANNEL_NAME = 'atelier_track_sync_v1';

function clampString(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

export function sanitizeDocId(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 96);
  const rand = Math.random().toString(36).slice(2, 8);
  return cleaned ? `${cleaned}-${rand}` : `item-${Date.now()}-${rand}`;
}

export function getOrCreateMemberUid(authUid?: string | null): string {
  if (authUid && /^[a-zA-Z0-9_-]{1,128}$/.test(authUid)) {
    return authUid;
  }
  try {
    const existing = window.localStorage.getItem(LOCAL_MEMBER_UID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{1,128}$/.test(existing)) {
      return existing;
    }
    const created = `member-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(LOCAL_MEMBER_UID_KEY, created);
    return created;
  } catch {
    return `member-${Date.now().toString(36)}`;
  }
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

export function loadLocalSamples(): SampleItem[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_SAMPLES_KEY);
    if (!raw) {
      window.localStorage.setItem(LOCAL_SAMPLES_KEY, JSON.stringify(SEED_SAMPLES));
      return SEED_SAMPLES;
    }
    const parsed = JSON.parse(raw) as SampleItem[];
    return Array.isArray(parsed) ? parsed : SEED_SAMPLES;
  } catch {
    return SEED_SAMPLES;
  }
}

export function loadLocalActivity(): ActivityLog[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ACTIVITY_KEY);
    if (!raw) {
      window.localStorage.setItem(LOCAL_ACTIVITY_KEY, JSON.stringify(SEED_ACTIVITY));
      return SEED_ACTIVITY;
    }
    const parsed = JSON.parse(raw) as ActivityLog[];
    return Array.isArray(parsed) ? parsed : SEED_ACTIVITY;
  } catch {
    return SEED_ACTIVITY;
  }
}

export function saveLocalState(samples: SampleItem[], activity: ActivityLog[]): void {
  try {
    window.localStorage.setItem(LOCAL_SAMPLES_KEY, JSON.stringify(samples));
    window.localStorage.setItem(LOCAL_ACTIVITY_KEY, JSON.stringify(activity.slice(0, 60)));
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      ch.postMessage({ type: 'sync', updatedAt: Date.now() });
      ch.close();
    }
  } catch {
    // Storage quota or private browsing restriction
  }
}

export function subscribeLocalBroadcast(onUpdate: () => void): () => void {
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_SAMPLES_KEY || e.key === LOCAL_ACTIVITY_KEY) {
      onUpdate();
    }
  };
  window.addEventListener('storage', onStorage);

  let ch: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    ch = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
    ch.onmessage = () => onUpdate();
  }

  return () => {
    window.removeEventListener('storage', onStorage);
    ch?.close();
  };
}

export async function ensureWorkspaceMembership(
  memberUid: string,
  displayName: string,
  workspaceId = DEFAULT_WORKSPACE_ID
): Promise<{ isNewWorkspace: boolean }> {
  const wsPath = `workspaces/${workspaceId}`;
  const wsRef = doc(db, 'workspaces', workspaceId);
  let isNewWorkspace = false;

  try {
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      isNewWorkspace = true;
      await setDoc(wsRef, {
        id: workspaceId,
        name: 'Dekko Isho Sampling Team',
        ownerId: memberUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }

  const memberPath = `workspaces/${workspaceId}/members/${memberUid}`;
  const memberRef = doc(db, 'workspaces', workspaceId, 'members', memberUid);
  const safeName = clampString(displayName || 'Team Member', 60);

  try {
    const memberSnap = await getDoc(memberRef);
    if (!memberSnap.exists()) {
      await setDoc(memberRef, {
        uid: memberUid,
        workspaceId,
        displayName: safeName,
        role: 'member',
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else if (memberSnap.data()?.displayName !== safeName) {
      await updateDoc(memberRef, {
        displayName: safeName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, memberPath);
  }

  if (isNewWorkspace) {
    await seedCloudWorkspaceOnce(workspaceId, memberUid, safeName);
  }

  return { isNewWorkspace };
}

export function subscribeCloudSamples(
  workspaceId: string,
  onSamples: (items: SampleItem[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `workspaces/${workspaceId}/samples`;
  const q = query(
    collection(db, 'workspaces', workspaceId, 'samples'),
    where('workspaceId', '==', workspaceId),
    limit(300)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SampleItem[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          workspaceId: String(d.workspaceId ?? workspaceId),
          brand: d.brand as BrandId,
          category: d.category as CategoryId,
          sampleType: String(d.sampleType ?? ''),
          pc5: String(d.pc5 ?? ''),
          pc9: String(d.pc9 ?? ''),
          color: String(d.color ?? ''),
          fabricCode: String(d.fabricCode ?? ''),
          fabricDetails: String(d.fabricDetails ?? ''),
          gender: String(d.gender ?? ''),
          size: String(d.size ?? ''),
          qty: Number(d.qty ?? 1),
          merchandiser: String(d.merchandiser ?? ''),
          deadline: String(d.deadline ?? ''),
          remarks: String(d.remarks ?? ''),
          awb: String(d.awb ?? ''),
          sortOrder: Number(d.sortOrder ?? 0),
          stages: (d.stages ?? {}) as StageMap,
          createdByUid: String(d.createdByUid ?? ''),
          createdByName: String(d.createdByName ?? 'Team'),
          lastUpdatedBy: String(d.lastUpdatedBy ?? 'Team'),
          lastUpdatedAction: String(d.lastUpdatedAction ?? ''),
          createdAt: toIsoString(d.createdAt),
          updatedAt: toIsoString(d.updatedAt),
        };
      });
      items.sort((a, b) => a.sortOrder - b.sortOrder || a.pc9.localeCompare(b.pc9));
      onSamples(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export function subscribeCloudActivity(
  workspaceId: string,
  onActivity: (logs: ActivityLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `workspaces/${workspaceId}/activity`;
  const q = query(
    collection(db, 'workspaces', workspaceId, 'activity'),
    where('workspaceId', '==', workspaceId),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const logs: ActivityLog[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          workspaceId: String(d.workspaceId ?? workspaceId),
          sampleId: String(d.sampleId ?? ''),
          pc9: String(d.pc9 ?? ''),
          brand: d.brand as BrandId,
          actorUid: String(d.actorUid ?? ''),
          actorName: String(d.actorName ?? 'Team'),
          summary: String(d.summary ?? ''),
          createdAt: toIsoString(d.createdAt),
        };
      });
      logs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      onActivity(logs.slice(0, 40));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );
}

export async function createCloudSamplesBatch(
  workspaceId: string,
  memberUid: string,
  actorDisplayName: string,
  rows: ParsedRequisitionRow[],
  existingCount: number
): Promise<void> {
  const shortActor = clampString(formatShortName(actorDisplayName), 60);
  const batch = writeBatch(db);
  const path = `workspaces/${workspaceId}/samples`;

  rows.forEach((row, index) => {
    const id = sanitizeDocId(`${row.brand}-${row.pc9}`);
    const ref = doc(db, 'workspaces', workspaceId, 'samples', id);
    batch.set(ref, {
      id,
      workspaceId,
      brand: row.brand,
      category: row.category,
      sampleType: clampString(row.sampleType, 120),
      pc5: clampString(row.pc5, 64),
      pc9: clampString(row.pc9 || row.pc5 || 'NEW-PC9', 64),
      color: clampString(row.color, 200),
      fabricCode: clampString(row.fabricCode, 200),
      fabricDetails: clampString(row.fabricDetails, 300),
      gender: clampString(row.gender, 60),
      size: clampString(row.size, 60),
      qty: Math.max(0, Math.min(100000, Number(row.qty) || 1)),
      merchandiser: clampString(row.merchandiser || shortActor, 80),
      deadline: clampString(row.deadline, 64),
      remarks: clampString(row.remarks, 500),
      awb: '',
      sortOrder: existingCount + index,
      stages: {},
      createdByUid: memberUid,
      createdByName: shortActor,
      lastUpdatedBy: shortActor,
      lastUpdatedAction: 'Imported from requisition',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  const actId = sanitizeDocId(`import-${Date.now()}`);
  const actRef = doc(db, 'workspaces', workspaceId, 'activity', actId);
  batch.set(actRef, {
    id: actId,
    workspaceId,
    sampleId: 'batch',
    pc9: rows.length === 1 ? clampString(rows[0].pc9, 64) : `${rows.length} items`,
    brand: rows[0]?.brand ?? 'levis',
    actorUid: memberUid,
    actorName: shortActor,
    summary: clampString(`Imported ${rows.length} sample${rows.length === 1 ? '' : 's'}`, 200),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudSampleStages(
  workspaceId: string,
  memberUid: string,
  actorDisplayName: string,
  sample: SampleItem,
  nextStages: StageMap,
  nextAwb: string,
  actionSummary: string
): Promise<void> {
  const shortActor = clampString(formatShortName(actorDisplayName), 60);
  const sampleRef = doc(db, 'workspaces', workspaceId, 'samples', sample.id);
  const actId = sanitizeDocId(`act-${Date.now()}`);
  const actRef = doc(db, 'workspaces', workspaceId, 'activity', actId);
  const batch = writeBatch(db);

  batch.update(sampleRef, {
    stages: nextStages,
    awb: clampString(nextAwb, 120),
    lastUpdatedBy: shortActor,
    lastUpdatedAction: clampString(actionSummary, 160),
    updatedAt: serverTimestamp(),
  });

  batch.set(actRef, {
    id: actId,
    workspaceId,
    sampleId: clampString(sample.id, 128),
    pc9: clampString(sample.pc9, 64),
    brand: sample.brand,
    actorUid: memberUid,
    actorName: shortActor,
    summary: clampString(actionSummary, 200),
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/samples/${sample.id}`);
  }
}

export async function updateCloudSampleDetails(
  workspaceId: string,
  _memberUid: string,
  actorDisplayName: string,
  sampleId: string,
  updates: Partial<SampleItem>,
  actionSummary: string
): Promise<void> {
  const shortActor = clampString(formatShortName(actorDisplayName), 60);
  const sampleRef = doc(db, 'workspaces', workspaceId, 'samples', sampleId);
  const payload: Record<string, unknown> = {
    lastUpdatedBy: shortActor,
    lastUpdatedAction: clampString(actionSummary, 160),
    updatedAt: serverTimestamp(),
  };

  if (updates.brand !== undefined) payload.brand = updates.brand;
  if (updates.category !== undefined) payload.category = updates.category;
  if (updates.sampleType !== undefined) payload.sampleType = clampString(updates.sampleType, 120);
  if (updates.pc5 !== undefined) payload.pc5 = clampString(updates.pc5, 64);
  if (updates.pc9 !== undefined) payload.pc9 = clampString(updates.pc9, 64);
  if (updates.color !== undefined) payload.color = clampString(updates.color, 200);
  if (updates.fabricCode !== undefined) payload.fabricCode = clampString(updates.fabricCode, 200);
  if (updates.fabricDetails !== undefined) payload.fabricDetails = clampString(updates.fabricDetails, 300);
  if (updates.gender !== undefined) payload.gender = clampString(updates.gender, 60);
  if (updates.size !== undefined) payload.size = clampString(updates.size, 60);
  if (updates.qty !== undefined) payload.qty = Math.max(0, Math.min(100000, Number(updates.qty) || 1));
  if (updates.merchandiser !== undefined) payload.merchandiser = clampString(updates.merchandiser, 80);
  if (updates.deadline !== undefined) payload.deadline = clampString(updates.deadline, 64);
  if (updates.remarks !== undefined) payload.remarks = clampString(updates.remarks, 500);
  if (updates.awb !== undefined) payload.awb = clampString(updates.awb, 120);
  if (updates.sortOrder !== undefined) payload.sortOrder = Math.max(0, Math.min(1000000, updates.sortOrder));

  try {
    await updateDoc(sampleRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `workspaces/${workspaceId}/samples/${sampleId}`);
  }
}

export async function deleteCloudSample(workspaceId: string, sampleId: string): Promise<void> {
  const sampleRef = doc(db, 'workspaces', workspaceId, 'samples', sampleId);
  try {
    await deleteDoc(sampleRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `workspaces/${workspaceId}/samples/${sampleId}`);
  }
}

export async function seedCloudWorkspaceOnce(
  workspaceId: string,
  memberUid: string,
  actorDisplayName: string
): Promise<void> {
  const shortActor = clampString(formatShortName(actorDisplayName), 60);
  const batch = writeBatch(db);
  const subset = SEED_SAMPLES.slice(0, 10);

  for (const sample of subset) {
    const ref = doc(db, 'workspaces', workspaceId, 'samples', sample.id);
    batch.set(ref, {
      ...sample,
      workspaceId,
      createdByUid: memberUid,
      createdByName: shortActor,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${workspaceId}/samples`);
  }
}
