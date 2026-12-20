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
    readonly caseInsensitive: boolean;
  }
}

export class Scheme {
  static readonly overflowLimit = 2 ** 31 - 1;

  readonly #values: Scheme.Values;

  readonly #readings: ReadonlyMap<string, number>;

  private constructor({
    digits,
    threshold,
    skew,
    damping,
    initialBias,
    initialCodePoint,
    delimiter,
    caseInsensitive = false,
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
      caseInsensitive,
    };
    this.#readings = new Map(this.#forms());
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
    const forms = this.#forms().map(([form]) => form);

    return [
      maximumThreshold >= 1,
      maximumThreshold < base,
      damping >= 2,
      initialBias % base <= base - minimumThreshold,
      characters.map(CodePoint.of).every(codePoint => this.isBasic(codePoint)),
      new Set(forms).size === forms.length,
      !forms.includes(delimiter),
    ].every(Boolean);
  }

  #forms(): (readonly [string, number])[] {
    return this.#values.digits.flatMap((digit, value) =>
      this.#casesOf(digit).map(form => [form, value] as const)
    );
  }

  #casesOf(digit: string): string[] {
    const forms = this.#values.caseInsensitive
      ? [digit, digit.toLowerCase(), digit.toUpperCase()]
      : [digit];

    return [...new Set(forms)].filter(
      form =>
        CodePoint.split(form).length === 1 && this.isBasic(CodePoint.of(form))
    );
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
    return Option.from(digit).flatMap(character =>
      Option.from(this.#readings.get(character))
    );
  }
}
