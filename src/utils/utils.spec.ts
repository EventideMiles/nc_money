import { describe, expect, it } from 'vitest';
import { Utils } from './utils';

describe('utils', () => {
  describe('upperCaseFirstLetter', () => {
    it('should use upper case for the first letter', () => {
      expect(
        ['', 'a', 'monthly account'].map((s) => Utils.upperCaseFirstLetter(s))
      ).toEqual(['', 'A', 'Monthly account']);
    });
  });
});
