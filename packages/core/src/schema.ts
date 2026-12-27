/**
 * The Outcraft parameter schema. One declaration per Original drives:
 * Studio controls, preset validation, React prop types, docs, registry JSON and MCP answers.
 */

interface Base<T> {
  default: T;
  label?: string;
  description?: string;
  /** Visual grouping in Studio and docs. */
  group?: string;
  /** Hidden from Studio (still settable from code). */
  advanced?: boolean;
}

export interface NumberParam extends Base<number> {
  type: "number";
  min: number;
  max: number;
  step?: number;
  unit?: string;
}
export interface ColorParam extends Base<string> { type: "color" }
export interface BooleanParam extends Base<boolean> { type: "boolean" }
export interface SelectParam<O extends string = string> extends Base<O> { type: "select"; options: readonly O[] }
export interface TextParam extends Base<string> { type: "text"; maxLength?: number }
export interface Vec2Param extends Base<readonly [number, number]> { type: "vec2"; min: number; max: number }
export interface ImageParam extends Base<string> { type: "image" }

export type Param = NumberParam | ColorParam | BooleanParam | SelectParam | TextParam | Vec2Param | ImageParam;
export type Schema = Record<string, Param>;

export type ValueOf<P extends Param> =
  P extends NumberParam ? number :
  P extends ColorParam ? string :
  P extends BooleanParam ? boolean :
  P extends SelectParam<infer O> ? O :
  P extends TextParam ? string :
  P extends Vec2Param ? readonly [number, number] :
  P extends ImageParam ? string : never;

export type ParamsOf<S extends Schema> = { -readonly [K in keyof S]: ValueOf<S[K]> };

type Opts<P> = Omit<P, "type" | "default">;

/** Param builders. `p.number(0.5, { min: 0, max: 1 })` */
export const p = {
  number: (value: number, o: Opts<NumberParam>): NumberParam => ({ type: "number", default: value, ...o }),
  color: (value: string, o: Opts<ColorParam> = {}): ColorParam => ({ type: "color", default: value, ...o }),
  boolean: (value: boolean, o: Opts<BooleanParam> = {}): BooleanParam => ({ type: "boolean", default: value, ...o }),
  select: <const O extends string>(value: O, options: readonly O[], o: Omit<Opts<SelectParam<O>>, "options"> = {}): SelectParam<O> =>
    ({ type: "select", default: value, options, ...o }),
  text: (value: string, o: Opts<TextParam> = {}): TextParam => ({ type: "text", default: value, ...o }),
  vec2: (value: readonly [number, number], o: Opts<Vec2Param>): Vec2Param => ({ type: "vec2", default: value, ...o }),
  image: (value: string, o: Opts<ImageParam> = {}): ImageParam => ({ type: "image", default: value, ...o }),
};

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

/** Coerce one value to a param, or return the default when invalid. Never throws. */
export function coerce<P extends Param>(param: P, value: unknown): ValueOf<P> {
  const fallback = param.default as ValueOf<P>;
  switch (param.type) {
    case "number": {
      const n = typeof value === "string" ? Number(value) : value;
      if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
      return Math.min(param.max, Math.max(param.min, n)) as ValueOf<P>;
    }
    case "color":
      return (typeof value === "string" && HEX.test(value) ? normalizeHex(value) : fallback) as ValueOf<P>;
    case "boolean":
      return (typeof value === "boolean" ? value : value === "true" ? true : value === "false" ? false : fallback) as ValueOf<P>;
    case "select":
      return ((param.options as readonly unknown[]).includes(value) ? value : fallback) as ValueOf<P>;
    case "text":
      return (typeof value === "string" ? value.slice(0, param.maxLength ?? 200) : fallback) as ValueOf<P>;
    case "vec2": {
      if (!Array.isArray(value) || value.length !== 2) return fallback;
      const [x, y] = value.map(Number) as [number, number];
      if (!Number.isFinite(x) || !Number.isFinite(y)) return fallback;
      const c = (v: number) => Math.min(param.max, Math.max(param.min, v));
      return [c(x), c(y)] as unknown as ValueOf<P>;
    }
    case "image":
      return (typeof value === "string" && (value === "" || /^(https?:|blob:|data:image\/|\/|\.\.?\/)/.test(value)) ? value : fallback) as ValueOf<P>;
  }
}

export function normalizeHex(hex: string) {
  const h = hex.toLowerCase();
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h;
}

export function defaults<S extends Schema>(schema: S): ParamsOf<S> {
  const out: Record<string, unknown> = {};
  for (const key in schema) out[key] = schema[key]!.default;
  return out as ParamsOf<S>;
}

/** Merge untrusted partial params over a base, validating every value and dropping unknown keys. */
export function resolve<S extends Schema>(schema: S, input: Record<string, unknown> | undefined, base: ParamsOf<S> = defaults(schema)): ParamsOf<S> {
  const out = { ...base } as Record<string, unknown>;
  if (input) for (const key in input) if (Object.hasOwn(schema, key) && input[key] !== undefined) out[key] = coerce(schema[key]!, input[key]);
  return out as ParamsOf<S>;
}

/** Only the keys that differ from defaults. Used for compact presets and URLs. */
export function diff<S extends Schema>(schema: S, params: ParamsOf<S>): Partial<ParamsOf<S>> {
  const out: Record<string, unknown> = {};
  for (const key in schema) {
    const a = params[key] as unknown, b = schema[key]!.default as unknown;
    if (JSON.stringify(a) !== JSON.stringify(b)) out[key] = a;
  }
  return out as Partial<ParamsOf<S>>;
}

/** URL-safe preset encoding: base64url(JSON(diff)). */
export function encodeParams<S extends Schema>(schema: S, params: ParamsOf<S>): string {
  const json = JSON.stringify(diff(schema, params));
  if (json === "{}") return "";
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeParams<S extends Schema>(schema: S, encoded: string | null | undefined): ParamsOf<S> {
  if (!encoded) return defaults(schema);
  try {
    const binary = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return resolve(schema, parsed && typeof parsed === "object" ? parsed : undefined);
  } catch {
    return defaults(schema);
  }
}

/** JSON-schema-ish description for agents and the registry. */
export function describe(schema: Schema) {
  return Object.entries(schema).map(([name, param]) => {
    const { default: value, ...rest } = param;
    return { name, ...rest, default: value };
  });
}
