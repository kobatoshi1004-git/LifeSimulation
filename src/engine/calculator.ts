import type {
  AccountConfig,
  AccountId,
  ActiveEventDetail,
  CalculationWarning,
  MilestoneSnapshot,
  PersonId,
  Scenario,
  SimulationResult,
  WhatIfOverrides,
  YearResult,
} from '../types/scenario';

const GIFT_TAX_ANNUAL_LIMIT = 1_100_000;
const MILESTONE_AGES = [65, 85, 95, 100];

export function extractBirthYear(birthDate: string): number {
  const year = Number(birthDate.slice(0, 4));
  if (!Number.isInteger(year) || year < 1900 || year > 2100) {
    throw new Error(`Invalid birthDate: ${birthDate}`);
  }
  return year;
}

export function getDefaultPreRetirementYield(scenario: Scenario): number {
  const selfNisa = scenario.accounts.find((a) => a.type === 'nisa' && a.owner === 'self');
  const firstPhase = selfNisa?.yieldPhases?.find((p) => p.fromAge <= 60);
  if (firstPhase) return firstPhase.rate;
  const anyInvest = scenario.accounts.find((a) => a.type !== 'cash' && a.yieldPhases?.length);
  return anyInvest?.yieldPhases?.[0]?.rate ?? 0.04;
}

export function getDefaultHousingPurchaseAmount(scenario: Scenario): number {
  const event = scenario.expenses.events.find((e) => e.category === 'housing_purchase');
  return event?.amount ?? 0;
}

function getEffectiveYield(
  account: AccountConfig,
  ages: Record<PersonId, number>,
  selfAge: number,
  overrideYield: number | null,
): number {
  if (account.type === 'cash') return 0;

  if (overrideYield !== null) {
    if (account.type === 'child_nisa' || account.type === 'old_nisa') {
      return overrideYield;
    }
    if (account.type === 'nisa' && selfAge <= 60) {
      return overrideYield;
    }
  }

  const phases = account.yieldPhases ?? [];
  for (const phase of phases) {
    const pAge = ages[phase.person];
    if (pAge !== undefined && pAge >= phase.fromAge && pAge <= phase.toAge) {
      return phase.rate;
    }
  }
  return 0;
}

function computeAssetTotals(
  endCash: number,
  endAccounts: Record<AccountId, number>,
  accounts: AccountConfig[],
  ages: Record<PersonId, number>,
) {
  let investmentAssetsExclChild = 0;
  let includedChildAssets = 0;
  let separatedChildAssets = 0;

  for (const acc of accounts) {
    if (acc.type === 'cash') continue;
    const bal = endAccounts[acc.id] ?? 0;
    if (acc.type === 'child_nisa') {
      const ownerAge = ages[acc.owner] ?? 0;
      const throughAge = acc.includeInTotalThroughAge ?? 18;
      if (ownerAge <= throughAge) {
        includedChildAssets += bal;
      } else {
        separatedChildAssets += bal;
      }
    } else {
      investmentAssetsExclChild += bal;
    }
  }

  const totalChildAssets = includedChildAssets + separatedChildAssets;
  const totalAssets = endCash + investmentAssetsExclChild + includedChildAssets;
  const totalAssetsWithChild = totalAssets + separatedChildAssets;

  return {
    investmentAssetsExclChild,
    includedChildAssets,
    separatedChildAssets,
    totalChildAssets,
    totalAssets,
    totalAssetsWithChild,
  };
}

/**
 * 仕様書 v1.2.1 準拠の年次キャッシュフロー計算エンジン（純粋関数・元JSON非破壊）。
 */
