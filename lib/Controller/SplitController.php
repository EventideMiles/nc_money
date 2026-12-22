<?php

namespace OCA\Money\Controller;

use InvalidArgumentException;
use OCP\IRequest;
use OCP\IDBConnection;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\DataResponse;

use OCA\Money\Controller\MoneyController;
use OCA\Money\Service\SplitService;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;

class SplitController extends MoneyController {

  private SplitService $splitService;

  public function __construct(string $AppName, IRequest $request, IDBConnection $db, $UserId, SplitService $splitService) {
    parent::__construct($AppName, $request, $db, $UserId);

    $this->splitService = $splitService;
  }

  /**
   * @param int $transactionId
   */
  #[NoAdminRequired]
  public function getSplitsForTransaction($transactionId) {
    return $this->splitService->findSplitsOfTransaction($transactionId, $this->userId);
  }

  /**
   * @param int $id
   * @param int $transactionId
   * @param int $destAccountId
   * @param float $value
   * @param float $convertRate
   */
  #[NoAdminRequired]
  public function updateSplit($id, $transactionId, $destAccountId, $value, $convertRate, $description) {
    try {
      return $this->handleNotFound(function() use ($id, $transactionId, $destAccountId, $value, $convertRate, $description) {
        return $this->splitService->update($id, $transactionId, $destAccountId, $value, $convertRate, $description, $this->userId);
      });
    } catch (InvalidArgumentException $e) {
      return new DataResponse(['message' => $e->getMessage()], Http::STATUS_BAD_REQUEST);
    }
  }

  /**
   * @param int $transactionId
   * @param int $destAccountId
   * @param float $value
   * @param float $convertRate
   */
  #[NoAdminRequired]
  public function addSplit($transactionId, $destAccountId, $value, $convertRate, $description) {
    try {
      return $this->handleNotFound(function() use ($transactionId, $destAccountId, $value, $convertRate, $description) {
        return $this->splitService->create($transactionId, $destAccountId, $value, $convertRate, $description, $this->userId);
      });
    } catch (InvalidArgumentException $e) {
      return new DataResponse(['message' => $e->getMessage()], Http::STATUS_BAD_REQUEST);
    }
  }

  /**
   * @param int $id
   */
  #[NoAdminRequired]
  public function deleteSplit($id) {
    return $this->handleNotFound(function() use ($id) {
      return $this->splitService->delete($id, $this->userId);
    });
  }


}
