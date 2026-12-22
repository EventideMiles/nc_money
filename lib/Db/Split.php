<?php

namespace OCA\Money\Db;

use JsonSerializable;

use OCP\AppFramework\Db\Entity;
use OCP\DB\Types;

/**
 * @method int getTransactionId()
 * @method void setTransactionId(int $transactionId)
 * @method int getDestAccountId()
 * @method void setDestAccountId(int $destAccountId)
 * @method string getValue()
 * @method void setValue(string $value)
 * @method string getConvertRate()
 * @method void setConvertRate(string $convertRate)
 * @method string getDescription()
 * @method void setDescription(string $description)
 * @method string getUserId()
 * @method void setUserId(string $userId)
 */
class Split extends Entity implements JsonSerializable {

  protected $transactionId;
  protected $destAccountId;
  protected $value;
  protected $convertRate;
  protected $description;
  protected $userId;

  public function __construct() {
    $this->addType('transactionId', 'integer');
    $this->addType('destAccountId', 'integer');
    $this->addType('value', Types::DECIMAL);
    $this->addType('convertRate', Types::DECIMAL);
  }

  public function jsonSerialize(): array {
    return [
      'id' => $this->id,
      'transactionId' => $this->transactionId,
      'destAccountId' => $this->destAccountId,
      // JSON number transport boundary (amounts are exact DECIMAL strings
      // inside PHP/DB; the API shape stays numeric for frontend consumers).
      'value' => (float) $this->value,
      'convertRate' => (float) $this->convertRate,
      'description' => $this->description
    ];
  }

}

?>
