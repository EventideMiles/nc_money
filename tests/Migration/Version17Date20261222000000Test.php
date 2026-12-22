<?php

namespace OCA\Money\tests\Migration;

include_once __DIR__ . '/AbstractMigrationTestCase.php';

class Version17Date20261222000000Test extends AbstractMigrationTestCase {

  public function testChangesSplitAmountColumnsToDecimal() {
    $this->migrationService->migrate('17Date20261222000000');
    $this->renewSchema();

    $table = $this->schema->getTable('money_splits');

    $valueColumn = $table->getColumn('value');
    $this->assertSame('decimal', $valueColumn->getType()->getName());
    $this->assertSame(19, $valueColumn->getPrecision());
    $this->assertSame(4, $valueColumn->getScale());

    $rateColumn = $table->getColumn('convert_rate');
    $this->assertSame('decimal', $rateColumn->getType()->getName());
    $this->assertSame(19, $rateColumn->getPrecision());
    $this->assertSame(6, $rateColumn->getScale());
  }

  public function testConvertsExistingFloatValues() {
    $this->insertSplit(0.10, 1.2);
    $this->insertSplit(2.675, 1.0);
    $this->insertSplit(-1234.56, 1.0);
    $this->insertSplit(3.33333333, 1.0);

    $this->migrationService->migrate('17Date20261222000000');
    $this->renewSchema();

    $qb = self::$db->getQueryBuilder();
    $qb->select('value', 'convert_rate')
      ->from('money_splits')
      ->orderBy('id', 'ASC');
    $result = $qb->executeQuery();
    $rows = $result->fetchAll();
    $result->closeCursor();

    $this->assertCount(4, $rows);

    $this->assertSame('0.1000', $rows[0]['value']);
    $this->assertSame('1.200000', $rows[0]['convert_rate']);
    $this->assertSame('2.6750', $rows[1]['value']);
    $this->assertSame('1.000000', $rows[1]['convert_rate']);
    $this->assertSame('-1234.5600', $rows[2]['value']);
    $this->assertSame('3.3333', $rows[3]['value']);
  }

  protected function getPreviousMigrationName(): ?string {
    return '16Date20250729211500';
  }

  private function insertSplit(float $value, float $convertRate): void {
    $qb = self::$db->getQueryBuilder();
    $qb->insert('money_splits')
      ->values([
        'transaction_id' => ':transactionId',
        'dest_account_id' => ':destAccountId',
        'value' => ':value',
        'convert_rate' => ':convertRate',
        'user_id' => ':userId'
      ])
      ->setParameters([
        'transactionId' => 1,
        'destAccountId' => 1,
        'value' => $value,
        'convertRate' => $convertRate,
        'userId' => 'testuser'
      ]);
    $qb->executeStatement();
  }

}
