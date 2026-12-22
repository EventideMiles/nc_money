import { describe, expect, it } from 'vitest';

import type {
  Account,
  ExtraData,
  MonthlyAccountStats
} from '../stores/accountStore';
import { AccountTypeType } from '../stores/accountTypeStore';

import { getTaxCategory } from './taxCategories';
import {
  buildTaxSummaryCsv,
  summarizeTaxCategories,
  UNCATEGORIZED_CATEGORY_ID
} from './taxSummary';

describe('summarizeTaxCategories', () => {
  it('groups categorized and prefix-prefixed accounts and cross-foots net profit', () => {
    const accounts = [
      account({
        id: 1,
        name: 'Client revenue',
        type: AccountTypeType.INCOME,
        extraData: { taxCategory: 'schc_01' },
        stats: statsForYear(2025, { 1: -1000, 2: -500 })
      }),
      account({
        id: 2,
        name: '06 Other income',
        type: AccountTypeType.INCOME,
        stats: statsForYear(2025, { 3: -200 })
      }),
      account({
        id: 3,
        name: 'Google Ads',
        type: AccountTypeType.EXPENSE,
        extraData: { taxCategory: 'schc_08' },
        stats: statsForYear(2025, { 1: 120 })
      }),
      account({
        id: 4,
        name: '18 Office expenses',
        type: AccountTypeType.EXPENSE,
        stats: statsForYear(2025, { 1: 30, 2: 25 })
      }),
      account({
        id: 5,
        name: 'Owner draws',
        type: AccountTypeType.LIABILITY,
        extraData: { taxCategory: 'excluded_member_capital' },
        stats: statsForYear(2025, { 5: 500 })
      }),
      account({
        id: 6,
        name: 'Estimated taxes paid — Fed',
        type: AccountTypeType.LIABILITY,
        extraData: { taxCategory: 'excluded_est_tax_fed' },
        stats: statsForYear(2025, { 4: 250 })
      }),
      account({
        id: 7,
        name: 'Estimated taxes paid — State',
        type: AccountTypeType.LIABILITY,
        extraData: { taxCategory: 'excluded_est_tax_state' },
        stats: statsForYear(2025, { 4: 100 })
      }),
      account({
        id: 8,
        name: 'Sales tax payable',
        type: AccountTypeType.LIABILITY,
        extraData: { taxCategory: 'excluded_sales_tax_payable' },
        stats: statsForYear(2025, { 6: 40 })
      }),
      account({
        id: 9,
        name: 'Misc expense',
        type: AccountTypeType.EXPENSE,
        stats: statsForYear(2025, { 6: 15 })
      }),
      account({
        id: 10,
        name: 'A1 Business checking',
        type: AccountTypeType.ASSET,
        stats: statsForYear(2025, { 1: 3000 })
      }),
      account({
        id: 11,
        name: 'Other book income',
        bookId: 2,
        type: AccountTypeType.INCOME,
        stats: statsForYear(2025, { 1: -9999 })
      })
    ];

    const summary = summarizeTaxCategories(accounts, 1, 2025);

    expect(summary.incomeLines).toHaveLength(2);
    expect(summary.incomeLines[0]?.categoryId).toBe('schc_01');
    expect(summary.incomeLines[0]?.total).toBe(-1500);
    expect(summary.incomeLines[0]?.accounts).toEqual([
      { id: 1, name: 'Client revenue', value: -1500 }
    ]);
    expect(summary.incomeLines[1]?.categoryId).toBe('schc_06');
    expect(summary.incomeLines[1]?.total).toBe(-200);

    expect(summary.expenseLines.map((line) => line.categoryId)).toEqual([
      'schc_08',
      'schc_18'
    ]);
    expect(summary.expenseLines[0]?.total).toBe(120);
    expect(summary.expenseLines[1]?.total).toBe(55);
    expect(summary.expenseLines[1]?.accounts).toEqual([
      { id: 4, name: '18 Office expenses', value: 55 }
    ]);

    expect(summary.excluded.map((line) => line.categoryId)).toEqual([
      'excluded_member_capital',
      'excluded_est_tax_fed',
      'excluded_est_tax_state',
      'excluded_sales_tax_payable'
    ]);
    expect(summary.excluded.map((line) => line.total)).toEqual([
      500, 250, 100, 40
    ]);

    expect(summary.balanceSheet).toHaveLength(1);
    expect(summary.balanceSheet[0]?.categoryId).toBe('balance_sheet_only');
    expect(summary.balanceSheet[0]?.total).toBe(3000);
    expect(summary.balanceSheet[0]?.accounts).toEqual([
      { id: 10, name: 'A1 Business checking', value: 3000 }
    ]);

    expect(summary.uncategorized).toHaveLength(1);
    expect(summary.uncategorized[0]?.categoryId).toBe(
      UNCATEGORIZED_CATEGORY_ID
    );
    expect(summary.uncategorized[0]?.total).toBe(15);
    expect(summary.uncategorized[0]?.accounts).toEqual([
      { id: 9, name: 'Misc expense', value: 15 }
    ]);

    expect(summary.incomeTotal).toBe(-1700);
    expect(summary.expenseTotal).toBe(190);
    expect(summary.netProfit).toBe(1510);
  });

  it('treats unknown hand-edited categories as uncategorized and tolerates missing extraData', () => {
    const missingExtraDataAccount = account({
      id: 21,
      name: '06 Other income',
      type: AccountTypeType.INCOME,
      stats: statsForYear(2025, { 1: -75 })
    });
    delete (missingExtraDataAccount as Partial<Account>).extraData;
    const accountWithoutYearStats = account({
      id: 22,
      name: 'No stats',
      type: AccountTypeType.EXPENSE
    });
    delete (accountWithoutYearStats as Partial<Account>).extraData;

    const summary = summarizeTaxCategories(
      [
        account({
          id: 20,
          name: '18 Office expenses',
          type: AccountTypeType.EXPENSE,
          extraData: { taxCategory: 'not_a_real_category' },
          stats: statsForYear(2025, { 2: 40 })
        }),
        missingExtraDataAccount,
        accountWithoutYearStats
      ],
      1,
      2025
    );

    expect(summary.expenseLines).toHaveLength(0);
    expect(summary.incomeLines).toHaveLength(1);
    expect(summary.incomeLines[0]?.categoryId).toBe('schc_06');
    expect(summary.incomeLines[0]?.total).toBe(-75);

    expect(summary.uncategorized).toHaveLength(1);
    expect(summary.uncategorized[0]?.total).toBe(40);
    expect(summary.uncategorized[0]?.accounts).toEqual([
      { id: 20, name: '18 Office expenses', value: 40 }
    ]);

    expect(summary.incomeTotal).toBe(-75);
    expect(summary.expenseTotal).toBe(40);
    expect(summary.netProfit).toBe(35);
  });

  it('returns an empty summary for a year without activity', () => {
    const summary = summarizeTaxCategories(
      [
        account({
          id: 1,
          name: 'Client revenue',
          type: AccountTypeType.INCOME,
          extraData: { taxCategory: 'schc_01' },
          stats: statsForYear(2025, { 1: -1000 })
        }),
        account({
          id: 2,
          name: 'A1 Business checking',
          type: AccountTypeType.ASSET,
          stats: statsForYear(2025, { 1: 1000 })
        })
      ],
      1,
      2024
    );

    expect(summary.incomeLines).toEqual([]);
    expect(summary.expenseLines).toEqual([]);
    expect(summary.excluded).toEqual([]);
    expect(summary.balanceSheet).toEqual([]);
    expect(summary.uncategorized).toEqual([]);
    expect(summary.incomeTotal).toBe(0);
    expect(summary.expenseTotal).toBe(0);
    expect(summary.netProfit).toBe(0);
  });
});

