import { describe, expect, it } from 'vitest';

import {
  computeImportTransactionValue,
  formatImportHashValue,
  NumberUtils
} from './numberUtils';

describe('NumberUtils', () => {
  describe('formatNumber', () => {
    it('should format the number', () => {
      expect(NumberUtils.formatNumber(123456.789, {})).to.be.equal(
        '123 456.79'
      );
    });

    it('should use the specified decimal separator', () => {
      expect(
        NumberUtils.formatNumber(123456.789, { decimalSeparator: ',' })
      ).to.be.equal('123 456,79');
    });

    it('should use the specified group separator', () => {
      expect(
        NumberUtils.formatNumber(123456.789, { groupSeparator: ',' })
      ).to.be.equal('123,456.79');
    });

    it('should show the desired number of decimals', () => {
      expect(NumberUtils.formatNumber(123456.789, { decimals: 5 })).to.be.equal(
        '123 456.78900'
      );
    });

    it('should round a number correctly', () => {
      expect(NumberUtils.formatNumber(123456.789, { decimals: 1 })).to.be.equal(
        '123 456.8'
      );

      expect(NumberUtils.formatNumber(123456.749, { decimals: 1 })).to.be.equal(
        '123 456.7'
      );
    });

    it('should group the digits correctly', () => {
      expect(NumberUtils.formatNumber(123456.789, { groupBy: 2 })).to.be.equal(
        '12 34 56.79'
      );

      expect(NumberUtils.formatNumber(123456.789, { groupBy: 4 })).to.be.equal(
        '12 3456.79'
      );
    });

    it('should not group number if groupBy is 0', () => {
      expect(NumberUtils.formatNumber(123456.789, { groupBy: 0 })).to.be.equal(
        '123456.79'
      );
    });

    it('should suppress the sign when a tiny negative residue rounds to zero', () => {
      expect(NumberUtils.formatNumber(-2.7755575615628914e-17, {})).to.be.equal(
        '0.00'
      );
    });

    it('should suppress the sign when a sub-cent negative value rounds to zero', () => {
      expect(NumberUtils.formatNumber(-0.001, {})).to.be.equal('0.00');
    });

    it('should keep the sign for a genuine small negative value', () => {
      expect(NumberUtils.formatNumber(-0.01, {})).to.be.equal('-0.01');
    });

    it('should suppress the sign for tiny negative residues when inverted', () => {
      expect(
        NumberUtils.formatNumber(-2.7755575615628914e-17, {
          invertedValue: true
        })
      ).to.be.equal('0.00');

      expect(
        NumberUtils.formatNumber(0.01, { invertedValue: true })
      ).to.be.equal('-0.01');
    });

    it('should round a half-cent value away from zero', () => {
      expect(NumberUtils.formatNumber(1.005, {})).to.be.equal('1.01');
    });

    it('should round 2.675 to 2.68', () => {
      expect(NumberUtils.formatNumber(2.675, {})).to.be.equal('2.68');
    });

    it('should round a negative half-cent value away from zero', () => {
      expect(NumberUtils.formatNumber(-1.005, {})).to.be.equal('-1.01');
    });

    it('should keep the stored 4-decimal value when 4 decimals are requested', () => {
      expect(NumberUtils.formatNumber(1.005, { decimals: 4 })).to.be.equal(
        '1.0050'
      );
    });

    it('should round a repeating decimal to the display decimals', () => {
      expect(NumberUtils.formatNumber(10 / 3, {})).to.be.equal('3.33');
    });
  });

  describe('parseNumber', () => {
    it('should return a number of a string', () => {
      expect(NumberUtils.parseNumber('123.456')).to.be.equal(123.456);
    });

    it('should return NaN if it is not a parseable number', () => {
      expect(NumberUtils.parseNumber('abc')).to.be.NaN;
    });

    it('should respect decimal separator', () => {
      expect(NumberUtils.parseNumber('123,456', ',')).to.be.equal(123.456);
    });

    it('should ignore thousand separators', () => {
      expect(NumberUtils.parseNumber('12,345.678')).to.be.equal(12345.678);
      expect(NumberUtils.parseNumber('12.456,789', ',')).to.be.equal(12456.789);
    });
  });

  const shouldBeZero = 0.1 + 0.2 - 0.3;

  describe('areEqual', () => {
    it('should return true if numbers are equal', () => {
      expect(NumberUtils.areEqual(shouldBeZero, 0.0)).to.be.true;
      expect(NumberUtils.areEqual(0.0, shouldBeZero)).to.be.true;
    });

    it('should return false if numbers are not equal', () => {
      expect(NumberUtils.areEqual(0.300000005, 0.3)).to.be.false;
    });
  });

  describe('areNotEqual', () => {
    it('should return true if numbers are not equal', () => {
      expect(NumberUtils.areNotEqual(0.300000005, 0.3)).to.be.true;
    });

    it('should return false if numbers are equal', () => {
      expect(NumberUtils.areNotEqual(shouldBeZero, 0.0)).to.be.false;
      expect(NumberUtils.areNotEqual(0.0, shouldBeZero)).to.be.false;
    });
  });

  describe('roundToPrecision', () => {
    it('should round a number to a precision', () => {
      expect(NumberUtils.roundToPrecision(0.12345678, 2)).to.equal(0.12);
      expect(NumberUtils.roundToPrecision(0.1 + 0.2)).to.equal(0.3);
    });
  });

  describe('computeImportTransactionValue', () => {
    it('should compute the value from a credit only', () => {
      expect(computeImportTransactionValue({ credit: 100 })).to.equal(-100);
    });

    it('should compute the value from a debit only', () => {
      expect(computeImportTransactionValue({ debit: 100 })).to.equal(100);
    });

    it('should compute the value from credit and debit', () => {
      expect(
        computeImportTransactionValue({ credit: 100, debit: 25 })
      ).to.equal(-75);
    });

    it('should treat a positive signed amount as money in', () => {
      expect(computeImportTransactionValue({ amount: 100 })).to.equal(-100);
    });

    it('should treat a negative signed amount as money out', () => {
      expect(computeImportTransactionValue({ amount: -100 })).to.equal(100);
    });

    it('should treat a zero or unparseable amount as zero', () => {
      expect(computeImportTransactionValue({ amount: 0 })).to.equal(0);
      expect(computeImportTransactionValue({ amount: NaN })).to.equal(0);
    });

    it('should produce the same dedup hash input for signed amount and equivalent credit/debit rows', () => {
      const hashInput = (value: number): string =>
        `2025-01-15-Coffee-${-value}`;

      expect(
        hashInput(computeImportTransactionValue({ amount: 100 }))
      ).to.equal(hashInput(computeImportTransactionValue({ credit: 100 })));
      expect(
        hashInput(computeImportTransactionValue({ amount: -100 }))
      ).to.equal(hashInput(computeImportTransactionValue({ debit: 100 })));
    });
  });

  describe('formatImportHashValue', () => {
    it('should keep existing <=4dp hash inputs unchanged', () => {
      expect(formatImportHashValue(100)).to.equal('100');
      expect(formatImportHashValue(-12.5)).to.equal('-12.5');
      expect(formatImportHashValue(1.005)).to.equal('1.005');
      expect(formatImportHashValue(-0)).to.equal('0');
    });

    it('should round >4dp values to 4dp half away from zero', () => {
      expect(formatImportHashValue(1.234567)).to.equal('1.2346');
      expect(formatImportHashValue(-1.234567)).to.equal('-1.2346');
      expect(formatImportHashValue(1.23455)).to.equal('1.2346');
    });

    it('should match the stored split hash component for a >4dp import', () => {
      const existingHash = (storedValue: number): string =>
        `2025-01-15-Coffee-${formatImportHashValue(storedValue)}`;
      const newHash = (value: number): string =>
        `2025-01-15-Coffee-${formatImportHashValue(value)}`;

      // Server stores the source split value (-transaction.value) as DECIMAL(19,4).
      expect(
        newHash(-computeImportTransactionValue({ amount: 1.234567 }))
      ).to.equal(existingHash(1.2346));
      expect(
        newHash(-computeImportTransactionValue({ credit: 1.234567 }))
      ).to.equal(existingHash(1.2346));
    });
  });
});
