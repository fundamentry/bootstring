import { CodePoint } from '@fundamentry/scalar';

import { type Bias } from './Bias.js';
import { Scheme } from './Scheme.js';

export class Encoder {
  readonly #scheme: Scheme;

  readonly #codePoints: readonly number[];

  #output = '';

  #codePoint: number;

  #delta = 0;

  readonly #bias: Bias;

  #handled: number;

  private constructor(
    scheme: Scheme,
    codePoints: readonly CodePoint[],
    basic: number
  ) {
    this.#scheme = scheme;
    this.#codePoints = codePoints.map(codePoint => codePoint.value());
    this.#codePoint = scheme.initialCodePoint();
    this.#bias = scheme.bias();
    this.#handled = basic;
  }

  static encode(
    this: void,
    scheme: Scheme,
    codePoints: readonly CodePoint[]
  ): string {
    const basic = codePoints.filter(codePoint => scheme.isBasic(codePoint));
    const surrogate = basic.find(codePoint => codePoint.isSurrogate());

    if (surrogate)
      throw new RangeError(
        `Bootstring basic code point is a surrogate: ${surrogate.notation()}`
      );

    const output = new Encoder(scheme, codePoints, basic.length).#encode();

    return basic.length > 0
      ? CodePoint.join(basic) + scheme.delimiter() + output
      : output;
  }

  #encode(): string {
    while (this.#handled < this.#codePoints.length) {
      const next = Math.min(
        ...this.#codePoints.filter(codePoint => codePoint >= this.#codePoint)
      );

      this.#delta += (next - this.#codePoint) * (this.#handled + 1);
      this.#codePoint = next;
      this.#codePoints.forEach(codePoint => this.#visit(codePoint));
      this.#delta += 1;
      this.#codePoint += 1;
    }

    return this.#output;
  }

  #visit(codePoint: number): void {
    if (codePoint < this.#codePoint) this.#delta += 1;

    if (codePoint !== this.#codePoint) return;

    if (this.#delta > Scheme.overflowLimit)
      throw new RangeError('Bootstring integer overflow: 2^31 - 1 exceeded');

    this.#output += this.#digits(this.#delta);
    this.#bias.adapt(this.#delta, this.#handled + 1);
    this.#delta = 0;
    this.#handled += 1;
  }

  #digits(delta: number): string {
    const base = this.#scheme.base();

    let digits = '';
    let value = delta;

    for (let position = 0; ; position += 1) {
      const threshold = this.#bias.threshold(position);

      if (value < threshold) return digits + this.#scheme.digit(value);

      digits += this.#scheme.digit(
        threshold + ((value - threshold) % (base - threshold))
      );
      value = Math.floor((value - threshold) / (base - threshold));
    }
  }
}