export function runSimulation(
  scenario: Scenario,
  overrides: Partial<WhatIfOverrides> = {},
): SimulationResult {
  const overrideYield = overrides.preRetirementYield ?? null;
  const overrideHousing = overrides.housingPurchaseAmount ?? null;

  const birthYears: Record<PersonId, number> = {};
  for (const member of scenario.family) {
    birthYears[member.id] = extractBirthYear(member.birthDate);
  }
  if (birthYears.self === undefined) {
    throw new Error('family must include member with id "self"');
  }

  const startAge = scenario.baseYear - birthYears.self;
  const totalYears = scenario.endAge - startAge + 1;
  if (totalYears <= 0) {
    throw new Error(`Invalid endAge (${scenario.endAge}) relative to baseYear (${scenario.baseYear})`);
  }

  const cashAccount = scenario.accounts.find((a) => a.type === 'cash');
  let prevCash = scenario.accounts
    .filter((a) => a.type === 'cash')
    .reduce((sum, a) => sum + a.balance, 0);

  const investAccounts = scenario.accounts.filter((a) => a.type !== 'cash');
  const prevBalances: Record<AccountId, number> = {};
  const usedCostTracker: Record<AccountId, number | null> = {};

  for (const acc of investAccounts) {
    prevBalances[acc.id] = acc.balance;
    usedCostTracker[acc.id] =
      acc.usedCost === null || acc.usedCost === undefined ? null : acc.usedCost;
  }

  const accountById = new Map<AccountId, AccountConfig>();
  for (const acc of scenario.accounts) {
    accountById.set(acc.id, acc);
  }

  const rows: YearResult[] = [];
  const allWarnings: CalculationWarning[] = [];

  if (
    scenario.withdrawal.mode === 'until_threshold' &&
    scenario.withdrawal.checkBasis === 'exclude_income'
  ) {
    allWarnings.push({
      code: 'CONFIG_EXCESS_WITHDRAWAL_RISK',
      severity: 'info',
      year: scenario.baseYear,
      age: startAge,
      message:
        '取り崩し設定が「until_threshold + exclude_income」です。退職金等の大型一時収入がある年に過剰売却が発生する可能性があります。',
    });
  }

  let cashDepletionAge: number | null = null;
  let totalDepletionAge: number | null = null;
  let minCash = Number.POSITIVE_INFINITY;
  let minTotalAssets = Number.POSITIVE_INFINITY;

  for (let i = 0; i < totalYears; i++) {
    const year = scenario.baseYear + i;
    const ages: Record<PersonId, number> = {};
    for (const member of scenario.family) {
      ages[member.id] = year - birthYears[member.id];
    }
    const selfAge = ages.self;

    // 4.1 初年度フロー除外
    if (i === 0 && !scenario.calc.includeBaseYearFlow) {
      const endAccounts: Record<AccountId, number> = {};
      if (cashAccount) endAccounts[cashAccount.id] = prevCash;
      for (const acc of investAccounts) endAccounts[acc.id] = prevBalances[acc.id];

      const totals = computeAssetTotals(prevCash, endAccounts, scenario.accounts, ages);
      minCash = Math.min(minCash, prevCash);
      minTotalAssets = Math.min(minTotalAssets, totals.totalAssets);

      rows.push({
        index: i + 1,
        year,
        ages,
        selfAge,
        isBaseYearSkipped: true,
        income: { salarySelf: 0, salarySpouse: 0, salaryTotal: 0, pensions: 0, oneTime: 0, total: 0 },
        expense: { baseLiving: 0, housing: 0, education: 0, events: 0, total: 0 },
        contributionsByAccount: {},
        totalContribution: 0,
        withdrawalsByAccount: {},
        totalWithdrawal: 0,
        oldNisaTransfer: 0,
        netCashFlow: 0,
        endCash: prevCash,
        endAccounts,
        ...totals,
        activeEvents: [],
        warnings: [],
      });
      continue;
    }

    const warnings: CalculationWarning[] = [];
    const activeEvents: ActiveEventDetail[] = [];

    // 1. 収入
    let salarySelf = 0;
    let salarySpouse = 0;
    let salaryOther = 0;
    for (const item of scenario.income.salary) {
      const pAge = ages[item.person];
      if (pAge !== undefined && pAge >= item.fromAge && pAge <= item.toAge) {
        if (item.person === 'self') salarySelf += item.annual;
        else if (item.person === 'spouse') salarySpouse += item.annual;
        else salaryOther += item.annual;
      }
    }
    const salaryTotal = salarySelf + salarySpouse + salaryOther;

    let pensions = 0;
    for (const item of scenario.income.pensions) {
      const pAge = ages[item.person];
      if (pAge !== undefined && pAge >= item.fromAge) {
        pensions += item.annual;
      }
    }

    let oneTime = 0;
    for (const item of scenario.income.oneTime) {
      const pAge = ages[item.person];
      if (pAge !== undefined && pAge === item.age) {
        oneTime += item.amount;
        activeEvents.push({
          id: item.id,
          category: item.category,
          name: item.name,
          amount: item.amount,
          kind: 'income',
        });
      }
    }
    const totalIncome = salaryTotal + pensions + oneTime;

    // 2. 支出（Phase 1: インフレ率0%）
    const baseLiving = scenario.expenses.baseLivingAnnual;

    let housing = 0;
    for (const item of scenario.expenses.housing) {
      const pAge = ages[item.person];
      if (pAge !== undefined && pAge >= item.fromAge && pAge <= item.toAge) {
        housing += item.annual;
      }
    }

    let education = 0;
    for (const item of scenario.expenses.education) {
      const pAge = ages[item.person];
      if (pAge !== undefined && pAge >= item.fromAge && pAge <= item.toAge) {
        education += item.annual;
      }
    }

    let eventsExpense = 0;
    for (const ev of scenario.expenses.events) {
      const pAge = ages[ev.person];
      if (pAge !== undefined && ev.ages.includes(pAge)) {
        const effectiveAmount =
          ev.category === 'housing_purchase' && overrideHousing !== null
            ? overrideHousing
            : ev.amount;
        eventsExpense += effectiveAmount;
        activeEvents.push({
          id: ev.id,
          category: ev.category,
          name: ev.name,
          amount: effectiveAmount,
          kind: 'expense',
        });
      }
    }
    const totalExpense = baseLiving + housing + education + eventsExpense;

    // 3. 積立額の決定
    const contributionsByAccount: Record<AccountId, number> = {};
    const giftByRecipient: Record<PersonId, number> = {};
    let totalContribution = 0;

    for (const c of scenario.contributions) {
      const pAge = ages[c.person];
      if (pAge !== undefined && pAge >= c.fromAge && pAge <= c.toAge) {
        contributionsByAccount[c.account] = (contributionsByAccount[c.account] ?? 0) + c.annual;
        totalContribution += c.annual;

        const targetAcc = accountById.get(c.account);
        if (targetAcc && c.payer === 'self' && targetAcc.owner !== 'self') {
          giftByRecipient[targetAcc.owner] = (giftByRecipient[targetAcc.owner] ?? 0) + c.annual;
        }
      }
    }

    // 旧NISA解約額の事前判定（実際の残高0化はステップ6で実施）
    let oldNisaTransfer = 0;
    const liquidatedOldNisaIds = new Set<AccountId>();
    for (const acc of investAccounts) {
      if (acc.type === 'old_nisa' && acc.liquidate) {
        const pAge = ages[acc.liquidate.person];
        if (pAge === acc.liquidate.age && prevBalances[acc.id] > 0) {
          oldNisaTransfer += prevBalances[acc.id] * acc.liquidate.factor;
          liquidatedOldNisaIds.add(acc.id);
        }
      }
    }

    // 4. 取り崩し判定
    const withdrawalsByAccount: Record<AccountId, number> = {};
    let totalWithdrawal = 0;
    const w = scenario.withdrawal;

    if (selfAge >= w.fromAge) {
      const projectedCash =
        w.checkBasis === 'exclude_income'
          ? prevCash - totalExpense
          : prevCash + totalIncome - totalExpense - totalContribution + oldNisaTransfer;

      const rem = (accId: AccountId): number =>
        Math.max(0, (prevBalances[accId] ?? 0) - (withdrawalsByAccount[accId] ?? 0));

      const runOneRound = (): number => {
        const firstId = w.first.account;
        const firstAmt = w.first.amount;
        const restId = w.rest;
        let sellFirst = 0;
        let sellRest = 0;

        if (rem(firstId) >= firstAmt) {
          sellFirst = firstAmt;
          const targetRest = Math.max(0, w.unit - firstAmt);
          sellRest = Math.min(targetRest, rem(restId));
          if (sellRest < targetRest) {
            warnings.push({
              code: 'WITHDRAWAL_REST_SHORTAGE',
              severity: 'warning',
              year,
              age: selfAge,
              accountId: restId,
              amount: targetRest - sellRest,
              message: `${restId} の残高が不足しているため、取り崩し予定額に届きませんでした（不足: ${Math.round(targetRest - sellRest).toLocaleString()}円）。`,
            });
          }
        } else {
          sellFirst = 0;
          sellRest = Math.min(w.unit, rem(restId));
          if (sellRest < w.unit) {
            warnings.push({
              code: 'WITHDRAWAL_REST_SHORTAGE',
              severity: 'warning',
              year,
              age: selfAge,
              accountId: restId,
              amount: w.unit - sellRest,
              message: `${firstId}・${restId} ともに残高不足のため、取り崩し予定額に届きませんでした（不足: ${Math.round(w.unit - sellRest).toLocaleString()}円）。`,
            });
          }
        }

        if (sellFirst > 0) {
          withdrawalsByAccount[firstId] = (withdrawalsByAccount[firstId] ?? 0) + sellFirst;
        }
        if (sellRest > 0) {
          withdrawalsByAccount[restId] = (withdrawalsByAccount[restId] ?? 0) + sellRest;
        }
        return sellFirst + sellRest;
      };

      if (w.mode === 'single_unit') {
        if (projectedCash < w.cashThreshold) {
          totalWithdrawal += runOneRound();
        }
      } else {
        while (projectedCash + totalWithdrawal < w.cashThreshold) {
          const sold = runOneRound();
          totalWithdrawal += sold;
          if (sold === 0) {
            warnings.push({
              code: 'WITHDRAWAL_THRESHOLD_UNMET',
              severity: 'error',
              year,
              age: selfAge,
              amount: w.cashThreshold - (projectedCash + totalWithdrawal),
              message: `運用口座の残高が尽きたため、生活防衛資金（${w.cashThreshold.toLocaleString()}円）を確保できません。`,
            });
            break;
          }
        }
      }
    }

    // 5 & 6. 運用口座の更新・旧NISA解約
    const endAccounts: Record<AccountId, number> = {};
    for (const acc of investAccounts) {
      const prevBal = prevBalances[acc.id] ?? 0;
      if (liquidatedOldNisaIds.has(acc.id)) {
        endAccounts[acc.id] = 0;
      } else if (acc.type === 'old_nisa' && acc.liquidate && ages[acc.liquidate.person] > acc.liquidate.age) {
        endAccounts[acc.id] = 0;
      } else {
        const rate = getEffectiveYield(acc, ages, selfAge, overrideYield);
        const contrib = contributionsByAccount[acc.id] ?? 0;
        const withdrawn = withdrawalsByAccount[acc.id] ?? 0;
        const nextBal = prevBal * (1 + rate) + contrib - withdrawn;
        endAccounts[acc.id] = nextBal < 0 && nextBal > -1e-6 ? 0 : nextBal;
      }
    }

    // 7. 現金の更新
    const netCashFlow = totalIncome - totalExpense - totalContribution + totalWithdrawal + oldNisaTransfer;
    const endCash = prevCash + netCashFlow;
    if (cashAccount) {
      endAccounts[cashAccount.id] = endCash;
    }

    // 8. 総資産の集計
    const totals = computeAssetTotals(endCash, endAccounts, scenario.accounts, ages);

    // 9. 資産寿命（KPI）判定
    if (cashDepletionAge === null && endCash < 0) {
      cashDepletionAge = selfAge;
    }
    if (totalDepletionAge === null && totals.totalAssets < 0) {
      totalDepletionAge = selfAge;
    }
    minCash = Math.min(minCash, endCash);
    minTotalAssets = Math.min(minTotalAssets, totals.totalAssets);

    // 10. バリデーション警告（非破壊）
    if (endCash < 0) {
      warnings.push({
        code: 'CASH_NEGATIVE',
        severity: 'error',
        year,
        age: selfAge,
        amount: endCash,
        message: `現金残高がマイナス（${Math.round(endCash).toLocaleString()}円）になっています。`,
      });
    }

    for (const acc of investAccounts) {
      const contrib = contributionsByAccount[acc.id] ?? 0;
      if (contrib > 0) {
        if (acc.annualLimit !== undefined && contrib > acc.annualLimit) {
          warnings.push({
            code: 'NISA_ANNUAL_LIMIT',
            severity: 'warning',
            year,
            age: selfAge,
            accountId: acc.id,
            amount: contrib - acc.annualLimit,
            message: `${acc.id} の年間積立額（${contrib.toLocaleString()}円）が上限（${acc.annualLimit.toLocaleString()}円）を超えています。`,
          });
        }

        const currentUsed = usedCostTracker[acc.id];
        if (currentUsed !== null) {
          const nextUsed = currentUsed + contrib;
          usedCostTracker[acc.id] = nextUsed;
          if (acc.lifetimeLimit !== undefined && nextUsed > acc.lifetimeLimit) {
            warnings.push({
              code: 'NISA_LIFETIME_LIMIT',
              severity: 'warning',
              year,
              age: selfAge,
              accountId: acc.id,
              amount: nextUsed - acc.lifetimeLimit,
              message: `${acc.id} の累計買付元本（${nextUsed.toLocaleString()}円）が生涯枠（${acc.lifetimeLimit.toLocaleString()}円）を超えています。`,
            });
          }
        }
      }
    }

    for (const [recipient, totalGift] of Object.entries(giftByRecipient)) {
      if (totalGift > GIFT_TAX_ANNUAL_LIMIT) {
        warnings.push({
          code: 'GIFT_TAX_ALERT',
          severity: 'warning',
          year,
          age: selfAge,
          personId: recipient,
          amount: totalGift,
          message: `本人から ${recipient} への年間贈与額が ${totalGift.toLocaleString()}円となり、基礎控除（110万円）を超えています。`,
        });
      }
    }

    allWarnings.push(...warnings);

    rows.push({
      index: i + 1,
      year,
      ages,
      selfAge,
      isBaseYearSkipped: false,
      income: {
        salarySelf,
        salarySpouse,
        salaryTotal,
        pensions,
        oneTime,
        total: totalIncome,
      },
      expense: {
        baseLiving,
        housing,
        education,
        events: eventsExpense,
        total: totalExpense,
      },
      contributionsByAccount,
      totalContribution,
      withdrawalsByAccount,
      totalWithdrawal,
      oldNisaTransfer,
      netCashFlow,
      endCash,
      endAccounts,
      ...totals,
      activeEvents,
      warnings,
    });

    // 次年へ繰越
    prevCash = endCash;
    for (const acc of investAccounts) {
      prevBalances[acc.id] = endAccounts[acc.id];
    }
  }

  const milestones: MilestoneSnapshot[] = MILESTONE_AGES.map((age) => {
    const row = rows.find((r) => r.selfAge === age);
    return {
      age,
      year: row ? row.year : null,
      totalAssets: row ? row.totalAssets : null,
      totalAssetsWithChild: row ? row.totalAssetsWithChild : null,
      cash: row ? row.endCash : null,
    };
  });

  const warningCounts = {
    error: allWarnings.filter((w) => w.severity === 'error').length,
    warning: allWarnings.filter((w) => w.severity === 'warning').length,
    info: allWarnings.filter((w) => w.severity === 'info').length,
  };

  return {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    rows,
    cashDepletionAge,
    totalDepletionAge,
    milestones,
    allWarnings,
    warningCounts,
    minCash: Number.isFinite(minCash) ? minCash : 0,
    minTotalAssets: Number.isFinite(minTotalAssets) ? minTotalAssets : 0,
  };
}
