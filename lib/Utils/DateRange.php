<?php

declare(strict_types=1);

namespace OCA\Money\Utils;

use DateTimeImmutable;
use InvalidArgumentException;

/**
 * Pure resolver for the ledger export's `from`/`to` date range.
 *
 * Missing or empty bounds default to the current year (or the injected
 * `$today` so tests can pin the year). Dates must round-trip strictly as
 * Y-m-d and `from <= to`; invalid input raises InvalidArgumentException so
 * the controller can map it to a 400 DataResponse.
 */
class DateRange {

  public const INVALID_MESSAGE =
    'Invalid date range: "from" and "to" must be valid Y-m-d dates with from <= to';

  /**
   * @param mixed $from
   * @param mixed $to
   * @return array{0: string, 1: string}
   * @throws InvalidArgumentException
   */
  public static function resolve($from, $to, ?DateTimeImmutable $today = null): array {
    $year = ($today ?? new DateTimeImmutable('now'))->format('Y');

    if ($from === null || $from === '') {
      $from = $year . '-01-01';
    }
    if ($to === null || $to === '') {
      $to = $year . '-12-31';
    }

    if (!is_string($from) || !is_string($to)) {
      throw new InvalidArgumentException(self::INVALID_MESSAGE);
    }

    if (!self::isValidIsoDate($from) || !self::isValidIsoDate($to) || $from > $to) {
      throw new InvalidArgumentException(self::INVALID_MESSAGE);
    }

    return [$from, $to];
  }

  private static function isValidIsoDate(string $value): bool {
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
      return false;
    }

    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

    return $date !== false && $date->format('Y-m-d') === $value;
  }

}
