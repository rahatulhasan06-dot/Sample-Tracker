import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Clock,
  Cloud,
  CloudOff,
  FileSpreadsheet,
  Layers,
  LogOut,
  Plus,
  Search,
  User as UserIcon,
} from 'lucide-react';
import { auth, googleProvider } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EntryNameGate } from './components/EntryNameGate';
import {
  GllSummaryDashboard,
  type GllSummaryFilterKey,
} from './components/GllSummaryDashboard';
import { SampleListView } from './components/SampleListView';
import { ExcelUploadModal } from './components/ExcelUploadModal';
import { SampleFormModal } from './components/SampleFormModal';
import {
  createCloudSamplesBatch,
  deleteCloudSample,
  ensureWorkspaceMembership,
  loadLocalActivity,
  loadLocalSamples,
  sanitizeDocId,
  saveLocalState,
  seedCloudWorkspaceOnce,
  subscribeCloudActivity,
  subscribeCloudSamples,
  subscribeLocalBroadcast,
  updateCloudSampleDetails,
  updateCloudSampleStages,
} from './services/samplingStore';
import type {
  ActivityLog,
  BrandId,
  CategoryId,
  ParsedRequisitionRow,
  SampleItem,
  StageKey,
} from './types/sampling';
import {
  BRANDS,
  computeGllSummary,
  DEFAULT_WORKSPACE_ID,
  formatCurrentDateTime,
  formatRelativeTime,
  formatShortName,
  getBrandById,
  getCategoryLabel,
  getSampleProgress,
  getStagesForCategory,
  isStageDone,
} from './utils/samplingConfig';

const OPERATOR_NAME_STORAGE_KEY = 'atelier_track_operator_name_v1';

type ProgressFilter = 'all' | 'in_progress' | 'completed' | 'not_started';

