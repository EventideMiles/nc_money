import { translate as t } from '@nextcloud/l10n';

import type { Account } from '../stores/accountStore';
import { AccountTypeType } from '../stores/accountTypeStore';

import { NumberUtils } from './numberUtils';
import {
  TAX_CATEGORIES,
  getTaxCategory,
  type TaxCategory,
  type TaxCategorySection
} from './taxCategories';

export const UNCATEGORIZED_CATEGORY_ID = 'uncategorized';

export const FULL_YEAR_MONTHS: Array<number> = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12
];

const ESTIMATED_TAX_CATEGORY_IDS = [
  'excluded_est_tax_fed',
  'excluded_est_tax_state'
];
const SALES_TAX_CATEGORY_ID = 'excluded_sales_tax_payable';

const NAME_PREFIX_PATTERN = /^(\d{2})\b/;

export type TaxSummarySection = TaxCategorySection | 'uncategorized';

export type TaxSummaryAccount = {
  id: number;
  name: string;
  value: number;
};

export type TaxSummaryCategory = {
  categoryId: string;
  label: string;
  section: TaxSummarySection;
  total: number;
  accounts: Array<TaxSummaryAccount>;
};

export type EstimatedTaxAccount = {
  id: number;
  name: string;
  periodPayments: number;
  cumulativeToDate: number;
};

export type EstimatedTaxSubtotal = {
  categoryId: string;
  label: string;
  periodPayments: number;
  cumulativeToDate: number;
  accounts: Array<EstimatedTaxAccount>;
};

export type SalesTaxAccount = {
  id: number;
  name: string;
  periodNetChange: number;
  outstandingBalance: number;
};

export type SalesTaxSubtotal = {
  categoryId: string;
  label: string;
  periodNetChange: number;
  outstandingBalance: number;
  accounts: Array<SalesTaxAccount>;
};

export type TaxSummary = {
  bookId: number;
  year: number;
  months: Array<number>;
  incomeLines: Array<TaxSummaryCategory>;
  expenseLines: Array<TaxSummaryCategory>;
  excluded: Array<TaxSummaryCategory>;
  balanceSheet: Array<TaxSummaryCategory>;
  uncategorized: Array<TaxSummaryCategory>;
  incomeTotal: number;
  expenseTotal: number;
  netProfit: number;
  estimatedTaxes: Array<EstimatedTaxSubtotal>;
  salesTax: SalesTaxSubtotal | null;
};

type AccountClassification = {
  category: TaxCategory | undefined;
  uncategorized: boolean;
};

/**
 * Returns the calendar months of a quarter (Q1 = [1,2,3], ... Q4 = [10,11,12]).
 * Invalid input falls back to the full year.
 */
export function quarterMonths(quarter: number): Array<number> {
  if (!Number.isInteger(quarter) || quarter < 1 || quarter > 4) {
    return [...FULL_YEAR_MONTHS];
  }
  const startMonth = (quarter - 1) * 3 + 1;
  return [startMonth, startMonth + 1, startMonth + 2];
}

function getPeriodValue(
  account: Account,
  year: number,
  months: Array<number>
): number {
  const yearStats = account.stats?.[year] ?? {};
  let total = 0;

  for (const month of months) {
    total += yearStats[month]?.value ?? 0;
  }

  return total;
}

/**
 * Pure equivalent of accountStore.getBalance({ year, month }): the running
 * balance from the latest monthly stats entry at or before the requested
 * month, or 0 when no stats exist before it.
 */
export function balanceAt(
  account: Account,
  year: number,
  month: number
): number {
  let latest: { year: number; month: number; balance: number } | undefined;

  for (const [yearKey, yearStats] of Object.entries(account.stats ?? {})) {
    const statYear = Number(yearKey);
    if (!Number.isFinite(statYear)) continue;

    for (const [monthKey, monthStats] of Object.entries(yearStats ?? {})) {
      const statMonth = Number(monthKey);
      if (!Number.isFinite(statMonth) || !monthStats) continue;
      if (statYear > year || (statYear === year && statMonth > month)) {
        continue;
      }
      if (
        !latest ||
        statYear > latest.year ||
        (statYear === latest.year && statMonth > latest.month)
      ) {
        latest = {
          year: statYear,
          month: statMonth,
          balance: monthStats.balance
        };
      }
    }
  }

  return latest?.balance ?? 0;
}

