import fs from "node:fs"
import path from "node:path"
import { parseJsonc } from "./json.js"
import { atomicWriteFile, type Snapshot } from "./snapshot.js"

/** Matches OpenCode's native value references that are already safe to commit. */
export const REF_RE = /^\{(?:env|file|identity):[^}]+\}$/

const SECRET_KEY_RE =
  /^(api[-_]?key|apikey|token|access[-_]?token|refresh[-_]?token|id[-_]?token|auth[-_]?token|secret|client[-_]?secret|password|passwd|private[-_]?key|access[-_]?key|secret[-_]?key|authorization|proxy[-_]?authorization|cookie|set[-_]?cookie|x-api-key|api-key|x-auth-token|bearer|auth)$/i

const SECRET_ENV_RE =
  /(^|[_-])(API_?KEY|TOKEN|SECRET|PASSWORD|PASSWD|PRIVATE_KEY|ACCESS_KEY|CREDENTIALS?|AUTH)([_-]|$)/i

const SECRET_VALUE_PATTERNS: RegExp[] = [
  /(?:^|[^A-Za-z0-9])sk-[A-Za-z0-9_-]{10,}/,
  /\bgh[pousr]_[A-Za-z0-9]{20,}/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}/,
  /\bAIza[0-9A-Za-z_-]{20,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/,
  /^Bearer\s+[A-Za-z0-9._~+/-]{16,}=*$/,
]

const GENERIC_WORDS = new Set([
  "providers",
  "provider",
  "mcp",
  "servers",
  "server",
  "identities",
  "identity",
  "settings",
  "environment",
  "headers",
  "header",
  "oauth",
  "models",
  "model",
  "variants",
  "variant",
  "options",
  "option",
  "body",
  "config",
])

function shannonEntropy(text: string): number {
  const counts = new Map<string, number>()
  for (const ch of text) counts.set(ch, (counts.get(ch) ?? 0) + 1)
  let entropy = 0
  for (const count of counts.values()) {
    const p = count / text.length
    entropy -= p * Math.log2(p)
  }
  return entropy
}

/** Token-shaped opaque string: long, mixed letters/digits, high entropy, no path/url punctuation. */
export function looksLikeOpaqueToken(value: string): boolean {
  if (value.length < 24 || value.length > 256) return false
  if (!/^[A-Za-z0-9+/=_-]+$/.test(value)) return false
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) return false
  return shannonEntropy(value) >= 3.6
}

export function looksLikeSecretValue(value: string): boolean {
  if (typeof value !== "string" || value.length < 12) return false
  if (REF_RE.test(value.trim())) return false
  if (SECRET_VALUE_PATTERNS.some((re) => re.test(value))) return true
  return looksLikeOpaqueToken(value)
}

