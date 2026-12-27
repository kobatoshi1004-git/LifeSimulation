import { describe, expect, it } from 'vitest';
import { SAMPLE_SCENARIO } from '../../data/sampleScenario';
import { runSimulation } from '../calculator';
import type { Scenario } from '../../types/scenario';

function cloneSample(): Scenario {
  return structuredClone(SAMPLE_SCENARIO);
}

describe('LifePlan calculation engine (v1.2.1)', () => {
  it('skips base year cash flow when includeBaseYearFlow is false', () => {
    const s = cloneSample();
    const res = runSimulation(s);
    const first = res.rows[0];

    expect(first.year).toBe(2026);
    expect(first.selfAge).toBe(43);
    expect(first.isBaseYearSkipped).toBe(true);
    expect(first.income.total).toBe(0);
    expect(first.expense.total).toBe(0);
    expect(first.endCash).toBe(5_000_000);
    expect(first.totalAssets).toBe(11_500_000); // 5M cash + 5M nisa_self + 1.5M old_nisa
    expect(res.rows[res.rows.length - 1].selfAge).toBe(100);
  });

  it('uses year - birthYear for age calculation regardless of birth month/day', () => {
    const s = cloneSample();
    s.family[0].birthDate = '1983-12-31';
    const res = runSimulation(s);
    expect(res.rows[0].selfAge).toBe(43); // 2026 - 1983
    expect(res.rows[1].selfAge).toBe(44); // 2027 - 1983
  });

  it('separates child_nisa from totalAssets starting the year after includeInTotalThroughAge', () => {
    const s = cloneSample();
    const res = runSimulation(s);
    const age18 = res.rows.find((r) => r.ages.child1 === 18)!;
    const age19 = res.rows.find((r) => r.ages.child1 === 19)!;

    expect(age18.includedChildAssets).toBeGreaterThan(0);
    expect(age18.separatedChildAssets).toBe(0);
    expect(age18.totalAssets).toBe(age18.totalAssetsWithChild);

    expect(age19.includedChildAssets).toBe(0);
    expect(age19.separatedChildAssets).toBeGreaterThan(0);
    expect(age19.totalAssetsWithChild).toBeCloseTo(
      age19.totalAssets + age19.separatedChildAssets,
      5,
    );
  });

  it('liquidates old_nisa at liquidate.age with zero yield that year and factor applied', () => {
    const s = cloneSample();
    const res = runSimulation(s);
    const age63 = res.rows.find((r) => r.selfAge === 63)!;
    const age64 = res.rows.find((r) => r.selfAge === 64)!;
    const age65 = res.rows.find((r) => r.selfAge === 65)!;

    expect(age63.endAccounts.old_nisa).toBeGreaterThan(0);
    expect(age64.oldNisaTransfer).toBeCloseTo(age63.endAccounts.old_nisa * 0.9, 5);
    expect(age64.endAccounts.old_nisa).toBe(0);
    expect(age65.oldNisaTransfer).toBe(0);
    expect(age65.endAccounts.old_nisa).toBe(0);
  });

  it('triggers gift tax alert per recipient only when payer === "self" and total > 1,100,000', () => {
    const s = cloneSample();
    const res = runSimulation(s);

    // 51〜55歳: 妻NISAに本人拠出110万 + 配偶者拠出60万 → 贈与枠110万以内なので警告なし
    const age51 = res.rows.find((r) => r.selfAge === 51)!;
    expect(age51.warnings.filter((w) => w.code === 'GIFT_TAX_ALERT')).toHaveLength(0);

    // 本人拠出を120万円に増やすと警告発生
    s.contributions.push({
      account: 'nisa_spouse',
      payer: 'self',
      person: 'self',
      fromAge: 51,
      toAge: 51,
      annual: 100_000,
    });
    const res2 = runSimulation(s);
    const age51Alert = res2.rows.find((r) => r.selfAge === 51)!;
    expect(age51Alert.warnings.filter((w) => w.code === 'GIFT_TAX_ALERT')).toHaveLength(1);
    expect(age51Alert.warnings.find((w) => w.code === 'GIFT_TAX_ALERT')?.personId).toBe('spouse');
  });

  it('skips lifetime limit warning when usedCost is null and warns when exceeded otherwise', () => {
    const s = cloneSample();
    const selfNisa = s.accounts.find((a) => a.id === 'nisa_self')!;
    selfNisa.usedCost = null;
    s.contributions.push({
      account: 'nisa_self',
      payer: 'self',
      person: 'self',
      fromAge: 47,
      toAge: 50,
      annual: 3_600_000,
    });

    const resNull = runSimulation(s);
    expect(resNull.allWarnings.filter((w) => w.code === 'NISA_LIFETIME_LIMIT')).toHaveLength(0);

    selfNisa.usedCost = 10_000_000;
    const resExceeded = runSimulation(s);
    expect(resExceeded.allWarnings.some((w) => w.code === 'NISA_LIFETIME_LIMIT')).toBe(true);
  });

  it('handles withdrawal first < amount guard and rest balance cap without going negative', () => {
    const s = cloneSample();
    s.endAge = 66;
    s.accounts = [
      { id: 'cash', type: 'cash', owner: 'self', balance: 1_000_000 },
      {
        id: 'nisa_self',
        type: 'nisa',
        owner: 'self',
        balance: 1_500_000,
        yieldPhases: [{ person: 'self', fromAge: 43, toAge: 100, rate: 0 }],
      },
      {
        id: 'nisa_spouse',
        type: 'nisa',
        owner: 'spouse',
        balance: 1_000_000, // < first.amount (2M) -> must sell 0
        yieldPhases: [{ person: 'self', fromAge: 43, toAge: 100, rate: 0 }],
      },
    ];
    s.income = { salary: [], pensions: [], oneTime: [] };
    s.expenses = {
      baseLivingAnnual: 0,
      housing: [],
      education: [],
      events: [],
    };
    s.contributions = [];
    s.baseYear = 2048; // selfAge 65
    s.calc.includeBaseYearFlow = true;
    s.withdrawal = {
      fromAge: 65,
      cashThreshold: 4_000_000,
      unit: 4_000_000,
      mode: 'single_unit',
      checkBasis: 'include_income',
      first: { account: 'nisa_spouse', amount: 2_000_000 },
      rest: 'nisa_self',
    };

    const res = runSimulation(s);
    const y65 = res.rows[0];
    expect(y65.withdrawalsByAccount.nisa_spouse ?? 0).toBe(0);
    expect(y65.withdrawalsByAccount.nisa_self).toBe(1_500_000);
    expect(y65.endAccounts.nisa_self).toBe(0);
    expect(y65.warnings.some((w) => w.code === 'WITHDRAWAL_REST_SHORTAGE')).toBe(true);
  });

  it('prevents infinite loop in until_threshold mode when accounts are depleted', () => {
    const s = cloneSample();
    s.baseYear = 2048; // selfAge 65
    s.endAge = 66;
    s.calc.includeBaseYearFlow = true;
    s.accounts = [
      { id: 'cash', type: 'cash', owner: 'self', balance: 0 },
      {
        id: 'nisa_self',
        type: 'nisa',
        owner: 'self',
        balance: 3_000_000,
        yieldPhases: [{ person: 'self', fromAge: 43, toAge: 100, rate: 0 }],
      },
      {
        id: 'nisa_spouse',
        type: 'nisa',
        owner: 'spouse',
        balance: 2_000_000,
        yieldPhases: [{ person: 'self', fromAge: 43, toAge: 100, rate: 0 }],
      },
    ];
    s.income = { salary: [], pensions: [], oneTime: [] };
    s.expenses = { baseLivingAnnual: 10_000_000, housing: [], education: [], events: [] };
    s.contributions = [];
    s.withdrawal = {
      fromAge: 65,
      cashThreshold: 4_000_000,
      unit: 4_000_000,
      mode: 'until_threshold',
      checkBasis: 'include_income',
      first: { account: 'nisa_spouse', amount: 2_000_000 },
      rest: 'nisa_self',
    };

    const res = runSimulation(s);
    const y65 = res.rows[0];
    // Round 1: spouse 2M, self 2M -> rem self 1M, rem spouse 0
    // Round 2: spouse 0, self 1M -> rem self 0, rem spouse 0
    // Round 3: sold 0 -> break!
    expect(y65.totalWithdrawal).toBe(5_000_000);
    expect(y65.endAccounts.nisa_spouse).toBe(0);
    expect(y65.endAccounts.nisa_self).toBe(0);
    expect(y65.endCash).toBe(-5_000_000);
    expect(y65.warnings.some((w) => w.code === 'WITHDRAWAL_THRESHOLD_UNMET')).toBe(true);
    expect(res.cashDepletionAge).toBe(65);
    expect(res.totalDepletionAge).toBe(65);
  });

  it('distinguishes cashDepletionAge and totalDepletionAge accurately', () => {
    const s = cloneSample();
    s.baseYear = 2048;
    s.endAge = 66;
    s.calc.includeBaseYearFlow = true;
    s.accounts = [
      { id: 'cash', type: 'cash', owner: 'self', balance: 500_000 },
      {
        id: 'nisa_self',
        type: 'nisa',
        owner: 'self',
        balance: 20_000_000,
        yieldPhases: [{ person: 'self', fromAge: 43, toAge: 100, rate: 0 }],
      },
    ];
    s.income = { salary: [], pensions: [], oneTime: [] };
    s.expenses = { baseLivingAnnual: 2_000_000, housing: [], education: [], events: [] };
    s.contributions = [];
    s.withdrawal = {
      fromAge: 90, // disabled for this year
      cashThreshold: 4_000_000,
      unit: 4_000_000,
      mode: 'single_unit',
      checkBasis: 'include_income',
      first: { account: 'nisa_spouse', amount: 2_000_000 },
      rest: 'nisa_self',
    };

    const res = runSimulation(s);
    expect(res.cashDepletionAge).toBe(65);
    expect(res.totalDepletionAge).toBeNull();
  });

  it('applies What-If overrides without mutating original scenario', () => {
    const s = cloneSample();
    const originalHousing = s.expenses.events.find((e) => e.category === 'housing_purchase')!.amount;
    const baseRes = runSimulation(s);
    const modRes = runSimulation(s, {
      preRetirementYield: 0.06,
      housingPurchaseAmount: 20_000_000,
    });

    const base100 = baseRes.milestones.find((m) => m.age === 100)!.totalAssets!;
    const mod100 = modRes.milestones.find((m) => m.age === 100)!.totalAssets!;

    expect(mod100).toBeGreaterThan(base100);
    expect(s.expenses.events.find((e) => e.category === 'housing_purchase')!.amount).toBe(
      originalHousing,
    );
    expect(
      s.accounts.find((a) => a.id === 'nisa_self')!.yieldPhases![0].rate,
    ).toBe(0.04);
  });

  it('emits notice when until_threshold is combined with exclude_income', () => {
    const s = cloneSample();
    s.withdrawal.mode = 'until_threshold';
    s.withdrawal.checkBasis = 'exclude_income';
    const res = runSimulation(s);
    expect(res.allWarnings.some((w) => w.code === 'CONFIG_EXCESS_WITHDRAWAL_RISK')).toBe(true);
  });
});
