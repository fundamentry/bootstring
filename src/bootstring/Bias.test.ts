import { describe, expect, it } from 'vitest';

import { Range } from '@fundamentry/range';
import {
  CodePoint,
  NonNegativeInteger,
  PositiveInteger,
  UnicodeScalarValue,
} from '@fundamentry/scalar';

import { Scheme } from './Scheme.js';

describe('Bias', () => {
  const scheme = Scheme.of({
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
  });

  describe('threshold', () => {
    it.each([
      [0, 1],
      [1, 1],
      [2, 26],
      [3, 26],
    ])(
      'must clamp the threshold at position %i to the threshold range',
      (position, threshold) => {
        expect(scheme.bias().threshold(position)).toBe(threshold);
      }
    );
  });

  describe('adapt', () => {
    it('must damp the first delta by the damping', () => {
      const bias = scheme.bias();

      bias.adapt(16800, 1);

      expect(bias.threshold(0)).toBe(16);
    });

    it.each([
      [1000, 5, 1, 25],
      [456, 3, 0, 4],
    ])(
      'must halve every later delta: %i among %i code points',
      (delta, count, position, threshold) => {
        const bias = scheme.bias();

        bias.adapt(0, 1);
        bias.adapt(delta, count);

        expect(bias.threshold(position)).toBe(threshold);
      }
    );
  });
});
