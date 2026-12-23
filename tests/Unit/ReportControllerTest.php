<?php

namespace OCA\Money\tests\Unit;

use OCA\Money\Controller\ReportController;
use OCA\Money\Service\BookService;
use OCA\Money\Service\NotFoundException;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\DataResponse;
use OCP\IDBConnection;
use OCP\IRequest;

use PHPUnit\Framework\TestCase;

class ReportControllerTest extends TestCase {

  public function testOwnershipNotFoundReturns404WithoutQueryingLedger() {
    $request = $this->createMock(IRequest::class);
    $db = $this->createMock(IDBConnection::class);
    $db->expects($this->never())->method('getQueryBuilder');

    $bookService = $this->createMock(BookService::class);
    $bookService->expects($this->once())
      ->method('find')
      ->with(42, 'user-1')
      ->willThrowException(new NotFoundException('Book not found'));

    $controller = new ReportController(
      'money',
      $request,
      $db,
      'user-1',
      $bookService
    );
    $response = $controller->getLedgerCsv(42);

    $this->assertInstanceOf(DataResponse::class, $response);
    $this->assertSame(Http::STATUS_NOT_FOUND, $response->getStatus());
    $this->assertSame(['message' => 'Book not found'], $response->getData());
  }

  public function testInvalidDateRangeReturns400WithoutQueryingLedger() {
    $request = $this->createMock(IRequest::class);
    $db = $this->createMock(IDBConnection::class);
    $db->expects($this->never())->method('getQueryBuilder');

    $bookService = $this->createMock(BookService::class);
    $bookService->expects($this->once())
      ->method('find')
      ->with(42, 'user-1')
      ->willReturn(null);

    $controller = new ReportController(
      'money',
      $request,
      $db,
      'user-1',
      $bookService
    );
    $response = $controller->getLedgerCsv(42, '2026-02-30', '2026-12-31');

    $this->assertInstanceOf(DataResponse::class, $response);
    $this->assertSame(Http::STATUS_BAD_REQUEST, $response->getStatus());
    $this->assertSame(
      ['message' => 'Invalid date range: "from" and "to" must be valid Y-m-d dates with from <= to'],
      $response->getData()
    );
  }

}
