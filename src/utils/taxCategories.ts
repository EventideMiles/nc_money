import { translate as t } from '@nextcloud/l10n';

export type TaxCategorySection =
  | 'income'
  | 'expense'
  | 'excluded'
  | 'balance_sheet';

export type TaxCategory = {
  id: string;
  label: string;
  section: TaxCategorySection;
};

/**
 * Schedule C (Form 1040) categories, verified against the 2025 and 2026 IRS
 * form line numbers:
 * - Income: line 1 gross receipts / sales, line 2 returns and allowances,
 *   line 6 other income.
 * - Line 16 interest splits into 16a/16b/16c; line 20 rent or lease splits
 *   into 20a/20b; line 24 travel and meals splits into 24a travel and
 *   24b deductible meals; line 27b is other expenses.
 *
 * The `schc_<nn>` ids for two-digit line numbers are also the fallback keys
 * for account names prefixed with a line number (e.g. "18 Office expenses").
 */
export const TAX_CATEGORIES: Array<TaxCategory> = [
  {
    id: 'schc_01',
    label: t('money', 'Line 1: Gross receipts or sales'),
    section: 'income'
  },
  {
    id: 'schc_02',
    label: t('money', 'Line 2: Returns and allowances'),
    section: 'income'
  },
  {
    id: 'schc_06',
    label: t('money', 'Line 6: Other income'),
    section: 'income'
  },
  {
    id: 'schc_08',
    label: t('money', 'Line 8: Advertising'),
    section: 'expense'
  },
  {
    id: 'schc_09',
    label: t('money', 'Line 9: Car and truck expenses'),
    section: 'expense'
  },
  {
    id: 'schc_10',
    label: t('money', 'Line 10: Commissions and fees'),
    section: 'expense'
  },
  {
    id: 'schc_11',
    label: t('money', 'Line 11: Contract labor'),
    section: 'expense'
  },
  {
    id: 'schc_13',
    label: t(
      'money',
      'Line 13: Depreciation and section 179 expense deduction'
    ),
    section: 'expense'
  },
  {
    id: 'schc_15',
    label: t('money', 'Line 15: Insurance (other than health)'),
    section: 'expense'
  },
  {
    id: 'schc_16',
    label: t('money', 'Line 16: Interest (16a-16c)'),
    section: 'expense'
  },
  {
    id: 'schc_17',
    label: t('money', 'Line 17: Legal and professional services'),
    section: 'expense'
  },
  {
    id: 'schc_18',
    label: t('money', 'Line 18: Office expense'),
    section: 'expense'
  },
  {
    id: 'schc_20',
    label: t('money', 'Line 20: Rent or lease (20a-20b)'),
    section: 'expense'
  },
  {
    id: 'schc_21',
    label: t('money', 'Line 21: Repairs and maintenance'),
    section: 'expense'
  },
  {
    id: 'schc_22',
    label: t('money', 'Line 22: Supplies'),
    section: 'expense'
  },
  {
    id: 'schc_23',
    label: t('money', 'Line 23: Taxes and licenses'),
    section: 'expense'
  },
  {
    id: 'schc_24',
    label: t('money', 'Line 24a: Travel'),
    section: 'expense'
  },
  {
    id: 'schc_24b',
    label: t('money', 'Line 24b: Deductible meals'),
    section: 'expense'
  },
  {
    id: 'schc_25',
    label: t('money', 'Line 25: Utilities'),
    section: 'expense'
  },
  {
    id: 'schc_26',
    label: t('money', 'Line 26: Wages'),
    section: 'expense'
  },
  {
    id: 'schc_27',
    label: t('money', 'Line 27b: Other expenses'),
    section: 'expense'
  },
  {
    id: 'schc_30',
    label: t('money', 'Line 30: Expenses for business use of home'),
    section: 'expense'
  },
  {
    id: 'excluded_member_capital',
    label: t('money', 'Excluded: Owner draws / member capital'),
    section: 'excluded'
  },
  {
    id: 'excluded_est_tax_fed',
    label: t('money', 'Excluded: Estimated tax payments (Federal)'),
    section: 'excluded'
  },
  {
    id: 'excluded_est_tax_state',
    label: t('money', 'Excluded: Estimated tax payments (State)'),
    section: 'excluded'
  },
  {
    id: 'excluded_sales_tax_payable',
    label: t('money', 'Excluded: Sales tax payable'),
    section: 'excluded'
  },
  {
    id: 'balance_sheet_only',
    label: t('money', 'Balance sheet only'),
    section: 'balance_sheet'
  }
];

export function getTaxCategory(
  id: string | undefined
): TaxCategory | undefined {
  if (!id) return undefined;
  return TAX_CATEGORIES.find((category) => category.id === id);
}
