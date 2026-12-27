import { useRef, useState } from 'react';
import {
  Camera,
  Cloud,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AppSettings,
  SaveStatus,
  Scenario,
  ScenarioSummary,
} from '../types/scenario';
import { formatDateTimeJa, triggerDownload } from '../utils/format';
import { validateScenarioJson } from '../utils/validation';

interface DataTabProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => void;
  onClearSettings: () => void;
  activeScenario: Scenario;
  scenarios: ScenarioSummary[];
  saveStatus: SaveStatus;
  statusMessage: string | null;
  busy: boolean;
  onRefreshList: () => Promise<void>;
  onLoadScenario: (id: string) => Promise<void>;
  onSaveToDrive: (forceOverwrite?: boolean) => Promise<void>;
  onCreateNewScenario: (id: string, name: string) => Promise<void>;
  onDuplicateScenario: () => Promise<void>;
  onDeleteScenario: (id: string) => Promise<void>;
  onCreateSnapshot: (label: string) => Promise<void>;
  onImportScenario: (scenario: Scenario) => void;
  onLoadSample: () => void;
  conflictUpdatedAt: string | null;
}

export function DataTab({
  settings,
  onSaveSettings,
  onClearSettings,
  activeScenario,
  scenarios,
  saveStatus,
  statusMessage,
  busy,
  onRefreshList,
  onLoadScenario,
  onSaveToDrive,
  onCreateNewScenario,
  onDuplicateScenario,
  onDeleteScenario,
  onCreateSnapshot,
  onImportScenario,
  onLoadSample,
  conflictUpdatedAt,
}: DataTabProps) {
  const [apiUrl, setApiUrl] = useState(settings.apiUrl);
  const [apiToken, setApiToken] = useState(settings.apiToken);
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isConfigured = Boolean(settings.apiUrl.trim() && settings.apiToken.trim());

  const handleSaveCreds = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = { apiUrl: apiUrl.trim(), apiToken: apiToken.trim() };
    onSaveSettings(next);
  };

  const handleExportJson = () => {
    triggerDownload(
      `${activeScenario.id}.json`,
      JSON.stringify(activeScenario, null, 2),
      'application/json;charset=utf-8;',
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const checked = validateScenarioJson(parsed);
      if (!checked.ok) {
        setImportError(checked.errors.join('\n'));
        return;
      }
      onImportScenario(checked.scenario);
    } catch {
      setImportError('JSONファイルの読み込みに失敗しました。');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4 px-3 pt-3 pb-4 md:px-6 md:max-w-3xl md:mx-auto">
      {/* 現在のシナリオ操作 */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-400">表示中のシナリオ</div>
            <div className="truncate text-sm font-bold text-slate-100">
              {activeScenario.name}
            </div>
            <div className="text-[10px] text-slate-500 tabular-nums">
              ID: {activeScenario.id} / 更新: {formatDateTimeJa(activeScenario.updatedAt)}
            </div>
          </div>
          <SaveStatusBadge status={saveStatus} />
        </div>

        {statusMessage && (
          <div
            className={`rounded-xl px-3 py-2 text-xs ${
              saveStatus === 'conflict' || saveStatus === 'error'
                ? 'border border-rose-500/35 bg-rose-950/40 text-rose-200'
                : 'border border-slate-700 bg-slate-800/70 text-slate-200'
            }`}
          >
            {statusMessage}
          </div>
        )}

        {saveStatus === 'conflict' && (
          <div className="flex flex-wrap gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-100">
            <div className="w-full">
              別端末で更新されています（Drive側: {conflictUpdatedAt ? formatDateTimeJa(conflictUpdatedAt) : '不明'}）。
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => onLoadScenario(activeScenario.id)}
              className="rounded-lg bg-slate-800 px-3 py-1.5 font-medium text-slate-100"
            >
              Drive版を再読込
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onSaveToDrive(true)}
              className="rounded-lg bg-amber-500 px-3 py-1.5 font-semibold text-slate-950"
            >
              手元版で上書き
            </button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy || !isConfigured}
            onClick={() => onSaveToDrive(false)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-3 py-2.5 text-xs font-semibold text-slate-950 disabled:opacity-40 active:bg-sky-400"
          >
            <Save className="h-4 w-4" />
            Driveへ保存
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onDuplicateScenario}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-medium text-slate-100 disabled:opacity-40 active:bg-slate-700"
          >
            <Copy className="h-4 w-4" />
            複製して作成
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-medium text-slate-100 active:bg-slate-700"
          >
            <Upload className="h-4 w-4" />
            JSON読込
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-medium text-slate-100 active:bg-slate-700"
          >
            <Download className="h-4 w-4" />
            JSON出力
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleFileChange}
        />

        {importError && (
          <pre className="whitespace-pre-wrap rounded-xl border border-rose-500/40 bg-rose-950/35 p-2.5 text-[11px] text-rose-200">
            {importError}
          </pre>
        )}

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={onLoadSample}
            className="text-[11px] text-slate-400 underline underline-offset-2 hover:text-slate-200"
          >
            サンプルシナリオ（ダミー値）を表示
          </button>
        </div>
      </section>

      {/* スナップショット作成 */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Camera className="h-4 w-4 text-emerald-400" />
          スナップショット保存（予実管理用）
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={snapshotLabel}
            onChange={(e) => setSnapshotLabel(e.target.value)}
            placeholder="例: 2026年末確定"
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={busy || !isConfigured}
            onClick={async () => {
              await onCreateSnapshot(snapshotLabel || 'snapshot');
              setSnapshotLabel('');
            }}
            className="shrink-0 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 disabled:opacity-40"
          >
            保存
          </button>
        </div>
      </section>

      {/* Drive シナリオ一覧 */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Cloud className="h-4 w-4 text-sky-400" />
            Google Drive シナリオ
          </div>
          <button
            type="button"
            disabled={busy || !isConfigured}
            onClick={onRefreshList}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 disabled:opacity-40"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
            更新
          </button>
        </div>

        {!isConfigured ? (
          <p className="text-xs text-slate-400">
            下の「GAS接続設定」にURLとトークンを入力すると、Drive上のシナリオを同期できます。
          </p>
        ) : scenarios.length === 0 ? (
          <p className="text-xs text-slate-400">
            シナリオが見つかりません。「更新」を押すか、現在のシナリオを保存してください。
          </p>
        ) : (
          <ul className="space-y-2">
            {scenarios.map((s) => (
              <li
                key={s.id}
                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                  s.id === activeScenario.id
                    ? 'border-sky-500/45 bg-sky-950/30'
                    : 'border-slate-800 bg-slate-950/60'
                }`}
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold text-slate-100">{s.name}</div>
                  <div className="text-[10px] text-slate-500 tabular-nums">
                    {s.id} ・ {formatDateTimeJa(s.updatedAt)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onLoadScenario(s.id)}
                    className="flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1.5 text-[11px] font-medium text-sky-300"
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    開く
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`${s.name}をゴミ箱へ移動`}
                    onClick={() => {
                      if (window.confirm(`「${s.name}」をGoogle Driveのゴミ箱へ移動しますか？`)) {
                        void onDeleteScenario(s.id);
                      }
                    }}
                    className="rounded-lg bg-slate-800 p-1.5 text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* 新規シナリオ作成 */}
        <div className="border-t border-slate-800 pt-3 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <FilePlus2 className="h-3.5 w-3.5 text-sky-400" />
            現在の内容を別名で新規作成
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="ID（英数字例: plan_3pct）"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="表示名（例: 運用3%プラン）"
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={busy || !newId.trim() || !newName.trim()}
            onClick={async () => {
              await onCreateNewScenario(newId.trim(), newName.trim());
              setNewId('');
              setNewName('');
            }}
            className="w-full rounded-xl border border-sky-500/40 bg-sky-500/15 py-2 text-xs font-semibold text-sky-200 disabled:opacity-40"
          >
            新規シナリオとして作成
          </button>
        </div>
      </section>

      {/* GAS 接続設定（トークンはURLパラメータ不使用・手入力のみ） */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 space-y-3">
        <h2 className="text-sm font-semibold text-slate-100">GAS 接続設定</h2>
        <p className="text-[11px] leading-relaxed text-slate-400">
          URLとAPIトークンはこの端末の <code className="text-slate-300">localStorage</code>（固有キー <code className="text-slate-300">lifeplan_v1_*</code>）にのみ保存されます。URLクエリでのトークン受け渡しは無効化しています。
        </p>
        <form onSubmit={handleSaveCreds} className="space-y-2.5">
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">GAS WebアプリURL</label>
            <input
              type="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-slate-400">APIトークン</label>
            <input
              type="password"
              value={apiToken}
              onChange={(e) => setApiToken(e.target.value)}
              placeholder="スクリプトプロパティの API_TOKEN"
              autoComplete="off"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-slate-100 py-2 text-xs font-semibold text-slate-950 active:bg-slate-200"
            >
              接続設定を保存
            </button>
            <button
              type="button"
              onClick={() => {
                setApiUrl('');
                setApiToken('');
                onClearSettings();
              }}
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300"
            >
              消去
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function SaveStatusBadge({ status }: { status: SaveStatus }) {
  const styles: Record<SaveStatus, { label: string; cls: string }> = {
    idle: { label: 'ローカル', cls: 'bg-slate-800 text-slate-300 border-slate-700' },
    dirty: { label: '未保存', cls: 'bg-amber-500/20 text-amber-200 border-amber-500/40' },
    saving: { label: '保存中...', cls: 'bg-sky-500/20 text-sky-200 border-sky-500/40' },
    saved: { label: '保存済', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40' },
    conflict: { label: '競合あり', cls: 'bg-rose-500/20 text-rose-200 border-rose-500/40' },
    error: { label: 'エラー', cls: 'bg-rose-500/20 text-rose-200 border-rose-500/40' },
  };
  const s = styles[status];
  return (
    <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${s.cls}`}>
      {s.label}
    </span>
  );
}
