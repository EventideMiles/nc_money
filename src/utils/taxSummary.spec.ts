import { describe, expect, it } from 'vitest';

import type {
  Account,
  ExtraData,
  MonthlyAccountStats
} from '../stores/accountStore';
import { AccountTypeType } from '../stores/accountTypeStore';

import { getTaxCategory } from './taxCategories';
import {
  balanceAt,
  buildTaxSummaryCsv,
  FULL_YEAR_MONTHS,
  quarterMonths,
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
        // Natural balanced recording: collecting tax splits negative onto
        // the payable liability.
        stats: statsForYear(2025, { 6: -40 })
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
      500, 250, 100, -40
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

  it('resolves the added Schedule C line categories and treats returns as a reduction of gross receipts', () => {
    expect(getTaxCategory('schc_02')).toMatchObject({
      label: 'Line 2: Returns and allowances',
      section: 'income'
    });
    expect(getTaxCategory('schc_10')).toMatchObject({
      label: 'Line 10: Commissions and fees',
      section: 'expense'
    });
    expect(getTaxCategory('schc_13')).toMatchObject({
      label: 'Line 13: Depreciation and section 179 expense deduction',
      section: 'expense'
    });
    expect(getTaxCategory('schc_30')).toMatchObject({
      label: 'Line 30: Expenses for business use of home',
      section: 'expense'
    });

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
          name: 'Refunds issued',
          type: AccountTypeType.INCOME,
          extraData: { taxCategory: 'schc_02' },
          stats: statsForYear(2025, { 2: 100 })
        }),
        account({
          id: 3,
          name: '10 Commissions',
          type: AccountTypeType.EXPENSE,
          stats: statsForYear(2025, { 3: 30 })
        }),
        account({
          id: 4,
          name: '13 Depreciation',
          type: AccountTypeType.EXPENSE,
          stats: statsForYear(2025, { 4: 20 })
        }),
        account({
          id: 5,
          name: '30 Home office',
          type: AccountTypeType.EXPENSE,
          stats: statsForYear(2025, { 5: 25 })
        })
      ],
      1,
      2025
    );

    expect(
      summary.incomeLines.map((line) => [line.categoryId, line.total])
    ).toEqual([
      ['schc_01', -1000],
      ['schc_02', 100]
    ]);
    expect(
      summary.expenseLines.map((line) => [line.categoryId, line.total])
    ).toEqual([
      ['schc_10', 30],
      ['schc_13', 20],
      ['schc_30', 25]
    ]);
    expect(summary.typeMismatches).toEqual([]);
    expect(summary.incomeTotal).toBe(-900);
    expect(summary.expenseTotal).toBe(75);
    expect(summary.netProfit).toBe(825);
  });

  it('warns when an account type disagrees with its category section without changing totals', () => {
    const summary = summarizeTaxCategories(
      [
        account({
          id: 1,
          name: 'Client revenue',
          type: AccountTypeType.INCOME,
          extraData: { taxCategory: 'schc_01' },
          stats: statsForYear(2025, { 1: -400 })
        }),
        account({
          id: 2,
          name: 'Advertising recorded as income',
          type: AccountTypeType.INCOME,
          extraData: { taxCategory: 'schc_08' },
          stats: statsForYear(2025, { 1: -120 })
        }),
        account({
          id: 3,
          name: 'Owner draws',
          type: AccountTypeType.LIABILITY,
          extraData: { taxCategory: 'excluded_member_capital' },
          stats: statsForYear(2025, { 1: 50 })
        }),
        account({
          id: 4,
          name: 'Quarantine expense',
          type: AccountTypeType.EXPENSE,
          extraData: { taxCategory: 'excluded_member_capital' },
          stats: statsForYear(2025, { 1: 60 })
        })
      ],
      1,
      2025
    );

    expect(summary.typeMismatches).toEqual([
      {
        accountId: 2,
        accountName: 'Advertising recorded as income',
        accountType: AccountTypeType.INCOME,
        categoryId: 'schc_08',
        categoryLabel: labelFor('schc_08'),
        section: 'expense'
      }
    ]);
    expect(summary.incomeLines[0]?.total).toBe(-400);
    expect(summary.expenseLines[0]?.total).toBe(-120);
    expect(summary.incomeTotal).toBe(-400);
    expect(summary.expenseTotal).toBe(-120);
    expect(summary.netProfit).toBe(520);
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
      `income,schc_01,${labelFor('schc_01')},"Client, ""A""",1234.56`
    );
    expect(lines[2]).toBe(`expense,schc_08,${labelFor('schc_08')},Ads,1.01`);
    expect(lines[3]).toBe('total,income_total,Total income,,1234.56');
    expect(lines[4]).toBe('total,expense_total,Total expenses,,1.01');
    expect(lines[5]).toBe('total,net_profit,Net profit,,1233.56');
    expect(lines[6]).toBe('');
  });

  it('neutralizes spreadsheet formula prefixes in text fields but not the value column', () => {
    const accounts = [
      account({
        id: 1,
        name: '=HYPERLINK("http://evil","click")',
        type: AccountTypeType.INCOME,
        extraData: { taxCategory: 'schc_01' },
        stats: statsForYear(2025, { 1: -10 })
      })
    ];

    const csv = buildTaxSummaryCsv(summarizeTaxCategories(accounts, 1, 2025));
    const lines = csv.slice(1).split('\n');

    expect(lines[1]).toBe(
      `income,schc_01,${labelFor('schc_01')},"'=HYPERLINK(""http://evil"",""click"")",10.00`
    );
  });
});

