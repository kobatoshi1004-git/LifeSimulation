export type PersonId = string;
export type AccountId = string;

export interface FamilyMember {
  id: PersonId;
  birthDate: string; // YYYY-MM-DD (Phase 1 uses birth year only: year - birthYear)
  label?: string;
}

export interface CalcConfig {
  incomeMode: 'net';
  includeBaseYearFlow: boolean;
  inflationRate: number; // Phase 1: 0
}

export interface SalaryItem {
  person: PersonId;
  fromAge: number;
  toAge: number;
  annual: number;
}

export interface PensionItem {
  person: PersonId;
  fromAge: number;
  annual: number;
}

export interface OneTimeIncomeItem {
  id: string;
  category: string;
  name: string;
  person: PersonId;
  age: number;
  amount: number;
}

export interface IncomeConfig {
  salary: SalaryItem[];
  pensions: PensionItem[];
  oneTime: OneTimeIncomeItem[];
}

export interface AgeRangeExpenseItem {
  person: PersonId;
  fromAge: number;
  toAge: number;
  annual: number;
}

export interface EventExpenseItem {
  id: string;
  category: string;
  name: string;
  person: PersonId;
  ages: number[];
  amount: number;
}

export interface ExpensesConfig {
  baseLivingAnnual: number;
  housing: AgeRangeExpenseItem[];
  education: AgeRangeExpenseItem[];
  events: EventExpenseItem[];
}

export interface YieldPhase {
  person: PersonId;
  fromAge: number;
  toAge: number;
  rate: number;
}

export interface LiquidateRule {
  person: PersonId;
  age: number;
  factor: number;
}

export type AccountType = 'cash' | 'nisa' | 'child_nisa' | 'old_nisa';

export interface AccountConfig {
  id: AccountId;
  type: AccountType;
  owner: PersonId;
  balance: number;
  usedCost?: number | null;
  annualLimit?: number;
  lifetimeLimit?: number;
  yieldPhases?: YieldPhase[];
  includeInTotalThroughAge?: number;
  liquidate?: LiquidateRule;
}

export interface ContributionItem {
  account: AccountId;
  payer: 'self' | 'spouse' | PersonId;
  person: PersonId;
  fromAge: number;
  toAge: number;
  annual: number;
}

export type WithdrawalMode = 'single_unit' | 'until_threshold';
export type WithdrawalCheckBasis = 'exclude_income' | 'include_income';

export interface WithdrawalConfig {
  fromAge: number;
  cashThreshold: number;
  unit: number;
  mode: WithdrawalMode;
  checkBasis: WithdrawalCheckBasis;
  first: {
    account: AccountId;
    amount: number;
  };
  rest: AccountId;
}

export interface Scenario {
  schemaVersion: string;
  id: string;
  name: string;
  updatedAt: string;
  baseYear: number;
  endAge: number;
  family: FamilyMember[];
  calc: CalcConfig;
  income: IncomeConfig;
  expenses: ExpensesConfig;
  accounts: AccountConfig[];
  contributions: ContributionItem[];
  withdrawal: WithdrawalConfig;
}

export interface WhatIfOverrides {
  /** Overrides pre-retirement yield (<=60) for nisa accounts, and all phases for child_nisa/old_nisa */
  preRetirementYield: number | null;
  /** Overrides amount for events with category === "housing_purchase" */
  housingPurchaseAmount: number | null;
}

export type WarningCode =
  | 'CASH_NEGATIVE'
  | 'NISA_ANNUAL_LIMIT'
  | 'NISA_LIFETIME_LIMIT'
  | 'GIFT_TAX_ALERT'
  | 'WITHDRAWAL_REST_SHORTAGE'
  | 'WITHDRAWAL_THRESHOLD_UNMET'
  | 'CONFIG_EXCESS_WITHDRAWAL_RISK';

export type WarningSeverity = 'error' | 'warning' | 'info';

export interface CalculationWarning {
  code: WarningCode;
  severity: WarningSeverity;
  year: number;
  age: number;
  message: string;
  accountId?: AccountId;
  personId?: PersonId;
  amount?: number;
}

export interface ActiveEventDetail {
  id: string;
  category: string;
  name: string;
  amount: number;
  kind: 'expense' | 'income';
}

export interface YearResult {
  index: number;
  year: number;
  ages: Record<PersonId, number>;
  selfAge: number;
  isBaseYearSkipped: boolean;

  income: {
    salarySelf: number;
    salarySpouse: number;
    salaryTotal: number;
    pensions: number;
    oneTime: number;
    total: number;
  };

  expense: {
    baseLiving: number;
    housing: number;
    education: number;
    events: number;
    total: number;
  };

  contributionsByAccount: Record<AccountId, number>;
  totalContribution: number;

  withdrawalsByAccount: Record<AccountId, number>;
  totalWithdrawal: number;

  oldNisaTransfer: number;
  netCashFlow: number; // income - expense - contributions + withdrawals + oldNisaTransfer

  endCash: number;
  endAccounts: Record<AccountId, number>;

  /** Investment assets excluding child_nisa (matches Excel R+T+X) */
  investmentAssetsExclChild: number;
  /** child_nisa balance while still included in household total */
  includedChildAssets: number;
  /** child_nisa balance after separation age */
  separatedChildAssets: number;
  /** All child_nisa balance combined */
  totalChildAssets: number;

  /** Household total assets (cash + invest excl child + includedChild) */
  totalAssets: number;
  /** Household total assets + separatedChild */
  totalAssetsWithChild: number;

  activeEvents: ActiveEventDetail[];
  warnings: CalculationWarning[];
}

export interface MilestoneSnapshot {
  age: number;
  year: number | null;
  totalAssets: number | null;
  totalAssetsWithChild: number | null;
  cash: number | null;
}

export interface SimulationResult {
  scenarioId: string;
  scenarioName: string;
  rows: YearResult[];
  cashDepletionAge: number | null;
  totalDepletionAge: number | null;
  milestones: MilestoneSnapshot[];
  allWarnings: CalculationWarning[];
  warningCounts: {
    error: number;
    warning: number;
    info: number;
  };
  minCash: number;
  minTotalAssets: number;
}

// ============================================================
// GAS API Types
// ============================================================

export interface ScenarioSummary {
  id: string;
  name: string;
  updatedAt: string;
}

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_ID'
  | 'NOT_FOUND'
  | 'INVALID_REQUEST'
  | 'CONFLICT'
  | 'INTERNAL_ERROR'
  | 'NETWORK_ERROR'
  | 'NOT_CONFIGURED';

export type ApiResponse<T> =
  | ({ ok: true } & T)
  | {
      ok: false;
      error: ApiErrorCode;
      message?: string;
      currentUpdatedAt?: string;
    };

export interface AppSettings {
  apiUrl: string;
  apiToken: string;
}

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'conflict' | 'error';
