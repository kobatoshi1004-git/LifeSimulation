import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, Download, ShieldAlert } from 'lucide-react';
import type { Scenario, SimulationResult } from '../types/scenario';
import { buildCashFlowCsv, formatManYen, formatYen, triggerDownload } from '../utils/format';

interface TableTabProps {
  scenario: Scenario;
  result: SimulationResult;
}

export function TableTab({ scenario, result }: TableTabProps) {
  const [expandedYear, setExpandedYear] = useState<number | null>(null);
  const [onlyWarnings, setOnlyWarnings] = useState(false);

  const visibleRows = useMemo(
    () => (onlyWarnings ? result.rows.filter((r) => r.warnings.length > 0) : result.rows),
    [result.rows, onlyWarnings],
  );

  const handleExportCsv = () => {
    const csv = buildCashFlowCsv(scenario, result);
    const filename = `lifeplan_${scenario.id}_${scenario.baseYear}.csv`;
    triggerDownload(filename, csv, 'text/csv;charset=utf-8;');
  };

  return (
    <div className="space-y-3 px-3 pt-3 pb-4 md:px-6 md:max-w-6xl md:mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOnlyWarnings((v) => !v)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              onlyWarnings
                ? 'border-amber-500/50 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            警告のみ ({result.rows.filter((r) => r.warnings.length > 0).length})
          </button>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 active:bg-sky-500/25"
        >
          <Download className="h-3.5 w-3.5" />
          CSV出力
        </button>
      </div>

      {/* スマホ用コンパクト一覧（タップで内訳展開） */}
      <div className="space-y-2 md:hidden">
        {visibleRows.length === 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
            該当する年次データはありません
          </div>
        )}
        {visibleRows.map((row) => {
          const isOpen = expandedYear === row.year;
          const hasErr = row.warnings.some((w) => w.severity === 'error');
          const hasWarn = row.warnings.some((w) => w.severity === 'warning');

          return (
            <div
              key={row.year}
              className={`rounded-2xl border bg-slate-900/80 transition ${
                hasErr
                  ? 'border-rose-500/45'
                  : hasWarn
                    ? 'border-amber-500/40'
                    : 'border-slate-800'
              }`}
            >
              <button
                type="button"
                onClick={() => setExpandedYear(isOpen ? null : row.year)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-100 tabular-nums">
                      {row.selfAge}歳
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      ({row.year})
                    </span>
                    {hasErr && <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />}
                    {!hasErr && hasWarn && <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />}
                  </div>
                  <div className="mt-0.5 text-[10px] text-slate-400 tabular-nums">
                    {row.isBaseYearSkipped
                      ? '初年度（現在残高のみ）'
                      : `収支 ${formatManYen(row.netCashFlow, true)}`}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right tabular-nums">
                    <div className="text-sm font-bold text-sky-300">
                      {formatManYen(row.totalAssets)}
                    </div>
                    <div className="text-[10px] text-emerald-400">
                      現金 {formatManYen(row.endCash)}
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="space-y-2 border-t border-slate-800 px-3.5 py-3 text-xs">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 tabular-nums">
                    <span className="text-slate-400">家族年齢</span>
                    <span className="text-right text-slate-200">
                      配{row.ages.spouse ?? '-'} / 子{row.ages.child1 ?? '-'}
                    </span>
                    <span className="text-slate-400">総収入</span>
                    <span className="text-right text-emerald-300">{formatYen(row.income.total)}</span>
                    <span className="text-slate-400">総支出</span>
                    <span className="text-right text-rose-300">{formatYen(row.expense.total)}</span>
                    <span className="text-slate-400">積立合計</span>
                    <span className="text-right text-slate-200">{formatYen(row.totalContribution)}</span>
                    <span className="text-slate-400">取り崩し合計</span>
                    <span className="text-right text-indigo-300">{formatYen(row.totalWithdrawal)}</span>
                    {row.oldNisaTransfer > 0 && (
                      <>
                        <span className="text-slate-400">旧NISA振替</span>
                        <span className="text-right text-amber-300">{formatYen(row.oldNisaTransfer)}</span>
                      </>
                    )}
                    <span className="text-slate-400">運用資産(子除く)</span>
                    <span className="text-right text-indigo-200">
                      {formatYen(row.investmentAssetsExclChild)}
                    </span>
                    <span className="text-slate-400">子資産(分離)</span>
                    <span className="text-right text-amber-200">
                      {formatYen(row.separatedChildAssets)}
                    </span>
                  </div>

                  {row.activeEvents.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {row.activeEvents.map((ev) => (
                        <span
                          key={`${ev.id}-${ev.kind}`}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            ev.kind === 'income'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {ev.name} {ev.kind === 'income' ? '+' : '-'}
                          {formatManYen(ev.amount)}
                        </span>
                      ))}
                    </div>
                  )}

                  {row.warnings.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {row.warnings.map((w, idx) => (
                        <div
                          key={`${w.code}-${idx}`}
                          className={`rounded-lg px-2.5 py-1.5 text-[11px] ${
                            w.severity === 'error'
                              ? 'bg-rose-500/15 text-rose-200'
                              : 'bg-amber-500/15 text-amber-200'
                          }`}
                        >
                          {w.message}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* PC・タブレット用フルマトリクス表 */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/75">
        <table className="w-full text-xs text-left border-collapse">
          <thead className="sticky top-0 bg-slate-900 text-slate-400">
            <tr className="border-b border-slate-800">
              <th className="px-3 py-2.5 font-medium">年</th>
              <th className="px-2 py-2.5 font-medium">年齢</th>
              <th className="px-2.5 py-2.5 text-right font-medium">収入</th>
              <th className="px-2.5 py-2.5 text-right font-medium">支出</th>
              <th className="px-2.5 py-2.5 text-right font-medium">積立</th>
              <th className="px-2.5 py-2.5 text-right font-medium">取崩</th>
              <th className="px-2.5 py-2.5 text-right font-medium">収支</th>
              <th className="px-2.5 py-2.5 text-right font-medium">期末現金</th>
              <th className="px-2.5 py-2.5 text-right font-medium">運用資産</th>
              <th className="px-2.5 py-2.5 text-right font-medium">子資産(分離)</th>
              <th className="px-3 py-2.5 text-right font-medium">総資産</th>
              <th className="px-3 py-2.5 font-medium">イベント/警告</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 tabular-nums">
            {visibleRows.map((row) => (
              <tr key={row.year} className="hover:bg-slate-800/40">
                <td className="px-3 py-2 text-slate-300">{row.year}</td>
                <td className="px-2 py-2 font-semibold text-slate-100">{row.selfAge}</td>
                <td className="px-2.5 py-2 text-right text-emerald-300">
                  {row.isBaseYearSkipped ? '-' : formatManYen(row.income.total)}
                </td>
                <td className="px-2.5 py-2 text-right text-rose-300">
                  {row.isBaseYearSkipped ? '-' : formatManYen(row.expense.total)}
                </td>
                <td className="px-2.5 py-2 text-right text-slate-300">
                  {row.totalContribution > 0 ? formatManYen(row.totalContribution) : '-'}
                </td>
                <td className="px-2.5 py-2 text-right text-indigo-300">
                  {row.totalWithdrawal > 0 ? formatManYen(row.totalWithdrawal) : '-'}
                </td>
                <td
                  className={`px-2.5 py-2 text-right ${
                    row.netCashFlow < 0 ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {row.isBaseYearSkipped ? '-' : formatManYen(row.netCashFlow, true)}
                </td>
                <td
                  className={`px-2.5 py-2 text-right font-medium ${
                    row.endCash < 0 ? 'text-rose-400' : 'text-emerald-200'
                  }`}
                >
                  {formatManYen(row.endCash)}
                </td>
                <td className="px-2.5 py-2 text-right text-indigo-200">
                  {formatManYen(row.investmentAssetsExclChild + row.includedChildAssets)}
                </td>
                <td className="px-2.5 py-2 text-right text-amber-200">
                  {row.separatedChildAssets > 0 ? formatManYen(row.separatedChildAssets) : '-'}
                </td>
                <td className="px-3 py-2 text-right font-bold text-sky-300">
                  {formatManYen(row.totalAssets)}
                </td>
                <td className="px-3 py-2 text-[11px] max-w-[260px]">
                  <div className="flex flex-wrap gap-1">
                    {row.activeEvents.map((ev) => (
                      <span
                        key={`${ev.id}-${ev.kind}`}
                        className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-200"
                      >
                        {ev.name}
                      </span>
                    ))}
                    {row.warnings.map((w, idx) => (
                      <span
                        key={`${w.code}-${idx}`}
                        title={w.message}
                        className={`rounded px-1.5 py-0.5 font-medium ${
                          w.severity === 'error'
                            ? 'bg-rose-500/20 text-rose-200'
                            : 'bg-amber-500/20 text-amber-200'
                        }`}
                      >
                        {w.code}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
