import type { AppSettings, Scenario, ScenarioSummary } from '../types/scenario';

/**
 * 同一ドメイン（<user>.github.io）の他アプリ（21_Odekake等）との衝突を防ぐため、
 * 全キーに固有プレフィックス "lifeplan_v1_" を付与する。
 */
const PREFIX = 'lifeplan_v1_';

const KEYS = {
  SETTINGS: `${PREFIX}settings`,
  SCENARIO_LIST: `${PREFIX}scenario_list`,
  ACTIVE_SCENARIO: `${PREFIX}active_scenario`,
  SCENARIO_CACHE_PREFIX: `${PREFIX}scenario_cache_`,
} as const;

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return { apiUrl: '', apiToken: '' };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      apiUrl: typeof parsed.apiUrl === 'string' ? parsed.apiUrl : '',
      apiToken: typeof parsed.apiToken === 'string' ? parsed.apiToken : '',
    };
  } catch {
    return { apiUrl: '', apiToken: '' };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(
      KEYS.SETTINGS,
      JSON.stringify({
        apiUrl: settings.apiUrl.trim(),
        apiToken: settings.apiToken.trim(),
      }),
    );
  } catch {
    // ストレージ容量超過等は握りつぶさず呼び出し側へ通知してもよいがMVPでは安全にスキップ
  }
}

export function clearSettings(): void {
  try {
    localStorage.removeItem(KEYS.SETTINGS);
  } catch {
    // noop
  }
}

export function loadCachedScenarioList(): ScenarioSummary[] {
  try {
    const raw = localStorage.getItem(KEYS.SCENARIO_LIST);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ScenarioSummary[]) : [];
  } catch {
    return [];
  }
}

export function saveCachedScenarioList(list: ScenarioSummary[]): void {
  try {
    localStorage.setItem(KEYS.SCENARIO_LIST, JSON.stringify(list));
  } catch {
    // noop
  }
}

export function loadCachedScenario(id: string): Scenario | null {
  try {
    const raw = localStorage.getItem(`${KEYS.SCENARIO_CACHE_PREFIX}${id}`);
    if (!raw) return null;
    return JSON.parse(raw) as Scenario;
  } catch {
    return null;
  }
}

export function saveCachedScenario(scenario: Scenario): void {
  try {
    localStorage.setItem(
      `${KEYS.SCENARIO_CACHE_PREFIX}${scenario.id}`,
      JSON.stringify(scenario),
    );
  } catch {
    // noop
  }
}

export function removeCachedScenario(id: string): void {
  try {
    localStorage.removeItem(`${KEYS.SCENARIO_CACHE_PREFIX}${id}`);
  } catch {
    // noop
  }
}

export function loadActiveScenario(): Scenario | null {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVE_SCENARIO);
    if (!raw) return null;
    return JSON.parse(raw) as Scenario;
  } catch {
    return null;
  }
}

export function saveActiveScenario(scenario: Scenario): void {
  try {
    localStorage.setItem(KEYS.ACTIVE_SCENARIO, JSON.stringify(scenario));
  } catch {
    // noop
  }
}

export function clearAllAppCache(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX) && k !== KEYS.SETTINGS) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // noop
  }
}