describe('buildTaxSummaryCsv', () => {
  it('emits exact two-decimal values with RFC4180 escaping', () => {
    const accounts = [
      account({
        id: 1,
        name: 'Client, "A"',
        type: AccountTypeType.INCOME,
        extraData: { taxCategory: 'schc_01' },
        stats: statsForYear(2025, { 1: -1234.56 })
      }),
      account({
        id: 2,
        name: 'Ads',
        type: AccountTypeType.EXPENSE,
        extraData: { taxCategory: 'schc_08' },
        stats: statsForYear(2025, { 1: 1.005 })
      })
    ];

    const summary = summarizeTaxCategories(accounts, 1, 2025);
    const csv = buildTaxSummaryCsv(summary);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\n');
    expect(lines[0]).toBe('section,category,label,account,value');
    expect(lines[1]).toBe(
      `income,schc_01,${labelFor('schc_01')},"Client, ""A""",-1234.56`
    );
    expect(lines[2]).toBe(`expense,schc_08,${labelFor('schc_08')},Ads,1.01`);
    expect(lines[3]).toBe('');
  });
});

function labelFor(categoryId: string): string {
  const category = getTaxCategory(categoryId);
  if (!category) throw new Error(`Missing tax category ${categoryId}`);
  return category.label;
}

type AccountFixture = {
  id: number;
  name: string;
  type: AccountTypeType;
  bookId?: number;
  extraData?: Partial<ExtraData>;
  stats?: Account['stats'];
};

function account(fixture: AccountFixture): Account {
  return {
    id: fixture.id,
    name: fixture.name,
    type: fixture.type,
    bookId: fixture.bookId ?? 1,
    currency: '',
    description: '',
    stats: fixture.stats ?? {},
    extraData: fixture.extraData ?? {}
  };
}

function statsForYear(
  year: number,
  values: Record<number, number>
): Account['stats'] {
  const yearStats: Record<number, MonthlyAccountStats> = {};

  for (const [month, value] of Object.entries(values)) {
    yearStats[Number(month)] = { value, balance: value };
  }

  return { [year]: yearStats };
}
