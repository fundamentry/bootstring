import { describe, expect, it } from 'vitest';

import { Range } from '@fundamentry/range';
import {
  CodePoint,
  NonNegativeInteger,
  PositiveInteger,
  UnicodeScalarValue,
} from '@fundamentry/scalar';

import { Encoder } from './Encoder.js';
import { Scheme } from './Scheme.js';

describe('Encoder', () => {
  const punycode = {
    digits: UnicodeScalarValue.split('abcdefghijklmnopqrstuvwxyz0123456789'),
    threshold: Range.closed(
      NonNegativeInteger.of(1),
      NonNegativeInteger.of(26)
    ),
    skew: PositiveInteger.of(38),
    damping: PositiveInteger.of(700),
    initialBias: NonNegativeInteger.of(72),
    initialCodePoint: CodePoint.of(0x80),
    delimiter: UnicodeScalarValue.of('-'),
  };

  const scheme = Scheme.of(punycode);

  describe('encode', () => {
    it.each([
      ['nothing', '', ''],
      ['only basic code points', 'abc', 'abc-'],
      ['no basic code points', '\u{FC}', 'tda'],
      ['both', 'b\u{FC}cher', 'bcher-kva'],
      [
        'the RFC 3492 sample (L)',
        '3\u{5E74}B\u{7D44}\u{91D1}\u{516B}\u{5148}\u{751F}',
        '3B-ww4c5e180e575a65lsy2b',
      ],
      [
        'the RFC 3492 sample (J)',
        '\u{5B89}\u{5BA4}\u{5948}\u{7F8E}\u{6075}-with-SUPER-MONKEYS',
        '-with-SUPER-MONKEYS-pc58ag80a8qai00g7n9n',
      ],
    ])('must encode %s', (_, text, output) => {
      expect(Encoder.encode(scheme, CodePoint.split(text))).toBe(output);
    });

    it('must encode a surrogate', () => {
      expect(Encoder.encode(scheme, [CodePoint.of(0xd800)])).toBe('ib9b');
    });

    it('must encode with the digits the parameters give', () => {
      const decimal = Scheme.of({
        ...punycode,
        digits: UnicodeScalarValue.split('0123456789'),
        threshold: Range.closed(
          NonNegativeInteger.of(1),
          NonNegativeInteger.of(5)
        ),
        initialBias: NonNegativeInteger.of(5),
      });

      expect(Encoder.encode(decimal, CodePoint.split('b\u{FC}cher'))).toBe(
        'bcher-5884'
      );
    });

    it('must write the digits as given when case is ignored', () => {
      const caseInsensitive = Scheme.of({ ...punycode, caseInsensitive: true });

      expect(
        Encoder.encode(caseInsensitive, CodePoint.split('M\u{FC}NCHEN'))
      ).toBe('MNCHEN-3ya');
    });

    it('must keep basic code points beyond the BMP', () => {
      const astral = Scheme.of({
        ...punycode,
        initialCodePoint: CodePoint.of(0x20000),
      });

      expect(
        Encoder.encode(astral, CodePoint.split('\u{1F600}b\u{FC}\u{2F800}'))
      ).toBe('\u{1F600}b\u{FC}-4k1s');
    });

    it('must refuse a basic surrogate', () => {
      const astral = Scheme.of({
        ...punycode,
        initialCodePoint: CodePoint.of(0x20000),
      });

      expect(() =>
        Encoder.encode(astral, [CodePoint.of(0xd83d), CodePoint.of(0xde00)])
      ).toThrow('Bootstring basic code point is a surrogate: U+D83D');
    });

    it('must refuse a delta above the overflow limit', () => {
      expect(() =>
        Encoder.encode(scheme, CodePoint.split(`${'a'.repeat(2000)}\u{10FFFF}`))
      ).toThrow(RangeError);
    });
  });
});
