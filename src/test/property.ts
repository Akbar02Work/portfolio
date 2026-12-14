/**
 * Zero-dependency deterministic property-based testing & shrinking engine.
 * Uses Mulberry32 PRNG for 100% reproducible failure seeds and deterministic shrinking.
 */

export interface Rng {
  next(): number; // [0, 1)
  int(min: number, max: number): number; // inclusive
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min: number, max: number) {
      if (max <= min) return min;
      return min + Math.floor(next() * (max - min + 1));
    },
  };
}

export interface Arbitrary<T> {
  generate(rng: Rng, size: number): T;
  shrink(value: T): T[];
}

export const arb = {
  boolean(): Arbitrary<boolean> {
    return {
      generate: (rng) => rng.next() < 0.5,
      shrink: (v) => (v ? [false] : []),
    };
  },

  integer(min = -100, max = 100): Arbitrary<number> {
    return {
      generate: (rng) => rng.int(min, max),
      shrink(v) {
        const out: number[] = [];
        const target = min <= 0 && max >= 0 ? 0 : min > 0 ? min : max;
        if (v === target) return out;
        out.push(target);
        let cur = v;
        while (Math.abs(cur - target) > 1) {
          cur = target + Math.trunc((cur - target) / 2);
          if (cur !== v && cur !== target) out.push(cur);
        }
        return out;
      },
    };
  },

  double(min = -1000, max = 1000): Arbitrary<number> {
    return {
      generate: (rng) => min + rng.next() * (max - min),
      shrink(v) {
        const target = min <= 0 && max >= 0 ? 0 : min;
        if (Math.abs(v - target) < 1e-9) return [];
        return [target, target + (v - target) / 2, Math.trunc(v)].filter((x) => x >= min && x <= max && x !== v);
      },
    };
  },

  constantFrom<const T extends readonly unknown[]>(...values: T): Arbitrary<T[number]> {
    return {
      generate: (rng) => values[rng.int(0, values.length - 1)]!,
      shrink: (v) => (values.length > 0 && v !== values[0] ? [values[0]!] : []),
    };
  },

  oneOf<T>(...arbs: Arbitrary<T>[]): Arbitrary<T> {
    return {
      generate: (rng, size) => arbs[rng.int(0, arbs.length - 1)]!.generate(rng, size),
      shrink: (v) => arbs.flatMap((a) => a.shrink(v)).slice(0, 12),
    };
  },

  string(opts: { minLength?: number; maxLength?: number; alphabet?: string } = {}): Arbitrary<string> {
    const min = opts.minLength ?? 0;
    const max = opts.maxLength ?? 24;
    const alphabet = opts.alphabet ?? "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_./:?#%&=@! ";
    return {
      generate(rng, size) {
        const cap = Math.max(min, Math.min(max, min + Math.ceil((max - min) * Math.min(1, size / 25))));
        const len = rng.int(min, cap);
        let s = "";
        for (let i = 0; i < len; i++) s += alphabet[rng.int(0, alphabet.length - 1)]!;
        return s;
      },
      shrink(v) {
        if (v.length <= min) return [];
        const out: string[] = [];
        if (min === 0) out.push("");
        const half = Math.max(min, Math.floor(v.length / 2));
        if (half < v.length) {
          out.push(v.slice(0, half));
          out.push(v.slice(v.length - half));
        }
        for (let i = 0; i < Math.min(v.length, 6); i++) {
          const next = v.slice(0, i) + v.slice(i + 1);
          if (next.length >= min) out.push(next);
        }
        return out;
      },
    };
  },

  array<T>(item: Arbitrary<T>, opts: { minLength?: number; maxLength?: number } = {}): Arbitrary<T[]> {
    const min = opts.minLength ?? 0;
    const max = opts.maxLength ?? 16;
    return {
      generate(rng, size) {
        const cap = Math.max(min, Math.min(max, min + Math.ceil((max - min) * Math.min(1, size / 25))));
        const len = rng.int(min, cap);
        return Array.from({ length: len }, () => item.generate(rng, size));
      },
      shrink(v) {
        const out: T[][] = [];
        if (v.length > min) {
          if (min === 0) out.push([]);
          const half = Math.max(min, Math.floor(v.length / 2));
          if (half < v.length) {
            out.push(v.slice(0, half));
            out.push(v.slice(v.length - half));
          }
          for (let i = 0; i < Math.min(v.length, 8); i++) {
            const next = [...v.slice(0, i), ...v.slice(i + 1)];
            if (next.length >= min) out.push(next);
          }
        }
        for (let i = 0; i < Math.min(v.length, 4); i++) {
          for (const shrunk of item.shrink(v[i]!).slice(0, 2)) {
            const copy = v.slice();
            copy[i] = shrunk;
            out.push(copy);
          }
        }
        return out;
      },
    };
  },

  tuple<T extends readonly Arbitrary<unknown>[]>(
    ...arbs: T
  ): Arbitrary<{ [K in keyof T]: T[K] extends Arbitrary<infer V> ? V : never }> {
    type TupleVal = { [K in keyof T]: T[K] extends Arbitrary<infer V> ? V : never };
    return {
      generate: (rng, size) => arbs.map((a) => a.generate(rng, size)) as unknown as TupleVal,
      shrink(v) {
        const out: TupleVal[] = [];
        for (let i = 0; i < arbs.length; i++) {
          for (const s of arbs[i]!.shrink(v[i]).slice(0, 3)) {
            const copy: unknown[] = [...v];
            copy[i] = s;
            out.push(copy as unknown as TupleVal);
          }
        }
        return out;
      },
    };
  },

  record<S extends Record<string, Arbitrary<unknown>>>(
    shape: S,
  ): Arbitrary<{ [K in keyof S]: S[K] extends Arbitrary<infer V> ? V : never }> {
    type Rec = { [K in keyof S]: S[K] extends Arbitrary<infer V> ? V : never };
    const keys = Object.keys(shape) as (keyof S)[];
    return {
      generate(rng, size) {
        const obj = {} as Rec;
        for (const k of keys) obj[k] = shape[k]!.generate(rng, size) as Rec[keyof S];
        return obj;
      },
      shrink(v) {
        const out: Rec[] = [];
        for (const k of keys) {
          for (const s of shape[k]!.shrink(v[k]).slice(0, 2)) {
            out.push({ ...v, [k]: s });
          }
        }
        return out;
      },
    };
  },

  map<A, B>(base: Arbitrary<A>, fn: (a: A) => B): Arbitrary<B> {
    return {
      generate: (rng, size) => fn(base.generate(rng, size)),
      shrink: () => [],
    };
  },
};

