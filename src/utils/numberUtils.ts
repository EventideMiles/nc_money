import { ArrayUtils } from './arrayUtils';

export class NumberUtils {
  public static formatNumber(value: number, options: FormatOptions): string {
    const {
      decimals,
      decimalSeparator,
      groupBy,
      groupSeparator,
      invertedValue
    } = Object.assign(
      {
        decimals: 2,
        decimalSeparator: '.',
        groupBy: 3,
        groupSeparator: ' ',
        invertedValue: false
      },
      options
    );
    const negativeValue = value < 0;
    const absoluteValue = Math.abs(value);
    // Stored amounts are exact 4-decimal DECIMAL values transported as JSON
    // numbers. Pre-round the double to at least 4dp to recover the stored
    // decimal string, then round half-away-from-zero as a string so half-cent
    // values (e.g. 1.005) display as 1.01 instead of 1.00.
    const numberString = Number.isFinite(absoluteValue)
      ? roundDecimalStringHalfAwayFromZero(
          absoluteValue.toFixed(Math.max(4, decimals)),
          decimals
        )
      : absoluteValue.toFixed(decimals);
    const isZero = Number(numberString) === 0;

    const decimalSplitParts = numberString.split('.');
    const beforeDecimal = decimalSplitParts[0];
    if (!beforeDecimal) throw new Error('invalid number');

    const decimalDigits = decimalSplitParts[1];

    const groupedBeforeDecimal = ArrayUtils.chunk(
      Array.from(beforeDecimal).reverse(),
      groupBy
    )
      .reverse()
      .map((a) => a.reverse().join(''))
      .join(groupSeparator);

    return `${
      negativeValue != invertedValue && !isZero ? '-' : ''
    }${groupedBeforeDecimal}${
      decimalDigits ? `${decimalSeparator}${decimalDigits}` : ''
    }`;
  }

  public static parseNumber(
    numberString: string,
    decimalSeparator = '.'
  ): number {
    return Number(
      numberString
        .replace(decimalSeparator, '#')
        .replace(/[\s,.]+/, '')
        .replace('#', '.')
    );
  }

  public static areEqual(num1: number, num2: number): boolean {
    return this.roundToPrecision(num1) === this.roundToPrecision(num2);
  }

  public static areNotEqual(num1: number, num2: number): boolean {
    return !this.areEqual(num1, num2);
  }

  public static roundToPrecision(
    number: number,
    precision: number = 8
  ): number {
    return (
      Math.round(number * Math.pow(10, precision)) / Math.pow(10, precision)
    );
  }
}

function incrementDecimalDigits(digits: string): string {
  let result = '';
  let carry = true;

  for (let i = digits.length - 1; i >= 0; i--) {
    const digit = digits.charAt(i);
    if (!carry) {
      result = digit + result;
    } else if (digit === '9') {
      result = `0${result}`;
    } else {
      result = `${Number(digit) + 1}${result}`;
      carry = false;
    }
  }

  return carry ? `1${result}` : result;
}

function roundDecimalStringHalfAwayFromZero(
  value: string,
  decimals: number
): string {
  const [integerPart = '0', fractionPart = ''] = value.split('.');
  const fractionPadded = fractionPart.padEnd(decimals + 1, '0');
  const keptFraction = fractionPadded.slice(0, decimals);
  const roundingDigit = fractionPadded.charAt(decimals);
  let digits = `${integerPart}${keptFraction}`;

  if (roundingDigit >= '5') {
    digits = incrementDecimalDigits(digits);
  }

  const integerResult = digits.slice(0, digits.length - decimals) || '0';

  return decimals > 0
    ? `${integerResult}.${digits.slice(digits.length - decimals)}`
    : integerResult;
}

export type FormatOptions = {
  decimals?: number;
  decimalSeparator?: string;
  groupBy?: number;
  groupSeparator?: string;
  invertedValue?: boolean;
};

export type ImportTransactionValueInput = {
  credit?: number;
  debit?: number;
  amount?: number;
};

/**
 * Computes the transaction value fed to the import pipeline.
 *
 * Credit/Debit mode keeps the historic `-credit + debit` formula.
 * Signed Amount mode treats a positive amount as money in (credit-equivalent)
 * and a negative amount as money out (debit-equivalent), i.e. `-amount`.
 */
export function computeImportTransactionValue({
  credit = 0.0,
  debit = 0.0,
  amount
}: ImportTransactionValueInput): number {
  if (amount !== undefined) {
    return 0.0 - (!Number.isNaN(amount) ? amount : 0.0);
  }

  return (
    -(!Number.isNaN(credit) ? credit : 0.0) +
    (!Number.isNaN(debit) ? debit : 0.0)
  );
}

/**
 * Formats the value component of the CSV import dedup hash.
 *
 * The server stores split values as DECIMAL(19,4) (normalized with
 * MoneyString::normalize / sprintf('%.4F')) and the API returns the stored
 * value as a JSON float. Rounding the import-side value to 4 decimal places
 * half away from zero makes a >4dp import hash equal to the stored split's
 * hash, while keeping existing <=4dp inputs identical.
 *
 * Known edge (comment only, no behavior change): exact binary ties at 4dp —
 * values like k/32 (0.03125, 0.15625, ...) where the 5th decimal is an exact
 * 5 — diverge because JS `toFixed(4)` rounds ties away from zero while PHP's
 * `sprintf('%.4F')` rounds ties to even on the binary double. That can hash
 * differently from the stored split and create a duplicate on re-import of
 * such contrived amounts; realistic <=2dp bank amounts and non-tie >4dp
 * values agree (cross-probed in review).
 */
export function formatImportHashValue(value: number): string {
  if (!Number.isFinite(value)) return String(value);

  const rounded = Number(
    roundDecimalStringHalfAwayFromZero(Math.abs(value).toFixed(4), 4)
  );
  const signed = value < 0 && rounded !== 0 ? -rounded : rounded;

  return String(signed);
}
