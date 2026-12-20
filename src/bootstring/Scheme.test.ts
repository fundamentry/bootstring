import { describe, expect, it } from 'vitest';

import { Range } from '@fundamentry/range';
import {
  CodePoint,
  NonNegativeInteger,
  PositiveInteger,
  UnicodeScalarValue,
} from '@fundamentry/scalar';

import { type Bootstring } from './Bootstring.js';
import { Scheme } from './Scheme.js';

describe('Scheme', () => {
  const threshold = (minimum: number, maximum: number) =>
    Range.closed(
      NonNegativeInteger.of(minimum),
      NonNegativeInteger.of(maximum)
    );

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

  const mixedCase = Scheme.of({
    ...punycode,
    digits: UnicodeScalarValue.split(
      'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    ),
  });

  const caseInsensitive = Scheme.of({ ...punycode, caseInsensitive: true });

  describe('of', () => {
    it.each<[string, Partial<Bootstring.Parameters>]>([
      [
        'a single digit',
        { digits: UnicodeScalarValue.split('a'), threshold: threshold(0, 0) },
      ],
      ['a maximum threshold of 0', { threshold: threshold(0, 0) }],
      ['a maximum threshold of the base', { threshold: threshold(1, 36) }],
      ['a damping below 2', { damping: PositiveInteger.of(1) }],
      [
        'an initial bias too close to the base',
        { threshold: threshold(2, 26), initialBias: NonNegativeInteger.of(35) },
      ],
      [
        'a repeated digit',
        {
          digits: UnicodeScalarValue.split(
            'abcdefghijklmnopqrstuvwxyz012345678a'
          ),
        },
      ],
      [
        'a delimiter among the digits',
        { delimiter: UnicodeScalarValue.of('a') },
      ],
      [
        'a digit that is not basic',
        {
          digits: UnicodeScalarValue.split(
            'abcdefghijklmnopqrstuvwxyz012345678\u{FC}'
          ),
        },
      ],
      [
        'a delimiter that is not basic',
        { delimiter: UnicodeScalarValue.of(0x80) },
      ],
      [
        'digits that clash once case is ignored',
        {
          digits: UnicodeScalarValue.split(
            'abcdefghijklmnopqrstuvwxyz012345678A'
          ),
          caseInsensitive: true,
        },
      ],
      [
        'a delimiter that is a digit once case is ignored',
        { delimiter: UnicodeScalarValue.of('A'), caseInsensitive: true },
      ],
    ])('must refuse %s', (_, parameters) => {
      expect(() => Scheme.of({ ...punycode, ...parameters })).toThrow(
        RangeError
      );
    });

    it('must name the values of refused parameters', () => {
      expect(() =>
        Scheme.of({
          ...punycode,
          threshold: Range.closed(
            NonNegativeInteger.of(0),
            NonNegativeInteger.of(0)
          ),
        })
      ).toThrow('"minimumThreshold":0,"maximumThreshold":0,"skew":38');
    });
  });

  describe('isBasic', () => {
    it.each([
      [0x7f, true],
      [0x80, false],
    ])(
      'must tell whether %i is below the initial code point',
      (codePoint, basic) => {
        expect(scheme.isBasic(CodePoint.of(codePoint))).toBe(basic);
      }
    );
  });

  describe('base', () => {
    it('must count the digits', () => {
      expect(scheme.base()).toBe(36);
    });
  });

  describe('digit', () => {
    it.each([
      [0, 'a'],
      [25, 'z'],
      [26, '0'],
      [35, '9'],
      [36, ''],
    ])('must write the value %i as %j', (value, digit) => {
      expect(scheme.digit(value)).toBe(digit);
    });
  });

  describe('value', () => {
    it.each([
      ['a', 0],
      ['z', 25],
      ['0', 26],
      ['9', 35],
    ])('must read the digit %j as %i', (digit, value) => {
      expect(scheme.value(digit)).toBePresent(value);
    });

    it('must read digits in the case the parameters give', () => {
      expect(mixedCase.value('A')).toBePresent(26);
    });

    it.each(['', '-', '!', 'A', '\u{FC}'])('must refuse %j', digit => {
      expect(scheme.value(digit)).toBeAbsent();
    });

    it.each([
      ['a', 0],
      ['A', 0],
      ['Z', 25],
      ['9', 35],
    ])('must read the digit %j as %i ignoring case', (digit, value) => {
      expect(caseInsensitive.value(digit)).toBePresent(value);
    });

    it.each(['-', '\u{212A}', '\u{17F}'])(
      'must refuse %j ignoring case',
      digit => {
        expect(caseInsensitive.value(digit)).toBeAbsent();
      }
    );

    it('must refuse another case that is not basic', () => {
      const latin1 = Scheme.of({
        ...punycode,
        digits: UnicodeScalarValue.split(
          'abcdefghijklmnopqrstuvwxyz012345678\u{FF}'
        ),
        initialCodePoint: CodePoint.of(0x100),
        caseInsensitive: true,
      });

      expect(latin1.value('\u{FF}')).toBePresent(35);
      expect(latin1.value('\u{178}')).toBeAbsent();
    });
  });
});
