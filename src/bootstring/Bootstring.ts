import { type Option } from '@fundamentry/coproduct';
import { type Range } from '@fundamentry/range';
import {
  type CodePoint,
  type NonNegativeInteger,
  type PositiveInteger,
  type UnicodeScalarValue,
} from '@fundamentry/scalar';

import { Decoder } from './Decoder.js';
import { Encoder } from './Encoder.js';
import { Scheme } from './Scheme.js';

export namespace Bootstring {
  export interface Parameters {
    readonly digits: readonly UnicodeScalarValue[];
    readonly threshold: Range.Closed<NonNegativeInteger>;
    readonly skew: PositiveInteger;
    readonly damping: PositiveInteger;
    readonly initialBias: NonNegativeInteger;
    readonly initialCodePoint: CodePoint;
    readonly delimiter: UnicodeScalarValue;
    readonly caseInsensitive?: boolean;
  }
}

export class Bootstring {
  readonly #scheme: Scheme;

  private constructor(scheme: Scheme) {
    this.#scheme = scheme;
  }

  static of(this: void, parameters: Bootstring.Parameters): Bootstring {
    return new Bootstring(Scheme.of(parameters));
  }

  encode(codePoints: readonly CodePoint[]): string {
    return Encoder.encode(this.#scheme, codePoints);
  }

  decode(input: string): Option<readonly CodePoint[]> {
    return Decoder.decode(this.#scheme, input);
  }
}