function classifyAccount(account: Account): AccountClassification {
  const rawCategory = account.extraData?.taxCategory;

  if (typeof rawCategory === 'string' && rawCategory.length > 0) {
    const category = getTaxCategory(rawCategory);
    return category
      ? { category, uncategorized: false }
      : { category: undefined, uncategorized: true };
  }

  if (rawCategory !== undefined && rawCategory !== null && rawCategory !== '') {
    return { category: undefined, uncategorized: true };
  }

  if (
    account.type === AccountTypeType.ASSET ||
    account.type === AccountTypeType.LIABILITY
  ) {
    return {
      category: getTaxCategory('balance_sheet_only'),
      uncategorized: false
    };
  }

  const match = NAME_PREFIX_PATTERN.exec(account.name ?? '');
  const prefix = match?.[1];
  if (prefix) {
    const category = getTaxCategory(`schc_${prefix}`);
    if (category) {
      return { category, uncategorized: false };
    }
  }

  return { category: undefined, uncategorized: true };
}

/**
 * Pure Schedule C summarizer for a year or a restricted month set (quarters).
 *
 * Per-account period values are the sum of the server-computed monthly stats
 * values for the selected months, matching accountStore.getSummary({ year }):
 * income splits accumulate negative and expense splits positive. Net profit is
 * `-(sum income) - (sum expenses)`; excluded and balance-sheet accounts never
 * enter the profit totals.
 *
 * Estimated-tax accounts (`excluded_est_tax_fed` / `excluded_est_tax_state`)
 * report recorded payments in the period plus the cumulative recorded balance
 * at period end. Sales tax (`excluded_sales_tax_payable`) reports the net
 * change in period and the outstanding balance at period end. Monthly stats
 * only store net flows, so gross collected/remitted splits are not derivable.
 */
