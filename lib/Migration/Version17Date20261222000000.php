<?php

declare(strict_types=1);

namespace OCA\Money\Migration;

use Closure;
use Doctrine\DBAL\Types\Type;
use OCP\DB\ISchemaWrapper;
use OCP\DB\Schema\IColumn;
use OCP\DB\Types;
use OCP\Migration\IOutput;
use OCP\Migration\SimpleMigrationStep;

/**
 * Store money_splits.value as DECIMAL(19,4) and money_splits.convert_rate as
 * DECIMAL(19,6), replacing the original floating-point columns. The database
 * converts existing DOUBLE values to the new scale, rounding to 4/6 decimals.
 */
class Version17Date20261222000000 extends SimpleMigrationStep {

  /**
   * @param IOutput $output
   * @param Closure $schemaClosure The `\Closure` returns a `ISchemaWrapper`
   * @param array $options
   * @return null|ISchemaWrapper
   */
  public function changeSchema(IOutput $output, Closure $schemaClosure, array $options): ?ISchemaWrapper {
    $schema = $schemaClosure();

    $splitsTable = $schema->getTable('money_splits');

    $this->changeDecimalColumn($splitsTable, 'value', 4, '0.0000');
    $this->changeDecimalColumn($splitsTable, 'convert_rate', 6, '1.000000');

    return $schema;
  }

  /**
   * On Nextcloud 35 the schema wrapper exposes OCP\DB\Schema\IColumn with
   * typed setters (the Version14/Version16 pattern). On Nextcloud <= 34
   * getColumn() returns a Doctrine DBAL Column and changing its type requires
   * Doctrine changeColumn() with a Doctrine Type instance.
   */
  private function changeDecimalColumn($splitsTable, string $name, int $scale, string $default): void {
    $column = $splitsTable->getColumn($name);

    if ($column instanceof IColumn) {
      $column->setType(Types::DECIMAL);
      $column->setPrecision(19);
      $column->setScale($scale);
      $column->setNotnull(true);
      $column->setDefault($default);
      return;
    }

    $splitsTable->changeColumn($name, [
      'type' => Type::getType(Types::DECIMAL),
      'precision' => 19,
      'scale' => $scale,
      'notnull' => true,
      'default' => $default
    ]);
  }

}
