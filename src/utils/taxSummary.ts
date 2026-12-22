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

export type TaxSummary = {
  bookId: number;
  year: number;
  incomeLines: Array<TaxSummaryCategory>;
  expenseLines: Array<TaxSummaryCategory>;
  excluded: Array<TaxSummaryCategory>;
  balanceSheet: Array<TaxSummaryCategory>;
  uncategorized: Array<TaxSummaryCategory>;
  incomeTotal: number;
  expenseTotal: number;
  netProfit: number;
};

type AccountClassification = {
  category: TaxCategory | undefined;
  uncategorized: boolean;
};

function getYearlyValue(account: Account, year: number): number {
  const yearStats = account.stats?.[year] ?? {};
  return Object.values(yearStats).reduce(
    (total, monthStats) => total + (monthStats?.value ?? 0),
    0
  );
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
 * Pure Schedule C summarizer.
 *
 * Per-account yearly values are the sum of the server-computed monthly stats
 * values for the year, matching accountStore.getSummary({ year }): income
 * splits accumulate negative and expense splits positive. Net profit is
 * `-(sum income) - (sum expenses)`; excluded and balance-sheet accounts never
 * enter the profit totals.
 */
export function summarizeTaxCategories(
  accounts: Array<Account>,
  bookId: number,
  year: number
): TaxSummary {
  const grouped = new Map<string, TaxSummaryCategory>();
  const uncategorizedAccounts: Array<TaxSummaryAccount> = [];
  let incomeTotal = 0;
  let expenseTotal = 0;

  for (const account of accounts) {
    if (account.bookId !== bookId) continue;

    const value = getYearlyValue(account, year);
    if (value === 0) continue;

    const summaryAccount: TaxSummaryAccount = {
      id: account.id,
      name: account.name,
      value
    };
    const { category, uncategorized } = classifyAccount(account);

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

  return {
    bookId,
    year,
    incomeLines,
    expenseLines,
    excluded,
    balanceSheet,
    uncategorized,
    incomeTotal,
    expenseTotal,
    netProfit: 0 - incomeTotal - expenseTotal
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
    rows.map((row) => row.map(escapeCsvField).join(',')).join('\n') +
    '\n'
  );
}

function escapeCsvField(field: string): string {
  if (!/[",\r\n]/.test(field)) return field;
  return `"${field.replace(/"/g, '""')}"`;
}
