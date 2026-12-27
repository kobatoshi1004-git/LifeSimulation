import type { Scenario } from '../types/scenario';

/**
 * 仕様書 v1.2.1 に記載のダミー値サンプルシナリオ。
 * 実データはGoogle Driveまたは.gitignore対象のtests/local/のみに配置すること。
 */
export const SAMPLE_SCENARIO: Scenario = {
  schemaVersion: '1.2.1',
  id: 'sample_4pct',
  name: 'サンプルシナリオ（運用4%）',
  updatedAt: '2026-12-26T12:00:00.000Z',
  baseYear: 2026,
  endAge: 100,
  family: [
    { id: 'self', birthDate: '1983-04-01', label: '本人' },
    { id: 'spouse', birthDate: '1989-04-01', label: '配偶者' },
    { id: 'child1', birthDate: '2021-04-01', label: '第1子' },
  ],
  calc: {
    incomeMode: 'net',
    includeBaseYearFlow: false,
    inflationRate: 0,
  },
  income: {
    salary: [
      { person: 'self', fromAge: 43, toAge: 55, annual: 8_000_000 },
      { person: 'self', fromAge: 56, toAge: 60, annual: 6_400_000 },
      { person: 'self', fromAge: 61, toAge: 65, annual: 4_500_000 },
      { person: 'spouse', fromAge: 45, toAge: 60, annual: 1_200_000 },
    ],
    pensions: [
      { person: 'self', fromAge: 66, annual: 1_800_000 },
      { person: 'spouse', fromAge: 66, annual: 900_000 },
    ],
    oneTime: [
      {
        id: 'retirement_bonus',
        category: 'retirement_bonus',
        name: '退職金',
        person: 'self',
        age: 65,
        amount: 10_000_000,
      },
    ],
  },
  expenses: {
    baseLivingAnnual: 3_600_000,
    housing: [
      { person: 'self', fromAge: 43, toAge: 45, annual: 360_000 },
      { person: 'self', fromAge: 46, toAge: 64, annual: 1_440_000 },
      { person: 'self', fromAge: 65, toAge: 100, annual: 200_000 },
    ],
    education: [
      { person: 'child1', fromAge: 5, toAge: 6, annual: 120_000 },
      { person: 'child1', fromAge: 7, toAge: 12, annual: 350_000 },
      { person: 'child1', fromAge: 13, toAge: 15, annual: 500_000 },
      { person: 'child1', fromAge: 16, toAge: 18, annual: 600_000 },
      { person: 'child1', fromAge: 19, toAge: 19, annual: 1_800_000 },
      { person: 'child1', fromAge: 20, toAge: 22, annual: 1_500_000 },
    ],
    events: [
      {
        id: 'car_self_main',
        category: 'car',
        name: '本人の車',
        person: 'self',
        ages: [48, 58],
        amount: 4_000_000,
      },
      {
        id: 'car_self_kei',
        category: 'car',
        name: '本人の車(軽)',
        person: 'self',
        ages: [68, 78],
        amount: 1_500_000,
      },
      {
        id: 'car_spouse',
        category: 'car',
        name: '配偶者の車',
        person: 'spouse',
        ages: [47, 57, 67],
        amount: 1_500_000,
      },
      {
        id: 'housing_purchase',
        category: 'housing_purchase',
        name: '住宅購入',
        person: 'self',
        ages: [65],
        amount: 35_000_000,
      },
      {
        id: 'child1_marriage',
        category: 'child_marriage',
        name: '子の結婚援助',
        person: 'self',
        ages: [68],
        amount: 1_000_000,
      },
    ],
  },
  accounts: [
    { id: 'cash', type: 'cash', owner: 'self', balance: 5_000_000 },
    {
      id: 'nisa_self',
      type: 'nisa',
      owner: 'self',
      balance: 5_000_000,
      usedCost: 4_000_000,
      annualLimit: 3_600_000,
      lifetimeLimit: 18_000_000,
      yieldPhases: [
        { person: 'self', fromAge: 43, toAge: 60, rate: 0.04 },
        { person: 'self', fromAge: 61, toAge: 100, rate: 0.02 },
      ],
    },
    {
      id: 'nisa_spouse',
      type: 'nisa',
      owner: 'spouse',
      balance: 0,
      usedCost: 0,
      annualLimit: 3_600_000,
      lifetimeLimit: 18_000_000,
      yieldPhases: [
        { person: 'self', fromAge: 43, toAge: 60, rate: 0.04 },
        { person: 'self', fromAge: 61, toAge: 100, rate: 0.02 },
      ],
    },
    {
      id: 'nisa_child1',
      type: 'child_nisa',
      owner: 'child1',
      balance: 0,
      usedCost: 0,
      annualLimit: 600_000,
      lifetimeLimit: 6_000_000,
      yieldPhases: [{ person: 'self', fromAge: 43, toAge: 100, rate: 0.04 }],
      includeInTotalThroughAge: 18,
    },
    {
      id: 'old_nisa',
      type: 'old_nisa',
      owner: 'self',
      balance: 1_500_000,
      yieldPhases: [{ person: 'self', fromAge: 43, toAge: 100, rate: 0.04 }],
      liquidate: { person: 'self', age: 64, factor: 0.9 },
    },
  ],
  contributions: [
    { account: 'nisa_self', payer: 'self', person: 'self', fromAge: 44, toAge: 46, annual: 3_600_000 },
    { account: 'nisa_spouse', payer: 'self', person: 'self', fromAge: 47, toAge: 50, annual: 1_100_000 },
    { account: 'nisa_spouse', payer: 'self', person: 'self', fromAge: 51, toAge: 55, annual: 1_100_000 },
    { account: 'nisa_spouse', payer: 'spouse', person: 'self', fromAge: 51, toAge: 55, annual: 600_000 },
    { account: 'nisa_spouse', payer: 'spouse', person: 'self', fromAge: 56, toAge: 63, annual: 600_000 },
    { account: 'nisa_child1', payer: 'self', person: 'self', fromAge: 47, toAge: 56, annual: 600_000 },
  ],
  withdrawal: {
    fromAge: 65,
    cashThreshold: 4_000_000,
    unit: 4_000_000,
    mode: 'until_threshold',
    checkBasis: 'include_income',
    first: { account: 'nisa_spouse', amount: 2_000_000 },
    rest: 'nisa_self',
  },
};