describe('summarizeTaxCategories quarterly periods', () => {
  const accounts = [
    account({
      id: 1,
      name: 'Client revenue',
      type: AccountTypeType.INCOME,
      extraData: { taxCategory: 'schc_01' },
      stats: statsForYear(2025, {
        1: -100,
        2: -200,
        4: -300,
        7: -50,
        10: -150
      })
    }),
    account({
      id: 2,
      name: '18 Office expenses',
      type: AccountTypeType.EXPENSE,
      stats: statsForYear(2025, {
        1: 20,
        3: 30,
        5: 40,
        8: 10,
        11: 60
      })
    }),
    account({
      id: 3,
      name: 'A1 Business checking',
      type: AccountTypeType.ASSET,
      stats: statsForYear(2025, { 2: 500 })
    })
  ];

  it('aggregates calendar quarters from monthly stats and cross-foots to the year total', () => {
    const quarters = [1, 2, 3, 4].map((quarter) =>
      summarizeTaxCategories(accounts, 1, 2025, quarterMonths(quarter))
    );
    const year = summarizeTaxCategories(accounts, 1, 2025);

    expect(quarters.map((quarter) => quarter.months)).toEqual([
      [1, 2, 3],
      [4, 5, 6],
      [7, 8, 9],
      [10, 11, 12]
    ]);
    expect(quarters.map((quarter) => quarter.incomeTotal)).toEqual([
      -300, -300, -50, -150
    ]);
    expect(quarters.map((quarter) => quarter.expenseTotal)).toEqual([
      50, 40, 10, 60
    ]);
    expect(quarters.map((quarter) => quarter.netProfit)).toEqual([
      250, 260, 40, 90
    ]);

    expect(quarters[0]?.incomeLines[0]?.total).toBe(-300);
    expect(quarters[1]?.expenseLines[0]?.total).toBe(40);

    expect(
      quarters.reduce((total, quarter) => total + quarter.incomeTotal, 0)
    ).toBe(year.incomeTotal);
    expect(
      quarters.reduce((total, quarter) => total + quarter.expenseTotal, 0)
    ).toBe(year.expenseTotal);
    expect(
      quarters.reduce((total, quarter) => total + quarter.netProfit, 0)
    ).toBe(year.netProfit);
    expect(year.incomeTotal).toBe(-800);
    expect(year.expenseTotal).toBe(160);
    expect(year.netProfit).toBe(640);

    for (const categoryId of ['schc_01', 'schc_18']) {
      const quarterTotal = quarters.reduce((total, quarter) => {
        const line = [...quarter.incomeLines, ...quarter.expenseLines].find(
          (entry) => entry.categoryId === categoryId
        );
        return total + (line?.total ?? 0);
      }, 0);
      const yearLine = [...year.incomeLines, ...year.expenseLines].find(
        (entry) => entry.categoryId === categoryId
      );
      expect(quarterTotal).toBe(yearLine?.total);
    }
  });

  it('returns the same full-year output with and without an explicit month list', () => {
    const withDefault = summarizeTaxCategories(accounts, 1, 2025);
    const withExplicit = summarizeTaxCategories(
      accounts,
      1,
      2025,
      FULL_YEAR_MONTHS
    );

    expect(withDefault.months).toEqual(FULL_YEAR_MONTHS);
    expect(withExplicit).toEqual(withDefault);
    expect(withDefault.netProfit).toBe(640);
  });
});

