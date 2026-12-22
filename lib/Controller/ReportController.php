<?php

namespace OCA\Money\Controller;

use DateTimeImmutable;
use OCP\IRequest;
use OCP\IDBConnection;

use OCA\Money\Controller\MoneyController;
use OCA\Money\Service\BookService;
use OCA\Money\Service\NotFoundException;
use OCA\Money\Utils\LedgerCsv;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\DataDownloadResponse;
use OCP\AppFramework\Http\DataResponse;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;

class ReportController extends MoneyController {

  private BookService $bookService;

  public function __construct(string $AppName, IRequest $request, IDBConnection $db, $UserId, BookService $bookService) {
    parent::__construct($AppName, $request, $db, $UserId);

    $this->bookService = $bookService;
  }

  /**
   * @param int $id
   * @param string|null $from
   * @param string|null $to
   */
  #[NoAdminRequired]
  public function getLedgerCsv($id, $from = null, $to = null) {
    try {
      $this->bookService->find($id, $this->userId);
    } catch (NotFoundException $e) {
      return new DataResponse(['message' => $e->getMessage()], Http::STATUS_NOT_FOUND);
    }

    $dateRange = $this->resolveDateRange($from, $to);
    if ($dateRange === null) {
      return new DataResponse(
        ['message' => 'Invalid date range: "from" and "to" must be valid Y-m-d dates with from <= to'],
        Http::STATUS_BAD_REQUEST
      );
    }

    [$fromDate, $toDate] = $dateRange;

    $qb = $this->createLedgerQuery($id, $fromDate, $toDate);
    $result = $qb->executeQuery();
    $rows = $result->fetchAll();
    $result->closeCursor();

    $filename = 'money-ledger-book-' . $id . '-' . $fromDate . '-' . $toDate . '.csv';

    return new DataDownloadResponse(
      LedgerCsv::build($rows),
      $filename,
      'text/csv'
    );
  }

  /**
   * @param int $bookId
   * @param string $from
   * @param string $to
   */
  private function createLedgerQuery($bookId, string $from, string $to) {
    $qb = $this->db->getQueryBuilder();

    $qb->select('c.date')
      ->selectAlias('c.description', 'tx_description')
      ->selectAlias('b.description', 'split_description')
      ->selectAlias('a.name', 'account_name')
      ->selectAlias('a.type', 'account_type')
      ->selectAlias('a.extra_data', 'account_extra_data')
      ->selectAlias('b.value', 'value')
      ->selectAlias('b.transaction_id', 'transaction_id')
      ->from('money_transactions', 'c')
      ->innerJoin('c', 'money_splits', 'b', 'b.transaction_id = c.id AND b.user_id = :user_id')
      ->innerJoin('b', 'money_accounts', 'a', 'a.id = b.dest_account_id')
      ->where('a.book_id = :book_id')
      ->andWhere('a.user_id = :user_id')
      ->andWhere('c.user_id = :user_id')
      ->andWhere('c.date >= :from_date')
      ->andWhere('c.date <= :to_date')
      ->orderBy('c.date', 'ASC')
      ->addOrderBy('c.timestamp_added', 'ASC')
      ->addOrderBy('c.id', 'ASC')
      ->addOrderBy('b.id', 'ASC')
      ->setParameter('user_id', $this->userId)
      ->setParameter('book_id', $bookId)
      ->setParameter('from_date', $from)
      ->setParameter('to_date', $to);

    return $qb;
  }

  /**
   * @param mixed $from
   * @param mixed $to
   * @return array{0: string, 1: string}|null
   */
  private function resolveDateRange($from, $to) {
    $year = (new DateTimeImmutable('now'))->format('Y');

    if ($from === null || $from === '') {
      $from = $year . '-01-01';
    }
    if ($to === null || $to === '') {
      $to = $year . '-12-31';
    }

    if (!is_string($from) || !is_string($to)) {
      return null;
    }

    if (!$this->isValidIsoDate($from) || !$this->isValidIsoDate($to) || $from > $to) {
      return null;
    }

    return [$from, $to];
  }

  private function isValidIsoDate(string $value): bool {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
      return false;
    }

    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

    return $date !== false && $date->format('Y-m-d') === $value;
  }

}
