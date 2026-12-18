import { Absent, type Option, Present } from '@fundamentry/coproduct';
import { CodePoint } from '@fundamentry/scalar';
import { type Cursor, Stream } from '@fundamentry/stream';

import { type Bias } from './Bias.js';
import { Scheme } from './Scheme.js';

export class Decoder {
  readonly #scheme: Scheme;

  readonly #codePoints: CodePoint[];

  #codePoint: CodePoint;

  #index = 0;

  readonly #bias: Bias;

  private constructor(scheme: Scheme, codePoints: readonly CodePoint[]) {
    this.#scheme = scheme;
    this.#codePoints = [...codePoints];
    this.#codePoint = CodePoint.of(scheme.initialCodePoint());
    this.#bias = scheme.bias();
  }

  static decode(
    this: void,
    scheme: Scheme,
    input: string
  ): Option<readonly CodePoint[]> {
    const delimiter = input.lastIndexOf(scheme.delimiter());
    const [basic, digits] =
      delimiter > 0
        ? [input.slice(0, delimiter), input.slice(delimiter + 1)]
        : ['', input];

    const codePoints = CodePoint.split(basic);

    if (
      !codePoints.every(
        codePoint => scheme.isBasic(codePoint) && !codePoint.isSurrogate()
      )
    )
      return new Absent();

    return new Decoder(scheme, codePoints).#decode(new Stream(digits));
  }

  #decode(cursor: Cursor<string>): Option<readonly CodePoint[]> {
    while (!cursor.isAtEnd()) {
      const inserted = this.#read(cursor).flatMap(index => this.#insert(index));

      if (!inserted.present()) return inserted;
    }

    return new Present(this.#codePoints);
  }

  #read(cursor: Cursor<string>): Option<number> {
    let [index, weight] = [this.#index, 1];

    for (let position = 0; weight <= Scheme.overflowLimit; position += 1) {
      const limit = (Scheme.overflowLimit - index) / weight;
      const digit = this.#scheme
        .value(cursor.next())
        .filter(value => value <= limit);

      if (!digit.present()) return digit;

      const threshold = this.#bias.threshold(position);

      index += digit.value() * weight;

      if (digit.value() < threshold) return new Present(index);

      weight *= this.#scheme.base() - threshold;
    }

    return new Absent();
  }

  #insert(index: number): Option<CodePoint> {
    const length = this.#codePoints.length + 1;
    const codePoint = this.#codePoint.value() + Math.floor(index / length);

    this.#bias.adapt(index - this.#index, length);
    this.#index = index % length;

    if (!CodePoint.isValid(codePoint)) return new Absent();

    this.#codePoint = CodePoint.of(codePoint);
    this.#codePoints.splice(this.#index, 0, this.#codePoint);
    this.#index += 1;

    return new Present(this.#codePoint);
  }
}
