import { describe, expect, it } from 'vitest';

import { Range } from '@fundamentry/range';
import {
  CodePoint,
  NonNegativeInteger,
  PositiveInteger,
  UnicodeScalarValue,
} from '@fundamentry/scalar';

import { Bootstring } from './Bootstring.js';

describe('Bootstring', () => {
  const threshold = (minimum: number, maximum: number) =>
    Range.closed(
      NonNegativeInteger.of(minimum),
      NonNegativeInteger.of(maximum)
    );

  const punycode: Bootstring.Parameters = {
    digits: UnicodeScalarValue.split('abcdefghijklmnopqrstuvwxyz0123456789'),
    threshold: threshold(1, 26),
    skew: PositiveInteger.of(38),
    damping: PositiveInteger.of(700),
    initialBias: NonNegativeInteger.of(72),
    initialCodePoint: CodePoint.of(0x80),
    delimiter: UnicodeScalarValue.of('-'),
  };

  const bootstring = Bootstring.of(punycode);

  describe('of', () => {
    it('must refuse invalid parameters', () => {
      expect(() =>
        Bootstring.of({ ...punycode, damping: PositiveInteger.of(1) })
      ).toThrow(RangeError);
    });
  });

  describe('encode', () => {
    it('must encode the code points', () => {
      expect(bootstring.encode(CodePoint.split('b\u{FC}cher'))).toBe(
        'bcher-kva'
      );
    });
  });

  describe('decode', () => {
    it('must decode the code points', () => {
      expect(bootstring.decode('bcher-kva')).toBePresent(
        CodePoint.split('b\u{FC}cher')
      );
    });

    it('must refuse an invalid input', () => {
      expect(bootstring.decode('bcher-k!a')).toBeAbsent();
    });
  });
});
