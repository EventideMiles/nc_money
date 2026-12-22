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

  // description, split_description, account, counter_accounts; the numeric
  // value column (index 5) is exempt so a leading '-' is kept.
  private const FORMULA_NEUTRALIZED_COLUMNS = [1, 2, 3, 6];

  /**
   * Build the complete CSV document (UTF-8 BOM + header + one row per split).
   *
   * Rows must carry: date, tx_description, split_description, account_name,
   * account_type, value, transaction_id, in ledger order.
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

}
