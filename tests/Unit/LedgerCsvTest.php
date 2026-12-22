<?php

namespace OCA\Money\tests\Unit;

use OCA\Money\Utils\LedgerCsv;

use PHPUnit\Framework\TestCase;

class LedgerCsvTest extends TestCase {

  public function testEmitsBomHeaderAndExactTwoDecimalAmounts() {
    $csv = LedgerCsv::build([
      $this->row([
        'date' => '2026-03-15',
        'tx_description' => 'Client invoice',
        'split_description' => 'Payment received',
        'account_name' => 'Business Checking',
        'account_type' => 0,
        'value' => '1234.5600',
        'transaction_id' => 7
      ]),
      $this->row([
        'date' => '2026-03-15',
        'tx_description' => 'Half-cent rounding',
        'split_description' => 'Fee',
        'account_name' => 'Bank Fees',
        'account_type' => 3,
        'value' => '-2.6750',
        'transaction_id' => 8
      ])
    ]);

    $this->assertStringStartsWith("\xEF\xBB\xBF", $csv);
    $lines = explode("\n", substr($csv, 3));
    $this->assertSame(
      'date,description,split_description,account,account_type,tax_category,value,counter_accounts,transaction_id',
      $lines[0]
    );
    $this->assertSame(
      '2026-03-15,Client invoice,Payment received,Business Checking,Asset,,1234.56,,7',
      $lines[1]
    );
    $this->assertSame(
      '2026-03-15,Half-cent rounding,Fee,Bank Fees,Expense,,-2.68,,8',
      $lines[2]
    );
    $this->assertSame('', $lines[3]);
  }

  public function testQuotesRfc4180FieldsWithCommasQuotesAndNewlines() {
    $csv = LedgerCsv::build([
      $this->row([
        'date' => '2026-01-02',
        'tx_description' => 'Vendor, "Joe"',
        'split_description' => "Line 1\nLine 2",
        'account_name' => 'Office Supplies',
        'account_type' => 3,
        'value' => '10.0000',
        'transaction_id' => 1
      ])
    ]);

    $lines = explode("\n", substr($csv, 3));
    $this->assertSame(
      '2026-01-02,"Vendor, ""Joe""","Line 1',
      $lines[1]
    );
    $this->assertSame(
      'Line 2",Office Supplies,Expense,,10.00,,1',
      $lines[2]
    );
  }

  public function testCounterAccountNamesJoinOtherSplitsOfSameTransaction() {
    $csv = LedgerCsv::build([
      $this->row([
        'date' => '2026-04-01',
        'tx_description' => 'Groceries',
        'split_description' => '',
        'account_name' => 'Checking',
        'account_type' => 0,
        'value' => '-50.0000',
        'transaction_id' => 42
      ]),
      $this->row([
        'date' => '2026-04-01',
        'tx_description' => 'Groceries',
        'split_description' => '',
        'account_name' => 'Food',
        'account_type' => 3,
        'value' => '30.0000',
        'transaction_id' => 42
      ]),
      $this->row([
        'date' => '2026-04-01',
        'tx_description' => 'Groceries',
        'split_description' => '',
        'account_name' => 'Household',
        'account_type' => 3,
        'value' => '20.0000',
        'transaction_id' => 42
      ])
    ]);

    $lines = explode("\n", substr($csv, 3));
    $this->assertSame(
      '2026-04-01,Groceries,,Checking,Asset,,-50.00,Food; Household,42',
      $lines[1]
    );
    $this->assertSame(
      '2026-04-01,Groceries,,Food,Expense,,30.00,Checking; Household,42',
      $lines[2]
    );
    $this->assertSame(
      '2026-04-01,Groceries,,Household,Expense,,20.00,Checking; Food,42',
      $lines[3]
    );
  }

