import { parse, printParseErrorCode, type ParseError } from "jsonc-parser"
import { SyncError } from "./errors.js"

/** Parse JSON or JSONC and throw a readable error with the failing position. */
export function parseJsonc<T = unknown>(text: string, label = "config"): T {
  const errors: ParseError[] = []
  const value = parse(text, errors, { allowTrailingComma: true, disallowComments: false })
  if (errors.length > 0) {
    const first = errors[0]!
    throw new SyncError(
      "CONFIG_PARSE_ERROR",
      `${label} is not valid JSON/JSONC: ${printParseErrorCode(first.error)} at offset ${first.offset}`,
    )
  }
  return value as T
}

/** Deterministic pretty JSON used both for repo files and for normalized local configs. */
export function stringifyCanonical(value: unknown): string {
  return JSON.stringify(sortKeysDeep(value), null, 2) + "\n"
}

export function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeysDeep)
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const v = (value as Record<string, unknown>)[key]
      if (v !== undefined) out[key] = sortKeysDeep(v)
    }
    return out
  }
  return value
}

export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== typeof b) return false
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false
    return a.every((v, i) => deepEqual(v, b[i]))
  }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const ak = Object.keys(a as Record<string, unknown>)
    const bk = Object.keys(b as Record<string, unknown>)
    if (ak.length !== bk.length) return false
    return ak.every(
      (k) =>
        Object.prototype.hasOwnProperty.call(b, k) &&
        deepEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]),
    )
  }
  return false
}
