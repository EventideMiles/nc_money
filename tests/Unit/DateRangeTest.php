<?php

namespace OCA\Money\tests\Unit;

use DateTimeImmutable;
use InvalidArgumentException;

use OCA\Money\Utils\DateRange;

use PHPUnit\Framework\TestCase;

class DateRangeTest extends TestCase {

  public function testValidRangePassesThroughUnchanged() {
    $today = $this->today('2026-12-22');

    $this->assertSame(
      ['2025-03-01', '2025-03-31'],
      DateRange::resolve('2025-03-01', '2025-03-31', $today)
    );
    $this->assertSame(
      ['2024-02-29', '2024-02-29'],
      DateRange::resolve('2024-02-29', '2024-02-29', $today)
    );
  }

  public function testSingleSidedDefaultsUseInjectedTodayYear() {
    $today = $this->today('2031-07-04');

    $this->assertSame(
      ['2031-01-01', '2031-05-20'],
      DateRange::resolve(null, '2031-05-20', $today)
    );
    $this->assertSame(
      ['2031-02-10', '2031-12-31'],
      DateRange::resolve('2031-02-10', null, $today)
    );
    $this->assertSame(
      ['2031-01-01', '2031-05-20'],
      DateRange::resolve('', '2031-05-20', $today)
    );
    $this->assertSame(
      ['2031-02-10', '2031-12-31'],
      DateRange::resolve('2031-02-10', '', $today)
    );
  }

  public function testBothMissingDefaultsToInjectedTodayYear() {
    $today = $this->today('2029-01-15');

    $this->assertSame(
      ['2029-01-01', '2029-12-31'],
      DateRange::resolve(null, null, $today)
    );
    $this->assertSame(
      ['2029-01-01', '2029-12-31'],
      DateRange::resolve('', '', $today)
    );
  }

  public function testDefaultsToCurrentYearWhenTodayIsOmitted() {
    $year = (new DateTimeImmutable('now'))->format('Y');

    $this->assertSame(
      [$year . '-01-01', $year . '-12-31'],
      DateRange::resolve(null, null)
    );
  }

  public function testRejectsInvalidCalendarDatesAndFormats() {
    $today = $this->today('2026-12-22');
    $invalids = [
      ['2026-02-30', '2026-12-31'],
      ['2025-02-29', '2026-12-31'],
      ['2026-01-01', '2026-02-30'],
      ['garbage', '2026-12-31'],
      ['2026-01-01', 'not-a-date'],
      ['2026-1-01', '2026-12-31'],
      ['2026-01-01T00:00:00', '2026-12-31'],
      [' 2026-01-01', '2026-12-31'],
      [' ', '2026-12-31'],
      ['2026-01-01', ' ']
    ];

    foreach ($invalids as [$from, $to]) {
      $this->assertRejects($from, $to, $today);
    }
  }

  public function testRejectsNonStringBounds() {
    $today = $this->today('2026-12-22');

    $this->assertRejects(['2026-01-01'], '2026-12-31', $today);
    $this->assertRejects('2026-01-01', ['2026-12-31'], $today);
    $this->assertRejects(20260101, '2026-12-31', $today);
    $this->assertRejects('2026-01-01', 20261231, $today);
    $this->assertRejects(['from' => '2026-01-01'], null, $today);
    $this->assertRejects(true, false, $today);
  }

  public function testRejectsInvertedRange() {
    $today = $this->today('2026-12-22');

    $this->assertRejects('2026-12-31', '2026-01-01', $today);
    $this->assertRejects('2025-01-01', '2024-12-31', $today);
  }

  /**
   * @param mixed $from
   * @param mixed $to
   */
  private function assertRejects($from, $to, DateTimeImmutable $today): void {
    try {
      DateRange::resolve($from, $to, $today);
      $this->fail('Expected InvalidArgumentException');
    } catch (InvalidArgumentException $e) {
      $this->assertSame(DateRange::INVALID_MESSAGE, $e->getMessage());
    }
  }

  private function today(string $date): DateTimeImmutable {
    return new DateTimeImmutable($date);
  }

}