  public function testEmitsAllAccountTypeLabels() {
    $rows = [];
    $expected = ['Asset', 'Liability', 'Income', 'Expense'];
    foreach ($expected as $type => $label) {
      $rows[] = $this->row([
        'date' => '2026-01-01',
        'tx_description' => 'Type ' . $type,
        'split_description' => '',
        'account_name' => 'Account ' . $type,
        'account_type' => $type,
        'value' => '0.0000',
        'transaction_id' => $type + 1
      ]);
    }

    $lines = explode("\n", substr(LedgerCsv::build($rows), 3));
    foreach ($expected as $type => $label) {
      $this->assertSame(
        '2026-01-01,Type ' . $type . ',,Account ' . $type . ',' . $label . ',,0.00,,' . ($type + 1),
        $lines[$type + 1]
      );
    }
  }

  public function testNullDescriptionsBecomeEmptyFields() {
    $csv = LedgerCsv::build([
      $this->row([
        'date' => '2026-05-05',
        'tx_description' => null,
        'split_description' => null,
        'account_name' => 'Checking',
        'account_type' => 0,
        'value' => '-0.0050',
        'transaction_id' => 3
      ])
    ]);

    $lines = explode("\n", substr($csv, 3));
    $this->assertSame('2026-05-05,,,Checking,Asset,,-0.01,,3', $lines[1]);
  }

  public function testNeutralizesSpreadsheetFormulaTextFieldsButNotNumericValue() {
    $csv = LedgerCsv::build([
      $this->row([
        'date' => '2026-01-01',
        'tx_description' => '=HYPERLINK("http://evil","click")',
        'split_description' => '+2+2',
        'account_name' => '@SUM(A1:A9)',
        'account_type' => 3,
        'value' => '-10.0000',
        'transaction_id' => 1
      ]),
      $this->row([
        'date' => '2026-01-02',
        'tx_description' => 'Whitespace lead',
        'split_description' => ' =1+1',
        'account_name' => 'Checking',
        'account_type' => 0,
        'value' => '25.5000',
        'transaction_id' => 2
      ]),
      $this->row([
        'date' => '2026-01-03',
        'tx_description' => 'Tab led',
        'split_description' => "\tcmd=1",
        'account_name' => 'Checking',
        'account_type' => 0,
        'value' => '1.0000',
        'transaction_id' => 3
      ]),
      $this->row([
        'date' => '2026-01-04',
        'tx_description' => 'Counter account',
        'split_description' => '',
        'account_name' => 'Checking',
        'account_type' => 0,
        'value' => '2.0000',
        'transaction_id' => 4
      ]),
      $this->row([
        'date' => '2026-01-04',
        'tx_description' => 'Counter account',
        'split_description' => '',
        'account_name' => ' =SUM(A1:A9)',
        'account_type' => 3,
        'value' => '3.0000',
        'transaction_id' => 4
      ])
    ]);

    $lines = explode("\n", substr($csv, 3));
    $this->assertSame(
      '2026-01-01,"\'=HYPERLINK(""http://evil"",""click"")",\'+2+2,\'@SUM(A1:A9),Expense,,-10.00,,1',
      $lines[1]
    );
    $this->assertSame(
      '2026-01-02,Whitespace lead,\' =1+1,Checking,Asset,,25.50,,2',
      $lines[2]
    );
    $this->assertSame(
      "2026-01-03,Tab led,'\tcmd=1,Checking,Asset,,1.00,,3",
      $lines[3]
    );
    $this->assertSame(
      '2026-01-04,Counter account,,Checking,Asset,,2.00,\' =SUM(A1:A9),4',
      $lines[4]
    );
    $this->assertSame(
      '2026-01-04,Counter account,,\' =SUM(A1:A9),Expense,,3.00,Checking,4',
      $lines[5]
    );
  }

