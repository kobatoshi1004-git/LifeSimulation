import { RefreshCw, X } from 'lucide-react';

interface PwaUpdateBannerProps {
  visible: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

export function PwaUpdateBanner({ visible, onUpdate, onDismiss }: PwaUpdateBannerProps) {
  if (!visible) return null;

  return (
    <div className="mx-3 mt-2 flex items-center justify-between gap-2 rounded-xl border border-sky-500/40 bg-sky-950/80 px-3 py-2.5 text-xs text-sky-100 shadow-lg backdrop-blur">
      <div className="flex items-center gap-2 min-w-0">
        <RefreshCw className="h-4 w-4 shrink-0 text-sky-400" />
        <span className="truncate">新しいバージョンがあります</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onUpdate}
          className="rounded-lg bg-sky-500 px-2.5 py-1 font-semibold text-slate-950 active:bg-sky-400"
        >
          再読込
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="閉じる"
          className="rounded-lg p-1 text-sky-300 hover:bg-sky-900/60"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
