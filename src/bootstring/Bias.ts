import { type Scheme } from './Scheme.js';

export class Bias {
  readonly #values: Scheme.Values;

  #value: number;

  #damping: number;

  private constructor(values: Scheme.Values) {
    this.#values = values;
    this.#value = values.initialBias;
    this.#damping = values.damping;
  }

  static of(this: void, values: Scheme.Values): Bias {
    return new Bias(values);
  }

  threshold(position: number): number {
    const { digits, minimumThreshold, maximumThreshold } = this.#values;

    return Math.min(
      Math.max(digits.length * (position + 1) - this.#value, minimumThreshold),
      maximumThreshold
    );
  }

  adapt(delta: number, count: number): void {
    const { digits, minimumThreshold, maximumThreshold, skew } = this.#values;
    const base = digits.length;
    const damped = Math.floor(delta / this.#damping);

    let scaled = damped + Math.floor(damped / count);
    let value = 0;

    while (scaled > ((base - minimumThreshold) * maximumThreshold) / 2) {
      scaled = Math.floor(scaled / (base - minimumThreshold));
      value += base;
    }

    this.#value =
      value +
      Math.floor(((base - minimumThreshold + 1) * scaled) / (scaled + skew));
    this.#damping = 2;
  }
}
