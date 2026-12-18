import { expect } from 'vitest';

import { Absent, type Option, Present } from '@fundamentry/coproduct';
import { Equatable } from '@fundamentry/trait';

declare module 'vitest' {
  interface Matchers<
    R extends void | Promise<void> = void | Promise<void>,
    T = unknown,
  > {
    toBeAbsent(): R;
    toBePresent(value: Option.Value<T>): R;
  }
}

expect.addEqualityTesters([
  function equatables(left: unknown, right: unknown) {
    return Equatable.is(left) || Equatable.is(right)
      ? Equatable.equals<unknown>(left, right)
      : undefined;
  },
]);

expect.extend({
  toBeAbsent(received: unknown) {
    return {
      pass: received instanceof Absent,
      message: () =>
        `expected ${this.utils.printReceived(received)} ${this.isNot ? 'not ' : ''}to be absent`,
    };
  },
  toBePresent(received: unknown, value: unknown) {
    return {
      pass:
        received instanceof Present &&
        this.equals(received.value(), value, this.customTesters),
      message: () =>
        `expected ${this.utils.printReceived(received)} ${this.isNot ? 'not ' : ''}to be present with ${this.utils.printExpected(value)}`,
    };
  },
});
