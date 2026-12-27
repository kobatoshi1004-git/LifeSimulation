import type { ApiResponse, AppSettings, Scenario, ScenarioSummary } from '../types/scenario';

const REQUEST_TIMEOUT_MS = 20_000;
const ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export function isValidScenarioId(id: string): boolean {
  return ID_REGEX.test(id);
}

export function isValidGasUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' && parsed.hostname === 'script.google.com';
  } catch {
    return false;
  }
}

async function postGas<T>(
  settings: AppSettings,
  payload: Record<string, unknown>,
): Promise<ApiResponse<T>> {
  const apiUrl = settings.apiUrl.trim();
  const token = settings.apiToken.trim();

  if (!apiUrl || !token) {
    return {
      ok: false,
      error: 'NOT_CONFIGURED',
      message: 'GAS WebアプリURL と APIトークンを設定してください。',
    };
  }

  if (!isValidGasUrl(apiUrl)) {
    return {
      ok: false,
      error: 'INVALID_REQUEST',
      message: 'GAS WebアプリURLは https://script.google.com/ で始まる必要があります。',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    // CORSプリフライト回避のため Content-Type: text/plain; charset=utf-8 で送信
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
      },
      body: JSON.stringify({
        token,
        ...payload,
      }),
      referrerPolicy: 'no-referrer',
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        error: 'NETWORK_ERROR',
        message: `HTTPエラーが発生しました (${res.status})`,
      };
    }

    const json = (await res.json()) as ApiResponse<T>;
    return json;
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === 'AbortError'
        ? '通信がタイムアウトしました。電波状況を確認して再試行してください。'
        : err instanceof Error
          ? `通信エラー: ${err.message}`
          : '通信エラーが発生しました。';
    return {
      ok: false,
      error: 'NETWORK_ERROR',
      message,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function listScenarios(
  settings: AppSettings,
): Promise<ApiResponse<{ scenarios: ScenarioSummary[] }>> {
  return postGas<{ scenarios: ScenarioSummary[] }>(settings, {
    action: 'listScenarios',
  });
}

export async function getScenario(
  settings: AppSettings,
  id: string,
): Promise<ApiResponse<{ data: Scenario }>> {
  if (!isValidScenarioId(id)) {
    return {
      ok: false,
      error: 'INVALID_ID',
      message: 'IDは半角英数字・ハイフン・アンダースコア（1〜64文字）で指定してください。',
    };
  }
  return postGas<{ data: Scenario }>(settings, {
    action: 'getScenario',
    id,
  });
}

export async function saveScenario(
  settings: AppSettings,
  data: Scenario,
  expectedUpdatedAt: string | null,
): Promise<ApiResponse<{ id: string; updatedAt: string }>> {
  if (!isValidScenarioId(data.id)) {
    return {
      ok: false,
      error: 'INVALID_ID',
      message: 'IDは半角英数字・ハイフン・アンダースコア（1〜64文字）で指定してください。',
    };
  }
  return postGas<{ id: string; updatedAt: string }>(settings, {
    action: 'saveScenario',
    data,
    expectedUpdatedAt,
  });
}

export async function deleteScenario(
  settings: AppSettings,
  id: string,
): Promise<ApiResponse<Record<string, never>>> {
  if (!isValidScenarioId(id)) {
    return {
      ok: false,
      error: 'INVALID_ID',
      message: '無効なIDです。',
    };
  }
  return postGas<Record<string, never>>(settings, {
    action: 'deleteScenario',
    id,
  });
}

export async function createSnapshot(
  settings: AppSettings,
  label: string,
  data: Scenario,
): Promise<ApiResponse<{ filename: string }>> {
  return postGas<{ filename: string }>(settings, {
    action: 'createSnapshot',
    label: label.trim() || 'snapshot',
    data,
  });
}
