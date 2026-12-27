import type { Scenario, SimulationResult } from '../types/scenario';

export function formatManYen(value: number, showSign = false): string {
  const man = Math.round(value / 10_000);
  const absFormatted = Math.abs(man).toLocaleString('ja-JP');
  if (man < 0) return `-${absFormatted}万円`;
  if (showSign && man > 0) return `+${absFormatted}万円`;
  return `${absFormatted}万円`;
}

export function formatYen(value: number, showSign = false): string {
  const rounded = Math.round(value);
  const absFormatted = Math.abs(rounded).toLocaleString('ja-JP');
  if (rounded < 0) return `-${absFormatted}円`;
  if (showSign && rounded > 0) return `+${absFormatted}円`;
  return `${absFormatted}円`;
}

export function formatCompactMan(value: number): string {
  const man = value / 10_000;
  if (Math.abs(man) >= 10_000) {
    return `${(man / 10_000).toFixed(2)}億円`;
  }
  return `${Math.round(man).toLocaleString('ja-JP')}万円`;
}

export function formatDepletionAge(age: number | null, endAge: number): string {
  return age === null ? `${endAge}歳超` : `${age}歳`;
}

export function formatDateTimeJa(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ja-JP', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // CSVインジェクション対策（先頭が数式記号の文字列をエスケープ）
  const neutralized =
    typeof value === 'string' && /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildCashFlowCsv(scenario: Scenario, result: SimulationResult): string {
  const accountIds = scenario.accounts.filter((a) => a.type !== 'cash').map((a) => a.id);
  const headers = [
    '西暦',
    '本人年齢',
    '配偶者年齢',
    '第1子年齢',
    '給与(本人)',
    '給与(配偶者)',
    '年金',
    '一時収入',
    '総収入',
    '基本生活費',
    '住居費',
    '教育費',
    'イベント支出',
    '総支出',
    '積立合計',
    '取り崩し合計',
    '旧NISA振替',
    '年間収支',
    '期末現金',
    ...accountIds,
    '総資産(子分離反映)',
    '子資産(合計)',
    '総資産(子合算)',
    'イベントメモ',
    '警告',
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const r of result.rows) {
    const row = [
      r.year,
      r.ages.self ?? '',
      r.ages.spouse ?? '',
      r.ages.child1 ?? '',
      Math.round(r.income.salarySelf),
      Math.round(r.income.salarySpouse),
      Math.round(r.income.pensions),
      Math.round(r.income.oneTime),
      Math.round(r.income.total),
      Math.round(r.expense.baseLiving),
      Math.round(r.expense.housing),
      Math.round(r.expense.education),
      Math.round(r.expense.events),
      Math.round(r.expense.total),
      Math.round(r.totalContribution),
      Math.round(r.totalWithdrawal),
      Math.round(r.oldNisaTransfer),
      Math.round(r.netCashFlow),
      Math.round(r.endCash),
      ...accountIds.map((id) => Math.round(r.endAccounts[id] ?? 0)),
      Math.round(r.totalAssets),
      Math.round(r.totalChildAssets),
      Math.round(r.totalAssetsWithChild),
      r.activeEvents.map((e) => `${e.name}(${e.kind === 'income' ? '+' : '-'}${Math.round(e.amount)})`).join(' / '),
      r.warnings.map((w) => w.code).join(' / '),
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return '\uFEFF' + lines.join('\r\n');
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