function SamplingWorkspace() {
  const [operatorName, setOperatorName] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      return 'Ratul';
    }
    try {
      return window.localStorage.getItem(OPERATOR_NAME_STORAGE_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [hasEntered, setHasEntered] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1';
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudReady, setCloudReady] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [samples, setSamples] = useState<SampleItem[]>(() => loadLocalSamples());
  const [activity, setActivity] = useState<ActivityLog[]>(() => loadLocalActivity());

  const [activeBrand, setActiveBrand] = useState<BrandId>('levis');
  const [activeCategory, setActiveCategory] = useState<CategoryId>('general');
  const [searchQuery, setSearchQuery] = useState('');
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>('all');
  const [gllMetricFilter, setGllMetricFilter] = useState<GllSummaryFilterKey>('all');

  const [expandedSampleId, setExpandedSampleId] = useState<string | null>(null);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSample, setEditingSample] = useState<SampleItem | null>(null);
  const [showActivityDrawer, setShowActivityDrawer] = useState(false);
  const [showNameEditor, setShowNameEditor] = useState(false);
  const [nameEditDraft, setNameEditDraft] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const shortOperatorName = useMemo(() => formatShortName(operatorName), [operatorName]);

  const triggerToast = (message: string) => {
    setToastMessage(message);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Multi-tab local real-time sync when not using Firebase Cloud Sync
  useEffect(() => {
    if (cloudReady) return;
    return subscribeLocalBroadcast(() => {
      setSamples(loadLocalSamples());
      setActivity(loadLocalActivity());
    });
  }, [cloudReady]);

  // Firestore live real-time subscription when signed in with Google
  useEffect(() => {
    if (!authReady || !firebaseUser || !hasEntered) {
      setCloudReady(false);
      return;
    }

    let unsubSamples: (() => void) | null = null;
    let unsubActivity: (() => void) | null = null;
    let cancelled = false;

    const connect = async () => {
      try {
        setSyncError(null);
        await ensureWorkspaceMembership(
          firebaseUser,
          operatorName || firebaseUser.displayName || 'Team Member',
          DEFAULT_WORKSPACE_ID
        );
        if (cancelled) return;
        setCloudReady(true);

        unsubSamples = subscribeCloudSamples(
          DEFAULT_WORKSPACE_ID,
          (cloudItems) => {
            if (!cancelled) setSamples(cloudItems);
          },
          (err) => {
            if (!cancelled) setSyncError(err.message);
          }
        );

        unsubActivity = subscribeCloudActivity(
          DEFAULT_WORKSPACE_ID,
          (cloudLogs) => {
            if (!cancelled) setActivity(cloudLogs);
          },
          (err) => {
            if (!cancelled) setSyncError(err.message);
          }
        );
      } catch (err) {
        if (!cancelled) {
          setCloudReady(false);
          setSyncError(
            err instanceof Error ? err.message : 'Unable to connect cloud sync.'
          );
        }
      }
    };

    void connect();

    return () => {
      cancelled = true;
      unsubSamples?.();
      unsubActivity?.();
    };
  }, [authReady, firebaseUser, hasEntered, operatorName]);

  const persistName = (name: string) => {
    const trimmed = name.trim();
    setOperatorName(trimmed);
    try {
      window.localStorage.setItem(OPERATOR_NAME_STORAGE_KEY, trimmed);
    } catch {
      // ignore storage errors
    }
  };

  const handleEnterLocal = (name: string) => {
    persistName(name);
    setHasEntered(true);
  };

  const formatGoogleAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err);
    if (raw.includes('auth/unauthorized-domain')) {
      const host = window.location.hostname;
      return `Add "${host}" to Firebase Console -> Authentication -> Settings -> Authorized domains to enable Google Cloud Sync on this site. You can still click "Enter Workspace" to use the app right away.`;
    }
    return raw || 'Google sign-in was cancelled or blocked. You can still enter the workspace locally.';
  };

  const handleEnterWithGoogle = async (name: string) => {
    persistName(name);
    setIsGoogleSigningIn(true);
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setHasEntered(true);
    } catch (err) {
      setSyncError(formatGoogleAuthError(err));
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleConnectGoogleInApp = async () => {
    setIsGoogleSigningIn(true);
    setSyncError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      triggerToast(`Cloud sync connected as ${shortOperatorName}`);
    } catch (err) {
      setSyncError(formatGoogleAuthError(err));
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleSignOutCloud = async () => {
    await signOut(auth);
    setCloudReady(false);
    setSamples(loadLocalSamples());
    setActivity(loadLocalActivity());
    triggerToast('Switched to local workspace mode');
  };

  const handleSelectBrand = (brandId: BrandId) => {
    setActiveBrand(brandId);
    const brandDef = getBrandById(brandId);
    if (!brandDef.categories.some((c) => c.id === activeCategory)) {
      setActiveCategory(brandDef.categories[0].id);
    }
    setGllMetricFilter('all');
    setExpandedSampleId(null);
  };

  const handleSelectCategory = (brandId: BrandId, catId: CategoryId) => {
    setActiveBrand(brandId);
    setActiveCategory(catId);
    setGllMetricFilter('all');
    setExpandedSampleId(null);
  };

  const commitLocalMutation = (
    nextSamples: SampleItem[],
    logEntry?: Omit<ActivityLog, 'id' | 'workspaceId' | 'actorUid' | 'actorName' | 'createdAt'>
  ) => {
    const nowIso = new Date().toISOString();
    let nextActivity = activity;
    if (logEntry) {
      const createdLog: ActivityLog = {
        id: sanitizeDocId(`act-${Date.now()}`),
        workspaceId: DEFAULT_WORKSPACE_ID,
        actorUid: firebaseUser?.uid ?? 'local',
        actorName: shortOperatorName,
        createdAt: nowIso,
        ...logEntry,
      };
      nextActivity = [createdLog, ...activity].slice(0, 60);
    }
    setSamples(nextSamples);
    setActivity(nextActivity);
    saveLocalState(nextSamples, nextActivity);
  };

  const handleToggleStage = (sample: SampleItem, stageKey: StageKey, nextDone: boolean) => {
    const stageDef = getStagesForCategory(sample.brand, sample.category).find(
      (s) => s.key === stageKey
    );
    const stageLabel = stageDef?.label ?? stageKey;
    const nowStamp = formatCurrentDateTime();
    const nowIso = new Date().toISOString();

    const prevEntry = sample.stages?.[stageKey];
    const nextDate = nextDone ? nowStamp : prevEntry?.date ?? '';
    const nextStages = {
      ...sample.stages,
      [stageKey]: {
        done: nextDone,
        date: nextDate,
        updatedBy: shortOperatorName,
        updatedAt: nowIso,
      },
    };
    const actionSummary = `${nextDone ? 'Checked' : 'Unchecked'} ${stageLabel}`;

    triggerToast(`${shortOperatorName} · ${actionSummary} (${sample.pc9})`);

    if (cloudReady && firebaseUser) {
      void updateCloudSampleStages(
        DEFAULT_WORKSPACE_ID,
        firebaseUser,
        operatorName,
        sample,
        nextStages,
        sample.awb,
        actionSummary
      );
      return;
    }

    const nextSamples = samples.map((item) =>
      item.id === sample.id
        ? {
            ...item,
            stages: nextStages,
            lastUpdatedBy: shortOperatorName,
            lastUpdatedAction: actionSummary,
            updatedAt: nowIso,
          }
        : item
    );
    commitLocalMutation(nextSamples, {
      sampleId: sample.id,
      pc9: sample.pc9,
      brand: sample.brand,
      summary: actionSummary,
    });
  };

  const handleChangeStageDate = (sample: SampleItem, stageKey: StageKey, nextDate: string) => {
    const stageDef = getStagesForCategory(sample.brand, sample.category).find(
      (s) => s.key === stageKey
    );
    const stageLabel = stageDef?.label ?? stageKey;
    const nowIso = new Date().toISOString();
    const prevEntry = sample.stages?.[stageKey];
    const hasValue = nextDate.trim().length > 0;
    const nextStages = {
      ...sample.stages,
      [stageKey]: {
        done: hasValue ? true : Boolean(prevEntry?.done),
        date: nextDate,
        updatedBy: shortOperatorName,
        updatedAt: nowIso,
      },
    };
    const actionSummary = `Updated ${stageLabel} date`;

    if (cloudReady && firebaseUser) {
      void updateCloudSampleStages(
        DEFAULT_WORKSPACE_ID,
        firebaseUser,
        operatorName,
        sample,
        nextStages,
        sample.awb,
        actionSummary
      );
      return;
    }

    const nextSamples = samples.map((item) =>
      item.id === sample.id
        ? {
            ...item,
            stages: nextStages,
            lastUpdatedBy: shortOperatorName,
            lastUpdatedAction: actionSummary,
            updatedAt: nowIso,
          }
        : item
    );
    commitLocalMutation(nextSamples);
  };

  const handleChangeAwb = (sample: SampleItem, nextAwb: string) => {
    const nowIso = new Date().toISOString();
    const nowStamp = formatCurrentDateTime();
    const nextStages = nextAwb
      ? {
          ...sample.stages,
          awb: {
            done: true,
            date: sample.stages?.awb?.date || nowStamp,
            updatedBy: shortOperatorName,
            updatedAt: nowIso,
          },
        }
      : sample.stages;

    const actionSummary = nextAwb ? `Updated AWB ${nextAwb}` : 'Cleared AWB';
    triggerToast(`${shortOperatorName} · ${actionSummary} (${sample.pc9})`);

    if (cloudReady && firebaseUser) {
      void updateCloudSampleStages(
        DEFAULT_WORKSPACE_ID,
        firebaseUser,
        operatorName,
        sample,
        nextStages,
        nextAwb,
        actionSummary
      );
      return;
    }

    const nextSamples = samples.map((item) =>
      item.id === sample.id
        ? {
            ...item,
            awb: nextAwb,
            stages: nextStages,
            lastUpdatedBy: shortOperatorName,
            lastUpdatedAction: actionSummary,
            updatedAt: nowIso,
          }
        : item
    );
    commitLocalMutation(nextSamples, {
      sampleId: sample.id,
      pc9: sample.pc9,
      brand: sample.brand,
      summary: actionSummary,
    });
  };

  const handleImportRows = (rows: ParsedRequisitionRow[]) => {
    if (rows.length === 0) return;
    const first = rows[0];
    triggerToast(
      `${shortOperatorName} · Imported ${rows.length} sample${rows.length === 1 ? '' : 's'}`
    );

    if (cloudReady && firebaseUser) {
      void createCloudSamplesBatch(
        DEFAULT_WORKSPACE_ID,
        firebaseUser,
        operatorName,
        rows,
        samples.length
      );
      setActiveBrand(first.brand);
      setActiveCategory(first.category);
      return;
    }

    const nowIso = new Date().toISOString();
    const created: SampleItem[] = rows.map((row, idx) => ({
      id: sanitizeDocId(`${row.brand}-${row.pc9}`),
      workspaceId: DEFAULT_WORKSPACE_ID,
      brand: row.brand,
      category: row.category,
      sampleType: row.sampleType,
      pc5: row.pc5,
      pc9: row.pc9,
      color: row.color,
      fabricCode: row.fabricCode,
      fabricDetails: row.fabricDetails,
      gender: row.gender,
      size: row.size,
      qty: row.qty,
      merchandiser: row.merchandiser || shortOperatorName,
      deadline: row.deadline,
      remarks: row.remarks,
      awb: '',
      sortOrder: samples.length + idx,
      stages: {},
      createdByUid: 'local',
      createdByName: shortOperatorName,
      lastUpdatedBy: shortOperatorName,
      lastUpdatedAction: 'Imported from requisition',
      createdAt: nowIso,
      updatedAt: nowIso,
    }));

    commitLocalMutation([...created, ...samples], {
      sampleId: created[0].id,
      pc9: created.length === 1 ? created[0].pc9 : `${created.length} items`,
      brand: first.brand,
      summary: `Imported ${created.length} sample${created.length === 1 ? '' : 's'}`,
    });
    setActiveBrand(first.brand);
    setActiveCategory(first.category);
    setGllMetricFilter('all');
  };

  const handleSaveEdit = (sampleId: string, updates: Partial<SampleItem>) => {
    const target = samples.find((s) => s.id === sampleId);
    if (!target) return;
    const actionSummary = 'Edited sample details';
    triggerToast(`${shortOperatorName} · Updated ${updates.pc9 ?? target.pc9}`);

    if (cloudReady && firebaseUser) {
      void updateCloudSampleDetails(
        DEFAULT_WORKSPACE_ID,
        firebaseUser,
        operatorName,
        sampleId,
        updates,
        actionSummary
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const nextSamples = samples.map((s) =>
      s.id === sampleId
        ? {
            ...s,
            ...updates,
            lastUpdatedBy: shortOperatorName,
            lastUpdatedAction: actionSummary,
            updatedAt: nowIso,
          }
        : s
    );
    commitLocalMutation(nextSamples, {
      sampleId,
      pc9: updates.pc9 ?? target.pc9,
      brand: updates.brand ?? target.brand,
      summary: actionSummary,
    });
  };

  const handleMoveSampleCategory = (sample: SampleItem, nextCategory: CategoryId) => {
    if (sample.category === nextCategory) return;
    const label = getCategoryLabel(sample.brand, nextCategory);
    const actionSummary = `Moved to ${label}`;
    triggerToast(`${shortOperatorName} · Moved ${sample.pc9} to ${label}`);

    if (cloudReady && firebaseUser) {
      void updateCloudSampleDetails(
        DEFAULT_WORKSPACE_ID,
        firebaseUser,
        operatorName,
        sample.id,
        { category: nextCategory },
        actionSummary
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const nextSamples = samples.map((s) =>
      s.id === sample.id
        ? {
            ...s,
            category: nextCategory,
            lastUpdatedBy: shortOperatorName,
            lastUpdatedAction: actionSummary,
            updatedAt: nowIso,
          }
        : s
    );
    commitLocalMutation(nextSamples, {
      sampleId: sample.id,
      pc9: sample.pc9,
      brand: sample.brand,
      summary: actionSummary,
    });
  };

  const handleReorderSamples = (draggedId: string, targetId: string) => {
    const sectionItems = samples
      .filter((s) => s.brand === activeBrand && s.category === activeCategory)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const fromIdx = sectionItems.findIndex((s) => s.id === draggedId);
    const toIdx = sectionItems.findIndex((s) => s.id === targetId);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return;

    const reordered = [...sectionItems];
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);

    const orderMap = new Map<string, number>();
    reordered.forEach((item, idx) => orderMap.set(item.id, idx));

    const nowIso = new Date().toISOString();
    const nextSamples = samples.map((s) =>
      orderMap.has(s.id)
        ? {
            ...s,
            sortOrder: orderMap.get(s.id)!,
            lastUpdatedBy: s.id === draggedId ? shortOperatorName : s.lastUpdatedBy,
            lastUpdatedAction: s.id === draggedId ? 'Reordered queue' : s.lastUpdatedAction,
            updatedAt: s.id === draggedId ? nowIso : s.updatedAt,
          }
        : s
    );

    if (cloudReady && firebaseUser) {
      reordered.forEach((item, idx) => {
        if (item.sortOrder !== idx) {
          void updateCloudSampleDetails(
            DEFAULT_WORKSPACE_ID,
            firebaseUser,
            operatorName,
            item.id,
            { sortOrder: idx },
            'Reordered queue'
          );
        }
      });
      return;
    }

    commitLocalMutation(nextSamples);
  };

  const handleDeleteSample = (sample: SampleItem) => {
    triggerToast(`${shortOperatorName} · Removed ${sample.pc9}`);
    if (expandedSampleId === sample.id) setExpandedSampleId(null);

    if (cloudReady && firebaseUser) {
      void deleteCloudSample(DEFAULT_WORKSPACE_ID, sample.id);
      return;
    }

    const nextSamples = samples.filter((s) => s.id !== sample.id);
    commitLocalMutation(nextSamples, {
      sampleId: sample.id,
      pc9: sample.pc9,
      brand: sample.brand,
      summary: 'Removed sample',
    });
  };

  const handleSeedCloudSamples = async () => {
    if (!firebaseUser) return;
    await seedCloudWorkspaceOnce(DEFAULT_WORKSPACE_ID, firebaseUser, operatorName);
    triggerToast(`${shortOperatorName} · Loaded starter samples to cloud`);
  };

  const activeBrandDef = getBrandById(activeBrand);
  const activeCategoryDef =
    activeBrandDef.categories.find((c) => c.id === activeCategory) ??
    activeBrandDef.categories[0];

  const isLevisGllView = activeBrand === 'levis' && activeCategory === 'gll_lf_ms';

  const gllSummaryMetrics = useMemo(() => computeGllSummary(samples), [samples]);

  const categorySamples = useMemo(() => {
    return samples
      .filter((s) => s.brand === activeBrand && s.category === activeCategory)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.pc9.localeCompare(b.pc9));
  }, [samples, activeBrand, activeCategory]);

  const filteredSamples = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categorySamples.filter((sample) => {
      if (q) {
        const haystack = [
          sample.pc5,
          sample.pc9,
          sample.color,
          sample.fabricCode,
          sample.fabricDetails,
          sample.sampleType,
          sample.merchandiser,
          sample.awb,
          sample.lastUpdatedBy,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      const progress = getSampleProgress(sample);
      if (progressFilter === 'completed' && progress.percent < 100) return false;
      if (progressFilter === 'in_progress' && (progress.completed === 0 || progress.percent === 100))
        return false;
      if (progressFilter === 'not_started' && progress.completed > 0) return false;

      if (isLevisGllView && gllMetricFilter !== 'all') {
        const fab = isStageDone(sample, 'fabricInHouse');
        const cut = isStageDone(sample, 'cuttingStatus');
        const sewIn = isStageDone(sample, 'sewingInput');
        const sewOut = isStageDone(sample, 'sewingOutput');

        switch (gllMetricFilter) {
          case 'fabricInhouse':
            return fab;
          case 'shrinkageDone':
            return isStageDone(sample, 'shrinkageDone');
          case 'cuttingComplete':
            return cut;
          case 'cuttingPending':
            return fab && !cut;
          case 'sewingComplete':
            return sewOut;
          case 'inSewing':
            return sewIn && !sewOut;
          case 'sewingPending':
            return cut && !sewIn && !sewOut;
          case 'washReceive':
            return isStageDone(sample, 'washReceived');
          case 'inFinishing':
            return isStageDone(sample, 'inFinishing');
          case 'readyForReview':
            return isStageDone(sample, 'readyForReview');
          case 'fitReview':
            return isStageDone(sample, 'fitReviewStatus');
          case 'sentForFinishReview':
            return isStageDone(sample, 'finishReviewStatus');
          case 'readyToSent':
            return isStageDone(sample, 'readyToSend');
          default:
            return true;
        }
      }

      return true;
    });
  }, [categorySamples, searchQuery, progressFilter, isLevisGllView, gllMetricFilter]);

  const countFor = (brandId: BrandId, catId?: CategoryId) =>
    samples.filter((s) => s.brand === brandId && (catId ? s.category === catId : true)).length;

  if (!hasEntered) {
    return (
      <EntryNameGate
        initialName={operatorName}
        isGoogleSigningIn={isGoogleSigningIn}
        googleError={syncError}
        onEnterLocal={handleEnterLocal}
        onEnterWithGoogle={handleEnterWithGoogle}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#111827] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#E5E7EB] sticky top-0 h-screen">
        <div className="px-5 h-16 border-b border-[#E5E7EB] flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" aria-hidden="true" />
          </div>
          <span className="font-display text-base font-semibold tracking-tight text-[#111827] whitespace-nowrap">
            Atelier Track
          </span>
        </div>

        <nav aria-label="Brand and category navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {BRANDS.map((brand) => {
            const isBrandActive = activeBrand === brand.id;
            return (
              <div key={brand.id} className="space-y-1">
                <button
                  type="button"
                  onClick={() => handleSelectBrand(brand.id)}
                  className={`w-full px-2.5 py-1.5 rounded-lg text-left flex items-center justify-between text-xs font-semibold transition-colors ${
                    isBrandActive ? 'text-[#1E3A5F]' : 'text-[#52525B] hover:text-[#111827]'
                  }`}
                >
                  <span>{brand.name}</span>
                  <span className="font-mono tabular-nums text-[11px] text-[#71717A]">
                    {countFor(brand.id)}
                  </span>
                </button>

                <div className="space-y-0.5 pl-1">
                  {brand.categories.map((cat) => {
                    const isActive = activeBrand === brand.id && activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategory(brand.id, cat.id)}
                        className={`w-full min-h-[38px] px-2.5 py-2 rounded-lg text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors ${
                          isActive
                            ? 'bg-[#1E3A5F] text-white'
                            : 'text-[#374151] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        <span className="truncate">{cat.label}</span>
                        <span
                          className={`font-mono tabular-nums text-[11px] shrink-0 ${
                            isActive ? 'text-white/80' : 'text-[#71717A]'
                          }`}
                        >
                          {countFor(brand.id, cat.id)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#E5E7EB] space-y-2">
          <div className="px-2.5 py-2 rounded-xl bg-[#FAFAFA] border border-[#E5E7EB] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <UserIcon className="w-3.5 h-3.5 text-[#52525B] shrink-0" aria-hidden="true" />
                <span className="text-xs font-medium text-[#111827] truncate">
                  {shortOperatorName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNameEditDraft(operatorName);
                  setShowNameEditor((prev) => !prev);
                }}
                className="text-[11px] font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
              >
                Change
              </button>
            </div>

            {showNameEditor && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (nameEditDraft.trim().length >= 2) {
                    persistName(nameEditDraft);
                    setShowNameEditor(false);
                    triggerToast(`Active name set to ${formatShortName(nameEditDraft)}`);
                  }
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  aria-label="Edit your team name"
                  value={nameEditDraft}
                  onChange={(e) => setNameEditDraft(e.target.value)}
                  className="w-full px-2 py-1 text-xs bg-white border border-[#D1D5DB] rounded-md"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 text-xs font-medium text-white bg-[#1E3A5F] rounded-md shrink-0"
                >
                  Save
                </button>
              </form>
            )}

            <div className="pt-1 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
              {cloudReady && firebaseUser ? (
                <>
                  <span className="text-[11px] text-[#15803D] font-medium inline-flex items-center gap-1">
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cloud Sync Live</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOutCloud}
                    aria-label="Sign out of cloud sync"
                    className="text-[11px] text-[#52525B] hover:text-[#111827] inline-flex items-center gap-1"
                  >
                    <LogOut className="w-3 h-3" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectGoogleInApp}
                  disabled={isGoogleSigningIn}
                  className="w-full py-1.5 text-[11px] font-medium text-[#1E3A5F] hover:underline flex items-center gap-1.5"
                >
                  <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {isGoogleSigningIn ? 'Connecting...' : 'Connect Google Cloud Sync'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-8">
        {/* Top Bar (3-zone contract) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white/95 backdrop-blur-sm border-b border-[#E5E7EB] px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-sm sm:text-base font-semibold text-[#111827] truncate">
              {activeBrandDef.name}{' '}
              <span className="text-[#9CA3AF] font-normal">/</span>{' '}
              <span className="hidden sm:inline">{activeCategoryDef.label}</span>
              <span className="sm:hidden">{activeCategoryDef.shortLabel}</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowActivityDrawer((prev) => !prev)}
              aria-label="Recent Updates"
              aria-expanded={showActivityDrawer}
              className="min-h-[40px] min-w-[40px] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#374151] hover:text-[#111827] hover:bg-[#F3F4F6] rounded-lg inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Recent Updates</span>
            </button>

            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="min-h-[40px] px-3 sm:px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Upload Excel</span>
              <span className="sm:hidden">Upload</span>
            </button>
          </div>
        </header>

        {/* Mobile Category Sub-Bar (non-sticky so mobile sticky stays well below 15%) */}
        <div className="lg:hidden bg-white border-b border-[#E5E7EB] px-4 py-2.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#52525B]">
            <span>
              Signed in as <span className="font-medium text-[#111827]">{shortOperatorName}</span>
            </span>
            {cloudReady ? (
              <span className="text-[#15803D] font-medium">Cloud Sync Live</span>
            ) : (
              <button
                type="button"
                onClick={handleConnectGoogleInApp}
                className="text-[#1E3A5F] font-medium underline"
              >
                Connect Cloud Sync
              </button>
            )}
          </div>
          <div className="flex items-center gap-1.5 p-1 bg-[#F3F4F6] rounded-xl">
            {activeBrandDef.categories.map((cat) => {
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(activeBrand, cat.id)}
                  className={`flex-1 min-h-[38px] px-2 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap truncate ${
                    isActive
                      ? 'bg-white text-[#111827] shadow-xs'
                      : 'text-[#52525B] hover:text-[#111827]'
                  }`}
                >
                  {cat.shortLabel} ({countFor(activeBrand, cat.id)})
                </button>
              );
            })}
          </div>
        </div>

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
          {syncError && (
            <div
              role="alert"
              className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-xs text-[#B91C1C] flex items-center justify-between gap-4"
            >
              <span>{syncError}</span>
              <button
                type="button"
                onClick={() => setSyncError(null)}
                className="font-medium underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {cloudReady && samples.length === 0 && (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-medium text-[#111827]">
                  Your shared cloud workspace is ready
                </p>
                <p className="text-xs text-[#52525B]">
                  Upload your Excel requisition sheets or load starter samples to sync across your
                  team right away.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSeedCloudSamples}
                className="min-h-[40px] px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] hover:bg-[#162C48] rounded-lg whitespace-nowrap shrink-0"
              >
                Load Starter Samples
              </button>
            </div>
          )}

          {/* Recent Updates Panel (Collapsible) */}
          {showActivityDrawer && (
            <section
              aria-label="Recent team updates"
              className="bg-white border border-[#E5E7EB] rounded-2xl p-4 sm:p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#111827]">Recent Team Updates</h2>
                <button
                  type="button"
                  onClick={() => setShowActivityDrawer(false)}
                  className="text-xs text-[#52525B] hover:text-[#111827]"
                >
                  Close
                </button>
              </div>
              {activity.length === 0 ? (
                <p className="text-xs text-[#52525B]">No updates recorded yet.</p>
              ) : (
                <ul className="divide-y divide-[#F3F4F6] text-xs">
                  {activity.slice(0, 8).map((log) => (
                    <li
                      key={log.id}
                      className="py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-[#1E3A5F] whitespace-nowrap">
                          {log.actorName}
                        </span>
                        <span className="text-[#374151] truncate">{log.summary}</span>
                        <span className="font-mono text-[#71717A] tabular-nums">· {log.pc9}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#71717A] tabular-nums whitespace-nowrap">
                        {formatRelativeTime(log.createdAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Individual Summary Dashboard — STRICTLY ONLY for Levi's GLL, LF & MS Sampling */}
          {isLevisGllView && (
            <GllSummaryDashboard
              metrics={gllSummaryMetrics}
              activeMetricFilter={gllMetricFilter}
              onSelectMetricFilter={setGllMetricFilter}
            />
          )}

          {/* Section Description & Workspace Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-[#111827]">
                {activeCategoryDef.description}
              </p>
              <p className="text-xs text-[#52525B]">
                {filteredSamples.length} of {categorySamples.length} sample
                {categorySamples.length === 1 ? '' : 's'} ·{' '}
                {getStagesForCategory(activeBrand, activeCategory).length} tracking stages
                {activeBrand === 'levis' &&
                (activeCategory === 'proto' || activeCategory === 'gll_lf_ms')
                  ? ' (includes Fit & Finish Review)'
                  : ''}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial min-w-[200px]">
                <Search
                  className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Search samples by PC5, PC9, color, FA code, or AWB"
                  placeholder="Search PC9, color, FA code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full min-h-[40px] pl-9 pr-3 py-1.5 text-xs bg-white border border-[#E5E7EB] focus:border-[#1E3A5F] rounded-lg text-[#111827] placeholder:text-[#9CA3AF]"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in_progress', label: 'Active' },
                    { id: 'completed', label: 'Done' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setProgressFilter(tab.id)}
                    className={`min-h-[32px] px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      progressFilter === tab.id
                        ? 'bg-white text-[#111827] shadow-xs'
                        : 'text-[#52525B] hover:text-[#111827]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingSample(null);
                  setIsFormOpen(true);
                }}
                className="min-h-[40px] px-3.5 py-1.5 text-xs font-medium text-[#111827] bg-white hover:bg-[#F3F4F6] border border-[#E5E7EB] rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Sample</span>
              </button>
            </div>
          </div>

          <SampleListView
            samples={filteredSamples}
            activeBrand={activeBrand}
            activeCategory={activeCategory}
            expandedId={expandedSampleId}
            onToggleExpand={(id) =>
              setExpandedSampleId((prev) => (prev === id ? null : id))
            }
            onToggleStage={handleToggleStage}
            onChangeStageDate={handleChangeStageDate}
            onChangeAwb={handleChangeAwb}
            onReorderSamples={handleReorderSamples}
            onMoveSampleCategory={handleMoveSampleCategory}
            onEditSample={(sample) => {
              setEditingSample(sample);
              setIsFormOpen(true);
            }}
            onDeleteSample={handleDeleteSample}
            onOpenUpload={() => setIsUploadOpen(true)}
            onOpenAdd={() => {
              setEditingSample(null);
              setIsFormOpen(true);
            }}
          />
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar (height 56px + top 56px = 112px <= 13.3% of 844px) */}
      <nav
        aria-label="Mobile brand navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-[#E5E7EB] grid grid-cols-4 items-center px-1"
      >
        {BRANDS.map((brand) => {
          const isActive = activeBrand === brand.id;
          return (
            <button
              key={brand.id}
              type="button"
              onClick={() => handleSelectBrand(brand.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                isActive ? 'text-[#1E3A5F] font-semibold' : 'text-[#52525B]'
              }`}
            >
              <span className="text-xs leading-none">{brand.name}</span>
              <span className="text-[10px] font-mono tabular-nums text-[#71717A]">
                {countFor(brand.id)}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setIsUploadOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[#1E3A5F] font-medium"
        >
          <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
          <span className="text-[10px] leading-none">Upload</span>
        </button>
      </nav>

      {/* Subtle Short-Name Update Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 lg:bottom-6 right-4 lg:right-6 z-50 bg-[#111827] text-white text-xs font-medium px-4 py-2.5 rounded-xl shadow-md max-w-[calc(100vw-2rem)] truncate"
        >
          {toastMessage}
        </div>
      )}

      <ExcelUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onImportRows={handleImportRows}
      />

      <SampleFormModal
        isOpen={isFormOpen}
        defaultBrand={activeBrand}
        defaultCategory={activeCategory}
        editingSample={editingSample}
        onClose={() => {
          setIsFormOpen(false);
          setEditingSample(null);
        }}
        onSaveNew={(row) => handleImportRows([row])}
        onSaveEdit={handleSaveEdit}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SamplingWorkspace />
    </ErrorBoundary>
  );
}