export interface PropertyOptions {
  runs?: number;
  seed?: number;
  maxShrinks?: number;
}

const checkOne = <T>(predicate: (value: T) => boolean | void, value: T): Error | null => {
  try {
    const result = predicate(value);
    return result === false ? new Error("Predicate returned false") : null;
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err));
  }
};

export function assertProperty<T>(
  arbitrary: Arbitrary<T>,
  predicate: (value: T) => boolean | void,
  options: PropertyOptions = {},
): void {
  const runs = options.runs ?? 200;
  const seed = options.seed ?? 0x51a7c0de;
  const maxShrinks = options.maxShrinks ?? 60;
  const rng = createRng(seed);

  for (let i = 0; i < runs; i++) {
    const candidate = arbitrary.generate(rng, i + 1);
    let err = checkOne(predicate, candidate);
    if (!err) continue;

    let minimal = candidate;
    let shrinks = 0;
    let improved = true;
    while (improved && shrinks < maxShrinks) {
      improved = false;
      for (const next of arbitrary.shrink(minimal)) {
        const nextErr = checkOne(predicate, next);
        if (nextErr) {
          minimal = next;
          err = nextErr;
          shrinks++;
          improved = true;
          break;
        }
      }
    }
    throw new Error(
      `Property failed after ${i + 1} runs (seed=${seed}, shrinks=${shrinks}).\nCounterexample: ${JSON.stringify(minimal)}\nReason: ${err.message}`,
    );
  }
}

export async function assertAsyncProperty<T>(
  arbitrary: Arbitrary<T>,
  predicate: (value: T) => Promise<boolean | void>,
  options: PropertyOptions = {},
): Promise<void> {
  const runs = options.runs ?? 40;
  const seed = options.seed ?? 0x51a7c0de;
  const rng = createRng(seed);
  for (let i = 0; i < runs; i++) {
    const candidate = arbitrary.generate(rng, i + 1);
    try {
      const ok = await predicate(candidate);
      if (ok === false) throw new Error("Async predicate returned false");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Async property failed after ${i + 1} runs (seed=${seed}).\nCounterexample: ${JSON.stringify(candidate)}\nReason: ${msg}`);
    }
  }
}

export interface ModelCommand<Model, Sut> {
  name: string;
  check?(model: Model): boolean;
  run(model: Model, sut: Sut): void;
}

export function assertModel<Model, Sut>(
  commandsArb: Arbitrary<ModelCommand<Model, Sut>[]>,
  setup: () => { model: Model; sut: Sut; cleanup?: () => void },
  options: PropertyOptions = {},
): void {
  assertProperty(
    commandsArb,
    (commands) => {
      const { model, sut, cleanup } = setup();
      try {
        for (const cmd of commands) {
          if (cmd.check && !cmd.check(model)) continue;
          cmd.run(model, sut);
        }
      } finally {
        cleanup?.();
      }
    },
    options,
  );
}
