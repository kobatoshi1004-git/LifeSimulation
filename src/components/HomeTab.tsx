import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import type { EChartsCoreOption } from 'echarts/core';
import type { Scenario, SimulationResult, WhatIfOverrides } from '../types/scenario';
import { formatCompactMan, formatDepletionAge, formatManYen } from '../utils/format';
import {
  getDefaultHousingPurchaseAmount,
  getDefaultPreRetirementYield,
} from '../engine/calculator';
import { EChartBox } from './EChartBox';

interface HomeTabProps {
  scenario: Scenario;
  baseResult: SimulationResult;
  result: SimulationResult;
  overrides: WhatIfOverrides;
  onChangeOverrides: (next: WhatIfOverrides) => void;
  onResetOverrides: () => void;
  onNavigateTab: (tab: 'charts' | 'table') => void;
}

export function HomeTab({
  scenario,
  baseResult,
  result,
  overrides,
  onChangeOverrides,
  onResetOverrides,
  onNavigateTab,
}: HomeTabProps) {
  const defaultYield = useMemo(() => getDefaultPreRetirementYield(scenario), [scenario]);
  const defaultHousing = useMemo(() => getDefaultHousingPurchaseAmount(scenario), [scenario]);
  const hasHousingEvent = useMemo(
    () => scenario.expenses.events.some((e) => e.category === 'housing_purchase'),
    [scenario],
  );

  const currentYield = overrides.preRetirementYield ?? defaultYield;
  const currentHousing = overrides.housingPurchaseAmount ?? defaultHousing;
  const isOverridden =
    overrides.preRetirementYield !== null || overrides.housingPurchaseAmount !== null;

  const miniChartOption = useMemo<EChartsCoreOption>(() => {
    const ages = result.rows.map((r) => `${r.selfAge}`);
    const totalSeries = result.rows.map((r) => Math.round(r.totalAssets / 10_000));
    const cashSeries = result.rows.map((r) => Math.round(r.endCash / 10_000));
    const baseSeries = baseResult.rows.map((r) => Math.round(r.totalAssets / 10_000));

    return {
      animation: false,
      grid: { top: 24, right: 12, bottom: 28, left: 46 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        textStyle: { color: '#f1f5f9', fontSize: 12 },
        valueFormatter: (v: unknown) => `${Number(v).toLocaleString()}万円`,
      },
      xAxis: {
        type: 'category',
        data: ages,
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10, interval: 9 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1e293b' } },
        axisLabel: {
          color: '#94a3b8',
          fontSize: 10,
          formatter: (val: number) => `${val.toLocaleString()}`,
        },
      },
      series: [
        ...(isOverridden
          ? [
              {
                name: '基準総資産',
                type: 'line',
                data: baseSeries,
                showSymbol: false,
                lineStyle: { color: '#64748b', width: 1.5, type: 'dashed' },
              },
            ]
          : []),
        {
          name: '総資産',
          type: 'line',
          data: totalSeries,
          showSymbol: false,
          smooth: true,
          lineStyle: { color: '#38bdf8', width: 2.5 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(56,189,248,0.28)' },
                { offset: 1, color: 'rgba(56,189,248,0.01)' },
              ],
            },
          },
        },
        {
          name: '現金',
          type: 'line',
          data: cashSeries,
          showSymbol: false,
          smooth: true,
          lineStyle: { color: '#34d399', width: 2 },
        },
      ],
    };
  }, [result, baseResult, isOverridden]);

  const cashLifeText = formatDepletionAge(result.cashDepletionAge, scenario.endAge);
  const totalLifeText = formatDepletionAge(result.totalDepletionAge, scenario.endAge);
  const hasAnyWarning = result.warningCounts.error > 0 || result.warningCounts.warning > 0;

  return (
    <div className="space-y-4 px-3 pt-3 pb-4 md:px-6 md:max-w-5xl md:mx-auto">
      {/* 資産寿命 KPI */}
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-2">
        <div
          className={`rounded-2xl border p-3.5 ${
            result.totalDepletionAge === null
              ? 'border-emerald-500/30 bg-emerald-950/25'
              : 'border-rose-500/40 bg-rose-950/35'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-300">総資産枯渇年齢</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-bold tabular-nums tracking-tight ${
                result.totalDepletionAge === null ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {totalLifeText}
            </span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">子資産（独立後）を除く</div>
        </div>

        <div
          className={`rounded-2xl border p-3.5 ${
            result.cashDepletionAge === null
              ? 'border-sky-500/30 bg-sky-950/25'
              : 'border-amber-500/40 bg-amber-950/35'
          }`}
        >
          <div className="text-[11px] font-medium text-slate-300">現金枯渇年齢</div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`text-2xl font-bold tabular-nums tracking-tight ${
                result.cashDepletionAge === null ? 'text-sky-300' : 'text-amber-300'
              }`}
            >
              {cashLifeText}
            </span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            最低現金: {formatManYen(result.minCash)}
          </div>
        </div>
      </section>

      {/* マイルストーン KPI */}
      <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {result.milestones.map((m, idx) => {
          const baseMilestone = baseResult.milestones[idx];
          const delta =
            m.totalAssets !== null && baseMilestone?.totalAssets !== null
              ? m.totalAssets - baseMilestone.totalAssets
              : null;

          return (
            <div
              key={m.age}
              className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold text-slate-200">{m.age}歳時点</span>
                <span className="tabular-nums">{m.year ?? '-'}</span>
              </div>
              <div className="mt-1.5 text-lg font-bold text-slate-50 tabular-nums">
                {m.totalAssets !== null ? formatCompactMan(m.totalAssets) : '-'}
              </div>
              <div className="mt-0.5 flex items-center justify-between text-[10px]">
                <span className="text-slate-400 tabular-nums">
                  現金 {m.cash !== null ? formatCompactMan(m.cash) : '-'}
                </span>
                {isOverridden && delta !== null && Math.abs(delta) >= 10_000 && (
                  <span
                    className={`font-medium tabular-nums ${
                      delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatManYen(delta, true)}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* 警告サマリー */}
      {hasAnyWarning && (
        <button
          type="button"
          onClick={() => onNavigateTab('table')}
          className="flex w-full items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-950/30 px-3.5 py-2.5 text-left active:bg-amber-950/50"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {result.warningCounts.error > 0 ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-200">
                アラート検出（重大 {result.warningCounts.error} / 注意 {result.warningCounts.warning}）
              </div>
              <div className="truncate text-[11px] text-amber-100/75">
                {result.allWarnings[0]?.age}歳: {result.allWarnings[0]?.message}
              </div>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-amber-300" />
        </button>
      )}

      {/* What-If スライダー */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">What-If 試算</h2>
          </div>
          {isOverridden && (
            <button
              type="button"
              onClick={onResetOverrides}
              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 active:bg-slate-700"
            >
              <RotateCcw className="h-3 w-3" />
              リセット
            </button>
          )}
        </div>

        <div className="space-y-4">
          {/* 運用利回り */}
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300">
                運用利回り（60歳まで／子・旧NISA全期間）
              </span>
              <span className="font-bold text-sky-300 tabular-nums">
                {(currentYield * 100).toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={8}
              step={0.1}
              value={Number((currentYield * 100).toFixed(1))}
              onChange={(e) =>
                onChangeOverrides({
                  ...overrides,
                  preRetirementYield: Number(e.target.value) / 100,
                })
              }
              className="lp-slider mt-1"
              aria-label="運用利回り"
            />
            <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
              <span>0%</span>
              <span>基準 {(defaultYield * 100).toFixed(1)}%</span>
              <span>8%</span>
            </div>
          </div>

          {/* 住宅購入額 */}
          {hasHousingEvent && (
            <div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300">住宅購入額（一時試算）</span>
                <span className="font-bold text-sky-300 tabular-nums">
                  {formatManYen(currentHousing)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={8000}
                step={100}
                value={Math.round(currentHousing / 10_000)}
                onChange={(e) =>
                  onChangeOverrides({
                    ...overrides,
                    housingPurchaseAmount: Number(e.target.value) * 10_000,
                  })
                }
                className="lp-slider mt-1"
                aria-label="住宅購入額"
              />
              <div className="flex justify-between text-[10px] text-slate-500 tabular-nums">
                <span>0万円</span>
                <span>基準 {formatManYen(defaultHousing)}</span>
                <span>8,000万円</span>
              </div>
            </div>
          )}
        </div>
        <p className="mt-2.5 text-[10px] text-slate-500">
          ※スライダーは一時的な試算用です。保存済みJSONは変更されません（61歳以降の本人・配偶者NISAは2%固定）。
        </p>
      </section>

      {/* クイック資産推移プレビュー */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5">
        <div className="mb-1 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-slate-100">資産推移（万円）</h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('charts')}
            className="flex items-center gap-1 text-[11px] font-medium text-sky-400"
          >
            詳細グラフ
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <EChartBox option={miniChartOption} height={220} />
      </section>
    </div>
  );
}
