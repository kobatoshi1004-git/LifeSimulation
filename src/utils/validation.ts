import type { Scenario } from '../types/scenario';
import { isValidScenarioId } from '../services/api';

export type ValidationResult =
  | {
      ok: true;
      scenario: Scenario;
    }
  | {
      ok: false;
      errors: string[];
    };

export function validateScenarioJson(input: unknown): ValidationResult {
  const errors: string[] = [];

  if (!input || typeof input !== 'object') {
    return { ok: false, errors: ['JSONルートがオブジェクトではありません。'] };
  }

  const obj = input as Record<string, unknown>;

  if (typeof obj.id !== 'string' || !isValidScenarioId(obj.id)) {
    errors.push('id は半角英数字・ハイフン・アンダースコア（1〜64文字）で指定してください。');
  }
  if (typeof obj.name !== 'string' || obj.name.trim() === '') {
    errors.push('name は必須文字列です。');
  }
  if (typeof obj.baseYear !== 'number' || !Number.isInteger(obj.baseYear)) {
    errors.push('baseYear は整数で指定してください。');
  }
  if (typeof obj.endAge !== 'number' || !Number.isInteger(obj.endAge)) {
    errors.push('endAge は整数で指定してください。');
  }
  if (!Array.isArray(obj.family) || !obj.family.some((m) => m && typeof m === 'object' && (m as Record<string, unknown>).id === 'self')) {
    errors.push('family には id: "self" のメンバーが必須です。');
  }
  if (!obj.calc || typeof obj.calc !== 'object') {
    errors.push('calc オブジェクトが必須です。');
  }
  if (!obj.income || typeof obj.income !== 'object') {
    errors.push('income オブジェクトが必須です。');
  }
  if (!obj.expenses || typeof obj.expenses !== 'object') {
    errors.push('expenses オブジェクトが必須です。');
  }
  if (!Array.isArray(obj.accounts) || obj.accounts.length === 0) {
    errors.push('accounts 配列が必須です。');
  }
  if (!Array.isArray(obj.contributions)) {
    errors.push('contributions 配列が必須です。');
  }
  if (!obj.withdrawal || typeof obj.withdrawal !== 'object') {
    errors.push('withdrawal オブジェクトが必須です。');
  } else {
    const w = obj.withdrawal as Record<string, unknown>;
    if (w.mode !== 'single_unit' && w.mode !== 'until_threshold') {
      errors.push('withdrawal.mode は "single_unit" または "until_threshold" で指定してください。');
    }
    if (w.checkBasis !== 'exclude_income' && w.checkBasis !== 'include_income') {
      errors.push('withdrawal.checkBasis は "exclude_income" または "include_income" で指定してください。');
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return { ok: true, scenario: input as Scenario };
}