export function summarizeTaxCategories(
  accounts: Array<Account>,
  bookId: number,
  year: number,
  months: Array<number> = FULL_YEAR_MONTHS
): TaxSummary {
  const periodMonths = [...months].sort((a, b) => a - b);
  const periodEndMonth = periodMonths.length ? Math.max(...periodMonths) : 1;

  const grouped = new Map<string, TaxSummaryCategory>();
  const uncategorizedAccounts: Array<TaxSummaryAccount> = [];
  const estimatedTaxAccounts = new Map<string, Array<EstimatedTaxAccount>>();
  const salesTaxAccounts: Array<SalesTaxAccount> = [];
  let incomeTotal = 0;
  let expenseTotal = 0;

  for (const account of accounts) {
    if (account.bookId !== bookId) continue;

    const value = getPeriodValue(account, year, periodMonths);
    const { category, uncategorized } = classifyAccount(account);

    if (category && ESTIMATED_TAX_CATEGORY_IDS.includes(category.id)) {
      const entries = estimatedTaxAccounts.get(category.id) ?? [];
      entries.push({
        id: account.id,
        name: account.name,
        periodPayments: value,
        cumulativeToDate: balanceAt(account, year, periodEndMonth)
      });
      estimatedTaxAccounts.set(category.id, entries);
    } else if (category?.id === SALES_TAX_CATEGORY_ID) {
      salesTaxAccounts.push({
        id: account.id,
        name: account.name,
        periodNetChange: value,
        outstandingBalance: balanceAt(account, year, periodEndMonth)
      });
    }

    if (value === 0) continue;

    const summaryAccount: TaxSummaryAccount = {
      id: account.id,
      name: account.name,
      value
    };

    if (uncategorized || !category) {
      uncategorizedAccounts.push(summaryAccount);
      if (account.type === AccountTypeType.INCOME) {
        incomeTotal += value;
      } else if (account.type === AccountTypeType.EXPENSE) {
        expenseTotal += value;
      }
      continue;
    }

    const entry = grouped.get(category.id);
    if (entry) {
      entry.accounts.push(summaryAccount);
      entry.total += value;
    } else {
      grouped.set(category.id, {
        categoryId: category.id,
        label: category.label,
        section: category.section,
        total: value,
        accounts: [summaryAccount]
      });
    }
  }

  const categoriesInSection = (
    section: TaxCategorySection
  ): Array<TaxSummaryCategory> =>
    TAX_CATEGORIES.filter((category) => category.section === section)
      .map((category) => grouped.get(category.id))
      .filter((entry): entry is TaxSummaryCategory => entry !== undefined)
      .map((entry) => ({
        ...entry,
        accounts: [...entry.accounts].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      }));

  const incomeLines = categoriesInSection('income');
  const expenseLines = categoriesInSection('expense');
  const excluded = categoriesInSection('excluded');
  const balanceSheet = categoriesInSection('balance_sheet');

  incomeTotal += incomeLines.reduce((total, line) => total + line.total, 0);
  expenseTotal += expenseLines.reduce((total, line) => total + line.total, 0);

  const uncategorized: Array<TaxSummaryCategory> = uncategorizedAccounts.length
    ? [
        {
          categoryId: UNCATEGORIZED_CATEGORY_ID,
          label: t('money', 'Uncategorized'),
          section: 'uncategorized',
          total: uncategorizedAccounts.reduce(
            (total, account) => total + account.value,
            0
          ),
          accounts: [...uncategorizedAccounts].sort((a, b) =>
            a.name.localeCompare(b.name)
          )
        }
      ]
    : [];

  const estimatedTaxes: Array<EstimatedTaxSubtotal> = TAX_CATEGORIES.filter(
    (category) => ESTIMATED_TAX_CATEGORY_IDS.includes(category.id)
  ).flatMap((category) => {
    const categoryAccounts = estimatedTaxAccounts.get(category.id);
    if (!categoryAccounts) return [];

    const sortedAccounts = [...categoryAccounts].sort((a, b) =>
      a.name.localeCompare(b.name)
    );

    return [
      {
        categoryId: category.id,
        label: category.label,
        periodPayments: sortedAccounts.reduce(
          (total, entry) => total + entry.periodPayments,
          0
        ),
        cumulativeToDate: sortedAccounts.reduce(
          (total, entry) => total + entry.cumulativeToDate,
          0
        ),
        accounts: sortedAccounts
      }
    ];
  });

  let salesTax: SalesTaxSubtotal | null = null;
  if (salesTaxAccounts.length) {
    const sortedSalesTaxAccounts = [...salesTaxAccounts].sort((a, b) =>
      a.name.localeCompare(b.name)
    );
    salesTax = {
      categoryId: SALES_TAX_CATEGORY_ID,
      label: t('money', 'Sales tax payable'),
      periodNetChange: sortedSalesTaxAccounts.reduce(
        (total, entry) => total + entry.periodNetChange,
        0
      ),
      outstandingBalance: sortedSalesTaxAccounts.reduce(
        (total, entry) => total + entry.outstandingBalance,
        0
      ),
      accounts: sortedSalesTaxAccounts
    };
  }

  return {
    bookId,
    year,
    months: periodMonths,
    incomeLines,
    expenseLines,
    excluded,
    balanceSheet,
    uncategorized,
    incomeTotal,
    expenseTotal,
    netProfit: 0 - incomeTotal - expenseTotal,
    estimatedTaxes,
    salesTax
  };
}

export function buildTaxSummaryCsv(summary: TaxSummary): string {
  const rows: Array<Array<string>> = [
    ['section', 'category', 'label', 'account', 'value']
  ];

  const appendCategories = (
    section: TaxSummarySection,
    categories: Array<TaxSummaryCategory>
  ): void => {
    for (const category of categories) {
      for (const account of category.accounts) {
        rows.push([
          section,
          category.categoryId,
          category.label,
          account.name,
          NumberUtils.formatNumber(account.value, {
            decimals: 2,
            decimalSeparator: '.',
            groupBy: 1000,
            groupSeparator: '',
            invertedValue: false
          })
        ]);
      }
    }
  };

  appendCategories('income', summary.incomeLines);
  appendCategories('expense', summary.expenseLines);
  appendCategories('excluded', summary.excluded);
  appendCategories('balance_sheet', summary.balanceSheet);
  appendCategories('uncategorized', summary.uncategorized);

  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row.map((field, index) => escapeCsvField(field, index)).join(',')
      )
      .join('\n') +
    '\n'
  );
}

const CSV_VALUE_COLUMN_INDEX = 4;
const FORMULA_INJECTION_PATTERN = /^\s*[=+\-@\t\r]/;

function escapeCsvField(field: string, columnIndex: number): string {
  const neutralize = columnIndex !== CSV_VALUE_COLUMN_INDEX;
  if (neutralize && FORMULA_INJECTION_PATTERN.test(field)) {
    field = `'${field}`;
  }

  if (!/[",\r\n]/.test(field)) return field;
  return `"${field.replace(/"/g, '""')}"`;
}