describe('estimated tax and sales tax subtotals', () => {
  const accounts = [
    account({
      id: 1,
      name: 'Client revenue',
      type: AccountTypeType.INCOME,
      extraData: { taxCategory: 'schc_01' },
      stats: statsForYear(2025, { 1: -1000, 2: -500, 4: -200 })
    }),
    account({
      id: 2,
      name: 'Ads',
      type: AccountTypeType.EXPENSE,
      extraData: { taxCategory: 'schc_08' },
      stats: statsForYear(2025, { 1: 200, 4: 50 })
    }),
    account({
      id: 3,
      name: 'Owner draws',
      type: AccountTypeType.LIABILITY,
      extraData: { taxCategory: 'excluded_member_capital' },
      stats: statsForYear(2025, {
        1: { value: 300, balance: 300 },
        4: { value: 100, balance: 400 }
      })
    }),
    account({
      id: 4,
      name: 'Estimated taxes paid — Fed',
      type: AccountTypeType.LIABILITY,
      extraData: { taxCategory: 'excluded_est_tax_fed' },
      stats: statsForYear(2025, {
        2: { value: 250, balance: 250 },
        4: { value: 150, balance: 400 }
      })
    }),
    account({
      id: 5,
      name: 'Estimated taxes paid — State',
      type: AccountTypeType.LIABILITY,
      extraData: { taxCategory: 'excluded_est_tax_state' },
      stats: statsForYear(2025, {
        1: { value: 100, balance: 100 }
      })
    }),
    account({
      id: 6,
      name: 'Sales tax payable',
      type: AccountTypeType.LIABILITY,
      extraData: { taxCategory: 'excluded_sales_tax_payable' },
      // Natural balanced recording: collected tax accumulates negative on
      // the payable liability and remittances accumulate positive.
      stats: statsForYear(2025, {
        1: { value: -100, balance: -100 },
        2: { value: 40, balance: -60 },
        4: { value: -80, balance: -140 },
        5: { value: 100, balance: -40 }
      })
    })
  ];

  it('reports recorded estimated-tax payments per quarter and cumulative balance at period end', () => {
    const q1 = summarizeTaxCategories(accounts, 1, 2025, quarterMonths(1));
    expect(q1.estimatedTaxes.map((subtotal) => subtotal.categoryId)).toEqual([
      'excluded_est_tax_fed',
      'excluded_est_tax_state'
    ]);
    expect(q1.estimatedTaxes[0]).toMatchObject({
      label: labelFor('excluded_est_tax_fed'),
      periodPayments: 250,
      cumulativeToDate: 250
    });
    expect(q1.estimatedTaxes[0]?.accounts).toEqual([
      {
        id: 4,
        name: 'Estimated taxes paid — Fed',
        periodPayments: 250,
        cumulativeToDate: 250
      }
    ]);
    expect(q1.estimatedTaxes[1]).toMatchObject({
      periodPayments: 100,
      cumulativeToDate: 100
    });

    const q2 = summarizeTaxCategories(accounts, 1, 2025, quarterMonths(2));
    expect(q2.estimatedTaxes[0]).toMatchObject({
      periodPayments: 150,
      cumulativeToDate: 400
    });
    // No state payments in Q2, but the cumulative recorded balance carries forward.
    expect(q2.estimatedTaxes[1]).toMatchObject({
      periodPayments: 0,
      cumulativeToDate: 100
    });

    const q3 = summarizeTaxCategories(accounts, 1, 2025, quarterMonths(3));
    expect(q3.estimatedTaxes[0]).toMatchObject({
      periodPayments: 0,
      cumulativeToDate: 400
    });
  });

  it('reports sales-tax net change in period and outstanding balance with both-direction flows', () => {
    const q1 = summarizeTaxCategories(accounts, 1, 2025, quarterMonths(1));
    expect(q1.salesTax).toMatchObject({
      categoryId: 'excluded_sales_tax_payable',
      periodNetChange: 60,
      outstandingBalance: 60
    });
    expect(q1.salesTax?.accounts).toEqual([
      {
        id: 6,
        name: 'Sales tax payable',
        periodNetChange: 60,
        outstandingBalance: 60
      }
    ]);

    // Q2 had more remitted (+100) than collected (-80): negative net change
    // of collected minus remitted.
    const q2 = summarizeTaxCategories(accounts, 1, 2025, quarterMonths(2));
    expect(q2.salesTax).toMatchObject({
      periodNetChange: -20,
      outstandingBalance: 40
    });

    const q3 = summarizeTaxCategories(accounts, 1, 2025, quarterMonths(3));
    expect(q3.salesTax).toMatchObject({
      periodNetChange: 0,
      outstandingBalance: 40
    });

    const year = summarizeTaxCategories(accounts, 1, 2025);
    expect(year.salesTax).toMatchObject({
      periodNetChange: 40,
      outstandingBalance: 40
    });
  });

  it('keeps estimates, sales tax and draws out of profit and leaves full-year excluded totals unchanged', () => {
    const summary = summarizeTaxCategories(accounts, 1, 2025);
    expect(summary.incomeTotal).toBe(-1700);
    expect(summary.expenseTotal).toBe(250);
    expect(summary.netProfit).toBe(1450);

    expect(
      Object.fromEntries(
        summary.excluded.map((category) => [
          category.categoryId,
          category.total
        ])
      )
    ).toEqual({
      excluded_member_capital: 400,
      excluded_est_tax_fed: 400,
      excluded_est_tax_state: 100,
      excluded_sales_tax_payable: -40
    });

    const withoutExcludedAccounts = summarizeTaxCategories(
      accounts.filter(
        (entry) => !(entry.extraData?.taxCategory ?? '').startsWith('excluded_')
      ),
      1,
      2025
    );
    expect(withoutExcludedAccounts.incomeTotal).toBe(summary.incomeTotal);
    expect(withoutExcludedAccounts.expenseTotal).toBe(summary.expenseTotal);
    expect(withoutExcludedAccounts.netProfit).toBe(summary.netProfit);
    expect(withoutExcludedAccounts.estimatedTaxes).toEqual([]);
    expect(withoutExcludedAccounts.salesTax).toBeNull();
  });

  it('returns null sales tax and no estimates when no matching accounts exist', () => {
    const summary = summarizeTaxCategories(
      [
        account({
          id: 1,
          name: 'Client revenue',
          type: AccountTypeType.INCOME,
          extraData: { taxCategory: 'schc_01' },
          stats: statsForYear(2025, { 1: -500 })
        })
      ],
      1,
      2025,
      quarterMonths(1)
    );

    expect(summary.estimatedTaxes).toEqual([]);
    expect(summary.salesTax).toBeNull();
    expect(summary.netProfit).toBe(500);
  });
});

