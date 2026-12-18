import { Option } from '@fundamentry/coproduct';
import { CodePoint } from '@fundamentry/scalar';

import { Bias } from './Bias.js';
import { type Bootstring } from './Bootstring.js';

export namespace Scheme {
  export interface Values {
    readonly digits: readonly string[];
    readonly minimumThreshold: number;
    readonly maximumThreshold: number;
    readonly skew: number;
    readonly damping: number;
    readonly initialBias: number;
    readonly initialCodePoint: number;
    readonly delimiter: string;
  }
}

export class Scheme {
  static readonly overflowLimit = 2 ** 31 - 1;

  readonly #values: Scheme.Values;

  private constructor({
    digits,
    threshold,
    skew,
    damping,
    initialBias,
    initialCodePoint,
    delimiter,
  }: Bootstring.Parameters) {
    this.#values = {
      digits: digits.map(digit => digit.toString()),
      minimumThreshold: threshold.lower().value().value(),
      maximumThreshold: threshold.upper().value().value(),
      skew: skew.value(),
      damping: damping.value(),
      initialBias: initialBias.value(),
      initialCodePoint: initialCodePoint.value(),
      delimiter: delimiter.toString(),
    };
  }

  static of(this: void, parameters: Bootstring.Parameters): Scheme {
    const scheme = new Scheme(parameters);

    if (!scheme.#isValid())
      throw new RangeError(
        `Invalid Bootstring parameters: ${JSON.stringify(scheme.#values)}`
      );

    return scheme;
  }

  #isValid(): boolean {
    const {
      digits,
      minimumThreshold,
      maximumThreshold,
      damping,
      initialBias,
      delimiter,
    } = this.#values;
    const base = this.base();
    const characters = [...digits, delimiter];

    return [
      maximumThreshold >= 1,
      maximumThreshold < base,
      damping >= 2,
      initialBias % base <= base - minimumThreshold,
      characters.map(CodePoint.of).every(codePoint => this.isBasic(codePoint)),
      new Set(characters).size === characters.length,
    ].every(Boolean);
  }

  bias(): Bias {
    return Bias.of(this.#values);
  }

  base(): number {
    return this.#values.digits.length;
  }

  initialCodePoint(): number {
    return this.#values.initialCodePoint;
  }

  delimiter(): string {
    return this.#values.delimiter;
  }

  isBasic(codePoint: CodePoint): boolean {
    return codePoint.value() < this.#values.initialCodePoint;
  }

  digit(value: number): string {
    return this.#values.digits[value] ?? '';
  }

  value(digit: string | undefined): Option<number> {
    return Option.from(digit)
      .map(character => this.#values.digits.indexOf(character))
      .filter(value => value >= 0);
  }
}