  public function testEmitsTaxCategoryFromAccountExtraDataOrEmptyWhenAbsentOrInvalid() {
    $csv = LedgerCsv::build([
      $this->row([
        'date' => '2026-01-01',
        'account_name' => 'Client revenue',
        'account_type' => 2,
        'account_extra_data' => '{"taxCategory":"schc_01"}',
        'value' => '-100.0000',
        'transaction_id' => 1
      ]),
      $this->row([
        'date' => '2026-01-02',
        'account_name' => 'Checking',
        'account_type' => 0,
        'account_extra_data' => '{"csvImport":{"dateColumn":"Date"}}',
        'value' => '100.0000',
        'transaction_id' => 2
      ]),
      $this->row([
        'date' => '2026-01-03',
        'account_name' => 'Malformed',
        'account_type' => 3,
        'account_extra_data' => '{not-json',
        'value' => '1.0000',
        'transaction_id' => 3
      ]),
      $this->row([
        'date' => '2026-01-04',
        'account_name' => 'Non-string',
        'account_type' => 3,
        'account_extra_data' => '{"taxCategory":123}',
        'value' => '2.0000',
        'transaction_id' => 4
      ]),
      $this->row([
        'date' => '2026-01-05',
        'account_name' => 'Top-level list',
        'account_type' => 3,
        'account_extra_data' => '["schc_01"]',
        'value' => '3.0000',
        'transaction_id' => 5
      ]),
      $this->row([
        'date' => '2026-01-06',
        'account_name' => 'Null extra data',
        'account_type' => 3,
        'account_extra_data' => null,
        'value' => '4.0000',
        'transaction_id' => 6
      ]),
      $this->row([
        'date' => '2026-01-07',
        'account_name' => 'Unknown category',
        'account_type' => 3,
        'account_extra_data' => '{"taxCategory":"not_a_real_category"}',
        'value' => '5.0000',
        'transaction_id' => 7
      ]),
      $this->row([
        'date' => '2026-01-08',
        'account_name' => 'Home office',
        'account_type' => 3,
        'account_extra_data' => '{"taxCategory":"schc_30"}',
        'value' => '6.0000',
        'transaction_id' => 8
      ])
    ]);

    $lines = explode("\n", substr($csv, 3));
    $this->assertSame(
      '2026-01-01,,,Client revenue,Income,schc_01,-100.00,,1',
      $lines[1]
    );
    $this->assertSame(
      '2026-01-02,,,Checking,Asset,,100.00,,2',
      $lines[2]
    );
    $this->assertSame(
      '2026-01-03,,,Malformed,Expense,,1.00,,3',
      $lines[3]
    );
    $this->assertSame(
      '2026-01-04,,,Non-string,Expense,,2.00,,4',
      $lines[4]
    );
    $this->assertSame(
      '2026-01-05,,,Top-level list,Expense,,3.00,,5',
      $lines[5]
    );
    $this->assertSame(
      '2026-01-06,,,Null extra data,Expense,,4.00,,6',
      $lines[6]
    );
    $this->assertSame(
      '2026-01-07,,,Unknown category,Expense,,5.00,,7',
      $lines[7]
    );
    $this->assertSame(
      '2026-01-08,,,Home office,Expense,schc_30,6.00,,8',
      $lines[8]
    );
  }

  public function testEmitsEmptyTaxCategoryForFormulaLikeUnknownValue() {
    $csv = LedgerCsv::build([
      $this->row([
        'date' => '2026-01-01',
        'account_name' => 'Account',
        'account_type' => 2,
        'account_extra_data' => '{"taxCategory":"=1+1"}',
        'value' => '10.0000',
        'transaction_id' => 5
      ])
    ]);

    $lines = explode("\n", substr($csv, 3));
    $this->assertSame(
      '2026-01-01,,,Account,Income,,10.00,,5',
      $lines[1]
    );
  }

  /**
   * @param array<string, mixed> $overrides
   * @return array<string, mixed>
   */
  private function row(array $overrides): array {
    return array_merge([
      'date' => '2026-01-01',
      'tx_description' => '',
      'split_description' => '',
      'account_name' => 'Account',
      'account_type' => 0,
      'account_extra_data' => null,
      'value' => '0.0000',
      'transaction_id' => 1
    ], $overrides);
  }

}
