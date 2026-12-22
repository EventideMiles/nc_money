<?php

declare(strict_types=1);

namespace OCA\Money\Utils;

/**
 * Pure formatter for the per-split ledger CSV export.
 *
 * Amounts are taken from the raw DECIMAL string selected from the database
 * and rounded with MoneyString::format2dp(); no float conversion happens on
 * this path.
 */
class LedgerCsv {

  public const HEADER = [
    'date',
    'description',
    'split_description',
    'account',
    'account_type',
    'tax_category',
    'value',
    'counter_accounts',
    'transaction_id'
  ];

  private const ACCOUNT_TYPE_LABELS = [
    0 => 'Asset',
    1 => 'Liability',
    2 => 'Income',
    3 => 'Expense'
  ];

  /** Keep in sync with TAX_CATEGORIES in src/utils/taxCategories.ts. */
  private const TAX_CATEGORY_IDS = [
    'schc_01',
    'schc_02',
    'schc_06',
    'schc_08',
    'schc_09',
    'schc_10',
    'schc_11',
    'schc_13',
    'schc_15',
    'schc_16',
    'schc_17',
    'schc_18',
    'schc_20',
    'schc_21',
    'schc_22',
    'schc_23',
    'schc_24',
    'schc_24b',
    'schc_25',
    'schc_26',
    'schc_27',
    'schc_30',
    'excluded_member_capital',
    'excluded_est_tax_fed',
    'excluded_est_tax_state',
    'excluded_sales_tax_payable',
    'balance_sheet_only'
  ];

  // description, split_description, account, tax_category, counter_accounts;
  // the numeric value column (index 6) is exempt so a leading '-' is kept.
  private const FORMULA_NEUTRALIZED_COLUMNS = [1, 2, 3, 5, 7];

  /**
   * Build the complete CSV document (UTF-8 BOM + header + one row per split).
   *
   * Rows must carry: date, tx_description, split_description, account_name,
   * account_type, account_extra_data, value, transaction_id, in ledger order.
   *
   * @param array<int, array<string, mixed>> $rows
   */
  public static function build(array $rows): string {
    $rowsByTransaction = [];
    foreach ($rows as $row) {
      $rowsByTransaction[(string) $row['transaction_id']][] = $row;
    }

    $lines = [self::encodeRow(self::HEADER)];

    foreach ($rowsByTransaction as $transactionRows) {
      foreach ($transactionRows as $index => $row) {
        $counterAccountNames = [];
        foreach ($transactionRows as $otherIndex => $otherRow) {
          if ($otherIndex !== $index) {
            $counterAccountNames[] = (string) $otherRow['account_name'];
          }
        }

        $lines[] = self::encodeRow([
          (string) $row['date'],
          (string) ($row['tx_description'] ?? ''),
          (string) ($row['split_description'] ?? ''),
          (string) $row['account_name'],
          self::accountTypeLabel((int) $row['account_type']),
          self::taxCategory($row['account_extra_data'] ?? null),
          // $row['value'] is the raw DECIMAL column string: format the
          // decimal string directly, never via a float round-trip.
          MoneyString::format2dp((string) $row['value']),
          implode('; ', $counterAccountNames),
          (string) $row['transaction_id']
        ]);
      }
    }

    return "\xEF\xBB\xBF" . implode("\n", $lines) . "\n";
  }

  /**
   * @param array<int, string> $fields
   */
  private static function encodeRow(array $fields): string {
    $encoded = [];
    foreach ($fields as $index => $field) {
      $neutralize = in_array($index, self::FORMULA_NEUTRALIZED_COLUMNS, true);
      $encoded[] = self::encodeField($field, $neutralize);
    }

    return implode(',', $encoded);
  }

  private static function encodeField(string $field, bool $neutralizeFormula): string {
    if ($neutralizeFormula && preg_match('/^\s*[=+\-@\t\r]/', $field) === 1) {
      $field = "'" . $field;
    }

    if (strpbrk($field, ",\"\r\n") === false) {
      return $field;
    }

    return '"' . str_replace('"', '""', $field) . '"';
  }

  private static function accountTypeLabel(int $accountType): string {
    return self::ACCOUNT_TYPE_LABELS[$accountType] ?? 'Unknown';
  }

  /**
   * Extract the account's taxCategory from its opaque extraData JSON.
   * Missing, malformed, non-string or unknown values yield an empty column.
   *
   * @param mixed $extraData
   */
  private static function taxCategory($extraData): string {
    if (!is_string($extraData) || $extraData === '') {
      return '';
    }

    $decoded = json_decode($extraData, true);
    if (!is_array($decoded)) {
      return '';
    }

    $category = $decoded['taxCategory'] ?? null;

    return is_string($category) &&
      in_array($category, self::TAX_CATEGORY_IDS, true)
      ? $category
      : '';
  }

}
