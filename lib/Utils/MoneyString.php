<?php

declare(strict_types=1);

namespace OCA\Money\Utils;

use InvalidArgumentException;

/**
 * Fixed-point money string helpers.
 *
 * Money values are stored in DECIMAL(19, scale) columns and passed through
 * PHP as floats at the API boundary (docblock @param float casting). These
 * helpers recover/emit the exact decimal string representation without
 * bcmath: sprintf('%.NF') for write normalization and pure string rounding
 * for display/export formatting.
 */
class MoneyString {

  /**
   * Normalize an incoming float to a fixed-scale decimal string.
   *
   * The column is DECIMAL(19, scale), so the integer part has 19 - scale
   * digits; values with |v| >= 10^(19 - scale) cannot be stored exactly and
   * are rejected instead of being silently truncated/overflowed by the DB.
   * For the value column (scale 4) this is the documented |v| < 10^15 limit.
   * Negative zero is normalized to positive zero.
   *
   * @throws InvalidArgumentException when the value is not finite or is out
   *         of the DECIMAL(19, scale) column range
   */
  public static function normalize(float $value, int $scale): string {
    if ($scale < 0 || $scale > 18) {
      throw new InvalidArgumentException('Unsupported decimal scale: ' . $scale);
    }

    if (!is_finite($value)) {
      throw new InvalidArgumentException('Value must be a finite number');
    }

    /** @var int|float $limit */
    $limit = 10 ** (19 - $scale);
    if (abs($value) >= $limit) {
      throw new InvalidArgumentException(
        'Value is out of range for DECIMAL(19,' . $scale . ')'
      );
    }

    $format = '%.' . $scale . 'F';
    $formatted = sprintf($format, $value);
    $zero = sprintf($format, 0.0);

    if ($formatted === '-' . $zero) {
      return $zero;
    }

    return $formatted;
  }

  /**
   * Round a fixed-point decimal string to 2 decimal places, half away from
   * zero.
   *
   * Operates on the decimal string itself (no float conversion) so values
   * read from a DECIMAL column are formatted exactly. A result of zero is
   * returned without a sign.
   *
   * @throws InvalidArgumentException when $decimal is not a plain decimal
   *         string
   */
  public static function format2dp(string $decimal): string {
    $value = trim($decimal);
    if (!preg_match('/^([+-]?)(\d+)(?:\.(\d+))?$/', $value, $matches)) {
      throw new InvalidArgumentException('Invalid decimal value: ' . $decimal);
    }

    $negative = $matches[1] === '-';
    $integerPart = $matches[2];
    $fractionPart = $matches[3] ?? '';

    // Pad to at least 3 fractional digits so the rounding digit (index 2) exists.
    $fractionPadded = str_pad($fractionPart, 3, '0', STR_PAD_RIGHT);
    $keptFraction = substr($fractionPadded, 0, 2);

    $digits = $integerPart . $keptFraction;
    if ($fractionPadded[2] >= '5') {
      $digits = self::incrementDigits($digits);
    }

    $integerResult = ltrim(substr($digits, 0, -2), '0');
    if ($integerResult === '') {
      $integerResult = '0';
    }
    $fractionResult = substr($digits, -2);

    $isZero = $integerResult === '0' && $fractionResult === '00';

    return ($negative && !$isZero ? '-' : '')
      . $integerResult . '.' . $fractionResult;
  }

  /**
   * Add one to a non-empty decimal digit string, preserving its width unless
   * a carry grows it (e.g. '999' -> '1000').
   */
  private static function incrementDigits(string $digits): string {
    $result = '';
    $carry = true;

    for ($i = strlen($digits) - 1; $i >= 0; $i--) {
      $digit = $digits[$i];

      if (!$carry) {
        $result = $digit . $result;
      } elseif ($digit === '9') {
        $result = '0' . $result;
      } else {
        $result = (string) ((int) $digit + 1) . $result;
        $carry = false;
      }
    }

    return $carry ? '1' . $result : $result;
  }

}
