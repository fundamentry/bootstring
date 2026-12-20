import { describe, expect, it } from 'vitest';

import { Range } from '@fundamentry/range';
import {
  CodePoint,
  NonNegativeInteger,
  PositiveInteger,
  UnicodeScalarValue,
} from '@fundamentry/scalar';

import { Decoder } from './Decoder.js';
import { Scheme } from './Scheme.js';

describe('Decoder', () => {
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

  describe('decode', () => {
    it.each([
      ['nothing', '', ''],
      ['only basic code points', 'abc-', 'abc'],
      ['no basic code points', 'tda', '\u{FC}'],
      ['both', 'bcher-kva', 'b\u{FC}cher'],
      [
        'the RFC 3492 sample (L)',
        '3B-ww4c5e180e575a65lsy2b',
        '3\u{5E74}B\u{7D44}\u{91D1}\u{516B}\u{5148}\u{751F}',
      ],
      [
        'the RFC 3492 sample (J)',
        '-with-SUPER-MONKEYS-pc58ag80a8qai00g7n9n',
        '\u{5B89}\u{5BA4}\u{5948}\u{7F8E}\u{6075}-with-SUPER-MONKEYS',
      ],
    ])('must decode %s', (_, input, text) => {
      expect(Decoder.decode(scheme, input)).toBePresent(CodePoint.split(text));
    });

    it('must decode a surrogate', () => {
      expect(Decoder.decode(scheme, 'ib9b')).toBePresent([
        CodePoint.of(0xd800),
      ]);
    });

    it('must decode with the digits the parameters give', () => {
      const mixedCase = Scheme.of({
        ...punycode,
        digits: UnicodeScalarValue.split(
          'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
        ),
      });

      expect(Decoder.decode(mixedCase, 'bcher-nmR2Ed2Qa')).toBePresent(
        CodePoint.split('b\u{FC}cher\u{65E5}\u{672C}')
      );
    });

    describe('ignoring case', () => {
      const caseInsensitive = Scheme.of({ ...punycode, caseInsensitive: true });

      it.each([
        ['upper', 'bcher-KVA'],
        ['mixed', 'bcher-kVa'],
      ])('must decode %scase digits', (_, input) => {
        expect(Decoder.decode(caseInsensitive, input)).toBePresent(
          CodePoint.split('b\u{FC}cher')
        );
      });

      it('must keep the case of basic code points', () => {
        expect(Decoder.decode(caseInsensitive, 'MNCHEN-3YA')).toBePresent(
          CodePoint.split('M\u{FC}NCHEN')
        );
      });

      it('must refuse the Kelvin sign', () => {
        expect(Decoder.decode(caseInsensitive, 'kda').present()).toBe(true);
        expect(Decoder.decode(caseInsensitive, '\u{212A}da')).toBeAbsent();
      });
    });

    it('must decode basic code points beyond the BMP', () => {
      const astral = Scheme.of({
        ...punycode,
        initialCodePoint: CodePoint.of(0x20000),
      });

      expect(Decoder.decode(astral, '\u{1F600}b\u{FC}-4k1s')).toBePresent(
        CodePoint.split('\u{1F600}b\u{FC}\u{2F800}')
      );
    });

    it('must refuse a basic surrogate', () => {
      const astral = Scheme.of({
        ...punycode,
        initialCodePoint: CodePoint.of(0x20000),
      });

      expect(Decoder.decode(astral, '\u{D83D}-4k1s')).toBeAbsent();
    });

    it('must refuse a running index above the overflow limit', () => {
      expect(
        Decoder.decode(scheme, `${'a'.repeat(2100)}-9yb09149585s`)
      ).toBeAbsent();
    });

    it('must refuse a weight above the overflow limit', () => {
      const flat = Scheme.of({
        ...punycode,
        threshold: Range.closed(
          NonNegativeInteger.of(1),
          NonNegativeInteger.of(1)
        ),
      });

      expect(Decoder.decode(flat, `${'a'.repeat(2000)}-bbbbbbba`)).toBeAbsent();
    });

    it.each([
      ['a non-basic code point before the delimiter', '\u{FC}-kva'],
      ['a delimiter with nothing before it', '-a'],
      ['an invalid digit', 'bcher-k!a'],
      ['a digit in another case', 'bcher-KVA'],
      ['a missing digit', 'bcher-k'],
      ['a missing digit in a later delta', 'bcher-kva9'],
      ['an overflowing delta', '999999999999a'],
      ['a value beyond U+10FFFF', '9999z'],
    ])('must refuse %s', (_, input) => {
      expect(Decoder.decode(scheme, input)).toBeAbsent();
    });
  });
});
