import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, Database, Home, Table2 } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { SAMPLE_SCENARIO } from './data/sampleScenario';
import { runSimulation } from './engine/calculator';
import * as api from './services/api';
import * as storage from './services/storage';
import type {
  AppSettings,
  SaveStatus,
  Scenario,
  ScenarioSummary,
  WhatIfOverrides,
} from './types/scenario';
import { HomeTab } from './components/HomeTab';
import { ChartsTab } from './components/ChartsTab';
import { TableTab } from './components/TableTab';
import { DataTab } from './components/DataTab';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';

type TabKey = 'home' | 'charts' | 'table' | 'data';

const EMPTY_OVERRIDES: WhatIfOverrides = {
  preRetirementYield: null,
  housingPurchaseAmount: null,
};

export function App() {
  const [tab, setTab] = useState<TabKey>('home');
  const [settings, setSettings] = useState<AppSettings>(() => storage.loadSettings());
  const [scenario, setScenario] = useState<Scenario>(
    () => storage.loadActiveScenario() ?? structuredClone(SAMPLE_SCENARIO),
  );
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState<string | null>(
    () => storage.loadActiveScenario()?.updatedAt ?? null,
  );
  const [scenarios, setScenarios] = useState<ScenarioSummary[]>(
    () => storage.loadCachedScenarioList(),
  );
  const [overrides, setOverrides] = useState<WhatIfOverrides>(EMPTY_OVERRIDES);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [conflictUpdatedAt, setConflictUpdatedAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const baseResult = useMemo(() => runSimulation(scenario), [scenario]);
  const result = useMemo(() => runSimulation(scenario, overrides), [scenario, overrides]);
  const isOverridden =
    overrides.preRetirementYield !== null || overrides.housingPurchaseAmount !== null;

  // アクティブシナリオをローカルキャッシュに保持（起動時即表示用）
  useEffect(() => {
    storage.saveActiveScenario(scenario);
  }, [scenario]);

  const handleRefreshList = useCallback(async (overrideSettings?: AppSettings) => {
    const activeSettings = overrideSettings ?? settings;
    if (!activeSettings.apiUrl || !activeSettings.apiToken) return;
    setBusy(true);
    try {
      const res = await api.listScenarios(activeSettings);
      if (res.ok) {
        setScenarios(res.scenarios);
        storage.saveCachedScenarioList(res.scenarios);
        setStatusMessage(`一覧を更新しました（${res.scenarios.length}件）`);
        if (saveStatus === 'error') setSaveStatus('idle');
      } else {
        setSaveStatus('error');
        setStatusMessage(res.message || `一覧取得エラー: ${res.error}`);
      }
    } finally {
      setBusy(false);
    }
  }, [settings, saveStatus]);

  // 起動時に接続設定があれば裏で一覧更新
  useEffect(() => {
    if (settings.apiUrl && settings.apiToken) {
      void handleRefreshList(settings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLoadScenario = async (id: string) => {
    const cached = storage.loadCachedScenario(id);
    if (cached) {
      setScenario(cached);
      setExpectedUpdatedAt(cached.updatedAt);
      setOverrides(EMPTY_OVERRIDES);
    }
    setBusy(true);
    setConflictUpdatedAt(null);
    try {
      const res = await api.getScenario(settings, id);
      if (res.ok) {
        setScenario(res.data);
        setExpectedUpdatedAt(res.data.updatedAt);
        storage.saveCachedScenario(res.data);
        setOverrides(EMPTY_OVERRIDES);
        setSaveStatus('saved');
        setStatusMessage(`「${res.data.name}」を読み込みました。`);
      } else {
        setSaveStatus('error');
        setStatusMessage(res.message || `読込エラー: ${res.error}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToDrive = async (forceOverwrite = false) => {
    setBusy(true);
    setSaveStatus('saving');
    setStatusMessage('Google Driveへ保存中...');
    try {
      const expected = forceOverwrite ? conflictUpdatedAt : expectedUpdatedAt;
      const res = await api.saveScenario(settings, scenario, expected);
      if (res.ok) {
        const updated: Scenario = { ...scenario, updatedAt: res.updatedAt };
        setScenario(updated);
        setExpectedUpdatedAt(res.updatedAt);
        setConflictUpdatedAt(null);
        storage.saveCachedScenario(updated);
        setSaveStatus('saved');
        setStatusMessage('Google Driveに保存しました。');
        void handleRefreshList();
      } else if (res.error === 'CONFLICT') {
        setConflictUpdatedAt(res.currentUpdatedAt ?? null);
        setSaveStatus('conflict');
        setStatusMessage('他の端末で更新されているため保存を中断しました。');
      } else {
        setSaveStatus('error');
        setStatusMessage(res.message || `保存エラー: ${res.error}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateNewScenario = async (id: string, name: string) => {
    if (!api.isValidScenarioId(id)) {
      setSaveStatus('error');
      setStatusMessage('IDは半角英数字・ハイフン・アンダースコア（1〜64文字）で指定してください。');
      return;
    }
    const created: Scenario = {
      ...structuredClone(scenario),
      id,
      name,
      updatedAt: new Date().toISOString(),
    };
    setScenario(created);
    setExpectedUpdatedAt(null);
    setOverrides(EMPTY_OVERRIDES);
    setSaveStatus('dirty');
    setStatusMessage(`新規シナリオ「${name}」を作成しました。Driveへ保存できます。`);
  };

  const handleDuplicateScenario = async () => {
    const suffix = String(Date.now()).slice(-5);
    const copyId = `${scenario.id.slice(0, 50)}_copy_${suffix}`;
    await handleCreateNewScenario(copyId, `${scenario.name}（コピー）`);
  };

  const handleDeleteScenario = async (id: string) => {
    setBusy(true);
    try {
      const res = await api.deleteScenario(settings, id);
      if (res.ok) {
        storage.removeCachedScenario(id);
        setStatusMessage('シナリオをゴミ箱へ移動しました。');
        await handleRefreshList();
      } else {
        setSaveStatus('error');
        setStatusMessage(res.message || `削除エラー: ${res.error}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSnapshot = async (label: string) => {
    setBusy(true);
    try {
      const res = await api.createSnapshot(settings, label, scenario);
      if (res.ok) {
        setStatusMessage(`スナップショットを作成しました: ${res.filename}`);
      } else {
        setSaveStatus('error');
        setStatusMessage(res.message || `スナップショットエラー: ${res.error}`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleImportScenario = (imported: Scenario) => {
    setScenario(imported);
    setExpectedUpdatedAt(imported.updatedAt || null);
    setOverrides(EMPTY_OVERRIDES);
    setSaveStatus('dirty');
    setStatusMessage(`「${imported.name}」を読み込みました（未保存）。`);
    setTab('home');
  };

  const handleLoadSample = () => {
    setScenario(structuredClone(SAMPLE_SCENARIO));
    setExpectedUpdatedAt(null);
    setOverrides(EMPTY_OVERRIDES);
    setSaveStatus('idle');
    setStatusMessage('ダミー値のサンプルシナリオを表示しています。');
    setTab('home');
  };

  const handleSaveSettings = (next: AppSettings) => {
    storage.saveSettings(next);
    setSettings(next);
    setStatusMessage('接続設定を保存しました。');
    if (next.apiUrl && next.apiToken) {
      void handleRefreshList(next);
    }
  };

  const handleClearSettings = () => {
    storage.clearSettings();
    setSettings({ apiUrl: '', apiToken: '' });
    setScenarios([]);
    storage.saveCachedScenarioList([]);
    setStatusMessage('接続設定を消去しました。');
  };

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      {/* ヘッダー */}
      <header className="sticky top-0 z-20 border-b border-slate-800/80 bg-slate-950/90 pt-safe backdrop-blur">
        <div className="flex h-13 items-center justify-between gap-2 px-3.5 md:max-w-6xl md:mx-auto md:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              <h1 className="truncate text-sm font-bold tracking-tight text-slate-50">
                LifePlan Studio
              </h1>
            </div>
            <div className="truncate text-[10px] text-slate-400">{scenario.name}</div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {isOverridden && (
              <span className="rounded-full border border-sky-500/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                試算中
              </span>
            )}
            {saveStatus === 'dirty' && (
              <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                未保存
              </span>
            )}
            {saveStatus === 'conflict' && (
              <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                競合
              </span>
            )}
          </div>
        </div>
      </header>

      <PwaUpdateBanner
        visible={needRefresh}
        onUpdate={() => void updateServiceWorker(true)}
        onDismiss={() => setNeedRefresh(false)}
      />

      {/* メインコンテンツ */}
      <main className="pb-nav-safe">
        {tab === 'home' && (
          <HomeTab
            scenario={scenario}
            baseResult={baseResult}
            result={result}
            overrides={overrides}
            onChangeOverrides={setOverrides}
            onResetOverrides={() => setOverrides(EMPTY_OVERRIDES)}
            onNavigateTab={(t) => setTab(t)}
          />
        )}
        {tab === 'charts' && (
          <ChartsTab result={result} baseResult={baseResult} isOverridden={isOverridden} />
        )}
        {tab === 'table' && <TableTab scenario={scenario} result={result} />}
        {tab === 'data' && (
          <DataTab
            settings={settings}
            onSaveSettings={handleSaveSettings}
            onClearSettings={handleClearSettings}
            activeScenario={scenario}
            scenarios={scenarios}
            saveStatus={saveStatus}
            statusMessage={statusMessage}
            busy={busy}
            onRefreshList={() => handleRefreshList()}
            onLoadScenario={handleLoadScenario}
            onSaveToDrive={handleSaveToDrive}
            onCreateNewScenario={handleCreateNewScenario}
            onDuplicateScenario={handleDuplicateScenario}
            onDeleteScenario={handleDeleteScenario}
            onCreateSnapshot={handleCreateSnapshot}
            onImportScenario={handleImportScenario}
            onLoadSample={handleLoadSample}
            conflictUpdatedAt={conflictUpdatedAt}
          />
        )}
      </main>

      {/* ボトムナビゲーション（モバイルアプリ風） */}
      <nav
        aria-label="メインナビゲーション"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-800 bg-slate-950/95 pb-safe backdrop-blur"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4">
          <NavButton
            active={tab === 'home'}
            label="ホーム"
            icon={<Home className="h-5 w-5" />}
            onClick={() => setTab('home')}
          />
          <NavButton
            active={tab === 'charts'}
            label="グラフ"
            icon={<BarChart3 className="h-5 w-5" />}
            onClick={() => setTab('charts')}
          />
          <NavButton
            active={tab === 'table'}
            label="明細"
            icon={<Table2 className="h-5 w-5" />}
            onClick={() => setTab('table')}
          />
          <NavButton
            active={tab === 'data'}
            label="データ"
            icon={<Database className="h-5 w-5" />}
            onClick={() => setTab('data')}
          />
        </div>
      </nav>
    </div>
  );
}

function NavButton({
  active,
  label,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-medium transition ${
        active ? 'text-sky-400' : 'text-slate-400 active:text-slate-200'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

export default App;