export function isSensitiveName(name: string): boolean {
  const trimmed = name.trim().replace(/^["']|["']$/g, "")
  if (SECRET_KEY_RE.test(trimmed)) return true
  // Environment variables and header names: MCP_API_KEY, GITHUB_TOKEN, X-Auth-Token, ...
  if (SECRET_ENV_RE.test(trimmed.replace(/[-.]/g, "_"))) return true
  return false
}

function kebab(segment: string): string {
  return segment
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase()
}

/** Deterministic secret slug derived from its config path. */
export function slugForPath(configPath: string[]): string {
  const segments = configPath.filter((s) => s.length > 0 && !/^\d+$/.test(s))
  const leaf = segments[segments.length - 1] ?? "secret"
  const scoped = segments.slice(0, -1).filter((s) => !GENERIC_WORDS.has(s.toLowerCase()))
  const parts = [...scoped.slice(-2), leaf].map(kebab).filter(Boolean)
  let slug = parts.join("-").slice(0, 64).replace(/-+$/g, "")
  if (!slug || !/^[a-z0-9]/.test(slug)) slug = `secret-${slug}`.slice(0, 64)
  return slug
}

export interface DiscoveredSecret {
  name: string
  value: string
  /** Config path as a dotted string, e.g. providers.opencr.settings.apiKey */
  origin: string
}

export interface SanitizeResult {
  config: unknown
  secrets: DiscoveredSecret[]
  warnings: string[]
}

/**
 * Short plain words under sensitive-looking keys (for example `"auth": "oauth"`)
 * are not credentials. Shared by the sanitizer and the scanner so they never disagree.
 */
export function isNonSecretLiteral(key: string, value: string): boolean {
  if (!isSensitiveName(key)) return false
  if (looksLikeSecretValue(value)) return false
  return value.length < 6 && !/[0-9]/.test(value) && /^(true|false|null|none|auto|oauth|key|bearer|basic|env|file|disabled|enabled)$/i.test(value)
}

export interface SanitizeOptions {
  makeRef?: (name: string) => string
}

/**
 * Returns a deep copy of a config object where inline secrets are replaced with
 * `{file:...}` references. The input object is never mutated.
 */
export function sanitizeConfig(config: unknown, options: SanitizeOptions = {}): SanitizeResult {
  const makeRef = options.makeRef ?? ((name: string) => `{file:~/.config/opencode/secrets/${name}}`)
  const secrets: DiscoveredSecret[] = []
  const usedSlugs = new Map<string, string>() // slug -> value
  const warnings: string[] = []

  const register = (secretPath: string[], value: string): string => {
    const baseSlug = slugForPath(secretPath)
    let slug = baseSlug
    let suffix = 2
    while (usedSlugs.has(slug) && usedSlugs.get(slug) !== value) {
      slug = `${baseSlug}-${suffix++}`
    }
    if (!usedSlugs.has(slug)) {
      usedSlugs.set(slug, value)
      secrets.push({ name: slug, value, origin: secretPath.join(".") })
    }
    return makeRef(slug)
  }

  const walk = (value: unknown, configPath: string[]): unknown => {
    if (Array.isArray(value)) return value.map((item, i) => walk(item, [...configPath, String(i)]))
    if (value && typeof value === "object") {
      const out: Record<string, unknown> = {}
      for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
        if (key === "$schema") {
          out[key] = child
          continue
        }
        if (typeof child === "string") {
          out[key] = walkString(child, key, [...configPath, key])
          continue
        }
        out[key] = walk(child, [...configPath, key])
      }
      return out
    }
    return value
  }

  const walkString = (value: string, key: string, configPath: string[]): string => {
    if (value.length === 0) return value
    if (REF_RE.test(value.trim())) return value
    const sensitiveKey = isSensitiveName(key)
    const sensitiveValue = looksLikeSecretValue(value)
    if (!sensitiveKey && !sensitiveValue) return value
    if (isNonSecretLiteral(key, value)) return value
    const ref = register(configPath, value)
    return ref
  }

  const sanitized = walk(config, [])
  return { config: sanitized, secrets, warnings }
}

/** Names of secrets referenced via {file:~/.config/opencode/secrets/<name>} anywhere in the config. */
export function extractSecretRefs(config: unknown): string[] {
  const names = new Set<string>()
  const re = /^\{file:(?:~\/|[A-Za-z]:[\\/]|.*[\\/])?\.config[\\/]opencode[\\/]secrets[\\/]([a-z0-9][a-z0-9._-]*)\}$/
  const walk = (value: unknown) => {
    if (typeof value === "string") {
      const m = value.trim().match(re)
      if (m) names.add(m[1]!)
      return
    }
    if (Array.isArray(value)) {
      value.forEach(walk)
      return
    }
    if (value && typeof value === "object") {
      for (const child of Object.values(value as Record<string, unknown>)) walk(child)
    }
  }
  walk(config)
  return [...names].sort()
}

export interface LeakFinding {
  path: string
  rule: string
  detail: string
}

/** JSON-aware check that catches unsanitized sensitive fields before they reach git. */
export function findSensitiveConfigFields(value: unknown, configPath: string[] = []): LeakFinding[] {
  const findings: LeakFinding[] = []
  const walk = (node: unknown, current: string[]) => {
    if (Array.isArray(node)) {
      node.forEach((item, i) => walk(item, [...current, String(i)]))
      return
    }
    if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        if (key === "$schema") continue
        if (typeof child === "string") {
          if (child.length === 0 || REF_RE.test(child.trim())) continue
          if (isNonSecretLiteral(key, child)) continue
          if (isSensitiveName(key) || looksLikeSecretValue(child)) {
            findings.push({ path: [...current, key].join("."), rule: "sensitive-field", detail: `field "${key}" contains an inline secret` })
          }
          continue
        }
        walk(child, [...current, key])
      }
    }
  }
  walk(value, configPath)
  return findings
}

function maskValue(value: string): string {
  if (value.length <= 6) return "***"
  return `${value.slice(0, 3)}…${value.slice(-2)} (${value.length} chars)`
}

const SCAN_PATTERNS: Array<{ rule: string; regex: RegExp }> = [
  { rule: "github-token", regex: /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/ },
  { rule: "openai-style-key", regex: /\bsk-[A-Za-z0-9_-]{16,}\b/ },
  { rule: "aws-access-key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { rule: "slack-token", regex: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/ },
  { rule: "google-api-key", regex: /\bAIza[0-9A-Za-z_-]{30,}\b/ },
  { rule: "private-key", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { rule: "jwt", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
]

/**
 * Fail-closed scan of everything that would be pushed. Finds known vault values,
 * token-shaped strings and unsanitized config fields. Only metadata is returned;
 * matched values are never included in findings.
 */
export function scanSnapshotForSecrets(snapshot: Snapshot, knownSecrets: string[]): LeakFinding[] {
  const findings: LeakFinding[] = []
  const known = [...new Set(knownSecrets.filter((v) => typeof v === "string" && v.length >= 8))]
  for (const [rel, buf] of snapshot) {
    if (!rel.startsWith("global/")) continue
    if (buf.includes(0)) continue // binary asset
    const text = buf.toString("utf8")
    for (const secret of known) {
      if (text.includes(secret)) {
        findings.push({ path: rel, rule: "known-secret", detail: `contains a value from the vault (${maskValue(secret)})` })
      }
    }
    for (const { rule, regex } of SCAN_PATTERNS) {
      const match = text.match(regex)
      if (match) {
        findings.push({ path: rel, rule, detail: `matches ${rule} (${maskValue(match[0])})` })
      }
    }
    if (rel.endsWith(".json") || rel.endsWith(".jsonc")) {
      try {
        const parsed = parseJsonc(text, rel)
        for (const leak of findSensitiveConfigFields(parsed)) {
          findings.push({ path: rel, rule: leak.rule, detail: `${leak.path}: ${leak.detail}` })
        }
      } catch {
        // invalid JSON is reported by the config parser elsewhere; pattern scan already ran
      }
    }
  }
  return findings
}

export function materializeSecrets(entries: Record<string, string>, secretsDir: string): string[] {
  fs.mkdirSync(secretsDir, { recursive: true })
  const written: string[] = []
  for (const [name, value] of Object.entries(entries)) {
    if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) continue
    atomicWriteFile(path.join(secretsDir, name), value, 0o600)
    written.push(name)
  }
  return written
}
