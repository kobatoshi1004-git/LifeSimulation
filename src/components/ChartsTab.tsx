import { useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import type { SimulationResult } from '../types/scenario';
import { EChartBox } from './EChartBox';

interface ChartsTabProps {
  result: SimulationResult;
  baseResult: SimulationResult;
  isOverridden: boolean;
}

export function ChartsTab({ result, baseResult, isOverridden }: ChartsTabProps) {
  const [includeChild, setIncludeChild] = useState(false);

  const assetOption = useMemo<EChartsCoreOption>(() => {
    const ages = result.rows.map((r) => `${r.selfAge}`);
    const totalSeries = result.rows.map((r) =>
      Math.round((includeChild ? r.totalAssetsWithChild : r.totalAssets) / 10_000),
    );
    const cashSeries = result.rows.map((r) => Math.round(r.endCash / 10_000));
    const investSeries = result.rows.map((r) =>
      Math.round(
        (includeChild
          ? r.investmentAssetsExclChild + r.totalChildAssets
          : r.investmentAssetsExclChild + r.includedChildAssets) / 10_000,
      ),
    );
    const childSeries = result.rows.map((r) => Math.round(r.separatedChildAssets / 10_000));
    const baseTotalSeries = baseResult.rows.map((r) =>
      Math.round((includeChild ? r.totalAssetsWithChild : r.totalAssets) / 10_000),
    );

    // 主要イベントマーカー（100万円以上の支出または一時収入）
    const markers = result.rows.flatMap((r, idx) => {
      const major = r.activeEvents.filter((e) => e.amount >= 1_000_000);
      if (major.length === 0) return [];
      const top = major.reduce((a, b) => (a.amount >= b.amount ? a : b));
      return [
        {
          name: top.name,
          coord: [idx, totalSeries[idx]],
          value: top.name.length > 6 ? top.name.slice(0, 6) : top.name,
          itemStyle: { color: top.kind === 'income' ? '#34d399' : '#f59e0b' },
        },
      ];
    });

    return {
      animation: false,
      grid: { top: 44, right: 14, bottom: 34, left: 50 },
      legend: {
        top: 0,
        textStyle: { color: '#cbd5e1', fontSize: 10 },
        itemWidth: 12,
        itemHeight: 8,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        textStyle: { color: '#f1f5f9', fontSize: 11 },
        valueFormatter: (v: unknown) => `${Number(v).toLocaleString()}万円`,
      },
      xAxis: {
        type: 'category',
        data: ages,
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10, interval: 4 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1e293b' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
      },
      series: [
        ...(isOverridden
          ? [
              {
                name: '基準総資産',
                type: 'line',
                data: baseTotalSeries,
                showSymbol: false,
                lineStyle: { color: '#64748b', width: 1.5, type: 'dashed' },
              },
            ]
          : []),
        {
          name: includeChild ? '総資産(子合算)' : '総資産',
          type: 'line',
          data: totalSeries,
          showSymbol: false,
          smooth: true,
          lineStyle: { color: '#38bdf8', width: 2.5 },
          markPoint: {
            symbol: 'circle',
            symbolSize: 8,
            label: { show: false },
            data: markers,
          },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: '#475569', type: 'dashed', width: 1 },
            data: [{ yAxis: 0 }],
          },
        },
        {
          name: '運用資産',
          type: 'line',
          data: investSeries,
          showSymbol: false,
          smooth: true,
          lineStyle: { color: '#818cf8', width: 2 },
        },
        {
          name: '現金',
          type: 'line',
          data: cashSeries,
          showSymbol: false,
          smooth: true,
          lineStyle: { color: '#34d399', width: 2 },
        },
        ...(!includeChild
          ? [
              {
                name: '子資産(分離)',
                type: 'line',
                data: childSeries,
                showSymbol: false,
                smooth: true,
                lineStyle: { color: '#fbbf24', width: 1.6, type: 'dotted' },
              },
            ]
          : []),
      ],
    };
  }, [result, baseResult, includeChild, isOverridden]);

  const cashFlowOption = useMemo<EChartsCoreOption>(() => {
    const cfRows = result.rows.filter((r) => !r.isBaseYearSkipped);
    const ages = cfRows.map((r) => `${r.selfAge}`);

    return {
      animation: false,
      grid: { top: 46, right: 14, bottom: 34, left: 50 },
      legend: {
        top: 0,
        textStyle: { color: '#cbd5e1', fontSize: 10 },
        itemWidth: 10,
        itemHeight: 8,
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: '#0f172a',
        borderColor: '#334155',
        textStyle: { color: '#f1f5f9', fontSize: 11 },
        valueFormatter: (v: unknown) => `${Number(v).toLocaleString()}万円`,
      },
      xAxis: {
        type: 'category',
        data: ages,
        axisLine: { lineStyle: { color: '#334155' } },
        axisLabel: { color: '#94a3b8', fontSize: 10, interval: 4 },
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: '#1e293b' } },
        axisLabel: { color: '#94a3b8', fontSize: 10 },
      },
      series: [
        {
          name: '基本生活費',
          type: 'bar',
          stack: 'exp',
          itemStyle: { color: '#3b82f6' },
          data: cfRows.map((r) => Math.round(r.expense.baseLiving / 10_000)),
        },
        {
          name: '住居費',
          type: 'bar',
          stack: 'exp',
          itemStyle: { color: '#14b8a6' },
          data: cfRows.map((r) => Math.round(r.expense.housing / 10_000)),
        },
        {
          name: '教育費',
          type: 'bar',
          stack: 'exp',
          itemStyle: { color: '#f59e0b' },
          data: cfRows.map((r) => Math.round(r.expense.education / 10_000)),
        },
        {
          name: 'イベント',
          type: 'bar',
          stack: 'exp',
          itemStyle: { color: '#f43f5e' },
          data: cfRows.map((r) => Math.round(r.expense.events / 10_000)),
        },
        {
          name: '収入計',
          type: 'line',
          data: cfRows.map((r) => Math.round(r.income.total / 10_000)),
          showSymbol: false,
          lineStyle: { color: '#34d399', width: 2.2 },
          itemStyle: { color: '#34d399' },
        },
      ],
    };
  }, [result]);

  return (
    <div className="space-y-4 px-3 pt-3 pb-4 md:px-6 md:max-w-5xl md:mx-auto">
      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">資産推移グラフ（万円）</h2>
            <p className="text-[10px] text-slate-400">
              丸マーカー: 大型イベント（黄: 支出 / 緑: 一時収入）
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIncludeChild((v) => !v)}
            className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-medium transition ${
              includeChild
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-800 text-slate-300'
            }`}
          >
            {includeChild ? '子資産: 合算' : '子資産: 分離'}
          </button>
        </div>
        <EChartBox option={assetOption} height={310} />
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
        <div className="mb-2">
          <h2 className="text-sm font-semibold text-slate-100">
            年次キャッシュフロー（万円）
          </h2>
          <p className="text-[10px] text-slate-400">支出積み上げ棒 ＋ 収入折れ線</p>
        </div>
        <EChartBox option={cashFlowOption} height={290} />
      </section>
    </div>
  );
}