describe('balanceAt', () => {
  it('returns the latest balance at or before the requested month across years', () => {
    const salesTaxAccount = account({
      id: 1,
      name: 'Sales tax payable',
      type: AccountTypeType.LIABILITY,
      extraData: { taxCategory: 'excluded_sales_tax_payable' },
      stats: {
        ...statsForYear(2024, {
          11: { value: -25, balance: -25 }
        }),
        ...statsForYear(2025, {
          2: { value: -75, balance: -100 },
          5: { value: 40, balance: -60 }
        })
      }
    });

    expect(balanceAt(salesTaxAccount, 2024, 10)).toBe(0);
    expect(balanceAt(salesTaxAccount, 2024, 11)).toBe(-25);
    expect(balanceAt(salesTaxAccount, 2025, 1)).toBe(-25);
    expect(balanceAt(salesTaxAccount, 2025, 3)).toBe(-100);
    expect(balanceAt(salesTaxAccount, 2025, 5)).toBe(-60);
    expect(balanceAt(salesTaxAccount, 2025, 12)).toBe(-60);
    expect(balanceAt(salesTaxAccount, 2026, 4)).toBe(-60);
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
  values: Record<number, number | { value: number; balance: number }>
): Account['stats'] {
  const yearStats: Record<number, MonthlyAccountStats> = {};

  for (const [month, entry] of Object.entries(values)) {
    yearStats[Number(month)] =
      typeof entry === 'number'
        ? { value: entry, balance: entry }
        : { value: entry.value, balance: entry.balance };
  }

  return { [year]: yearStats };
}
