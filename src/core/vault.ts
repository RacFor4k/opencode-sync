import { randomBytes, timingSafeEqual } from "node:crypto"
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js"
import { argon2id } from "@noble/hashes/argon2.js"
import { sha256 } from "@noble/hashes/sha2.js"
import { VaultError } from "./errors.js"

export const VAULT_FORMAT = "opencode-sync-vault@1"
const KEY_BYTES = 32
const NONCE_BYTES = 24
const SALT_BYTES = 16

export interface KdfParams {
  t: number
  m: number
  p: number
}

export const DEFAULT_KDF: KdfParams = { t: 3, m: 65536, p: 1 }

export interface KdfRecord extends KdfParams {
  name: "argon2id"
  salt: string
}

export interface CipherRecord {
  nonce: string
  ct: string
}

export interface VaultFile {
  format: typeof VAULT_FORMAT
  kdf: KdfRecord
  /** Vault key wrapped by the passphrase-derived key. */
  keyWrap: CipherRecord
  /** Vault key wrapped by a key derived from the one-time recovery code. */
  recoveryWrap: CipherRecord
  /** Per-secret ciphertext, keyed by the slug used in the `{file:...}` reference. */
  entries: Record<string, CipherRecord>
}

export interface CreatedVault {
  vault: VaultFile
  vaultKey: Uint8Array
  recoveryCode: string
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

function toB64(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64")
}

function fromB64(text: string): Uint8Array {
  return new Uint8Array(Buffer.from(text, "base64"))
}

function encrypt(key: Uint8Array, plaintext: Uint8Array, aad: string): CipherRecord {
  const nonce = randomBytes(NONCE_BYTES)
  const cipher = xchacha20poly1305(key, nonce, encoder.encode(aad))
  const ct = cipher.encrypt(plaintext)
  return { nonce: toB64(nonce), ct: toB64(ct) }
}

function decrypt(key: Uint8Array, record: CipherRecord, aad: string): Uint8Array {
  try {
    const nonce = fromB64(record.nonce)
    const ct = fromB64(record.ct)
    const cipher = xchacha20poly1305(key, nonce, encoder.encode(aad))
    return cipher.decrypt(ct)
  } catch {
    throw new VaultError("VAULT_BAD_PASSPHRASE", "Could not decrypt the vault (wrong passphrase or corrupted vault)")
  }
}

function derivePassphraseKey(passphrase: string, kdf: KdfRecord): Uint8Array {
  try {
    return argon2id(encoder.encode(passphrase), fromB64(kdf.salt), {
      t: kdf.t,
      m: kdf.m,
      p: kdf.p,
      dkLen: KEY_BYTES,
      maxmem: Math.max(kdf.m * 2, 64 * 1024 * 1024),
    })
  } catch {
    throw new VaultError("BAD_INPUT", "Could not derive a key from the passphrase (invalid KDF parameters)")
  }
}

const KEY_WRAP_AAD = "opencode-sync:key-wrap:v1"
const RECOVERY_WRAP_AAD = "opencode-sync:recovery-wrap:v1"
const entryAad = (name: string) => `opencode-sync:entry:v1:${name}`

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

function encodeBase32(bytes: Uint8Array): string {
  let bits = 0
  let value = 0
  let out = ""
  for (const byte of bytes) {
    value = (value << 8) | byte
    bits += 8
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31]
  return out
}

export function normalizeRecoveryCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z2-7]/g, "")
}

function formatRecoveryCode(raw: string): string {
  return raw
    .replace(/(.{4})/g, "$1-")
    .replace(/-$/, "")
}

function generateRecoveryCode(): string {
  // 15 random bytes -> 120 bits -> 24 base32 chars -> 6 groups of 4.
  return formatRecoveryCode(encodeBase32(randomBytes(15)).slice(0, 24))
}

function recoveryKey(code: string): Uint8Array {
  const normalized = normalizeRecoveryCode(code)
  if (normalized.length < 20) {
    throw new VaultError("VAULT_BAD_PASSPHRASE", "Recovery code looks too short")
  }
  return sha256(encoder.encode(`opencode-sync:recovery:${normalized}`))
}

function isKdfRecord(value: unknown): value is KdfRecord {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  return v.name === "argon2id" && typeof v.salt === "string" && typeof v.t === "number" && typeof v.m === "number" && typeof v.p === "number"
}

export function isVaultFile(value: unknown): value is VaultFile {
  if (!value || typeof value !== "object") return false
  const v = value as Record<string, unknown>
  const wrapOk = (w: unknown) =>
    !!w && typeof w === "object" && typeof (w as Record<string, unknown>).nonce === "string" && typeof (w as Record<string, unknown>).ct === "string"
  if (v.format !== VAULT_FORMAT) return false
  if (!isKdfRecord(v.kdf) || !wrapOk(v.keyWrap) || !wrapOk(v.recoveryWrap)) return false
  if (!v.entries || typeof v.entries !== "object" || Array.isArray(v.entries)) return false
  return Object.values(v.entries as Record<string, unknown>).every(wrapOk)
}

export function parseVault(text: string): VaultFile {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new VaultError("VAULT_NOT_FOUND", "secrets.enc is not valid JSON")
  }
  if (!isVaultFile(value)) throw new VaultError("VAULT_NOT_FOUND", "secrets.enc has an unsupported vault format")
  return value
}

export function serializeVault(vault: VaultFile): string {
  const entries = Object.fromEntries(Object.entries(vault.entries).sort(([a], [b]) => a.localeCompare(b)))
  return JSON.stringify({ ...vault, entries }, null, 2) + "\n"
}

export function createVault(passphrase: string, kdf: KdfParams = DEFAULT_KDF): CreatedVault {
  if (passphrase.length < 8) {
    throw new VaultError("BAD_INPUT", "Vault passphrase must be at least 8 characters")
  }
  const vaultKey = randomBytes(KEY_BYTES)
  const salt = randomBytes(SALT_BYTES)
  const kdfRecord: KdfRecord = { name: "argon2id", salt: toB64(salt), ...kdf }
  const passphraseKey = derivePassphraseKey(passphrase, kdfRecord)
  const recoveryCode = generateRecoveryCode()
  const vault: VaultFile = {
    format: VAULT_FORMAT,
    kdf: kdfRecord,
    keyWrap: encrypt(passphraseKey, vaultKey, KEY_WRAP_AAD),
    recoveryWrap: encrypt(recoveryKey(recoveryCode), vaultKey, RECOVERY_WRAP_AAD),
    entries: {},
  }
  return { vault, vaultKey: new Uint8Array(vaultKey), recoveryCode }
}

export function unlockVault(vault: VaultFile, passphrase: string): Uint8Array {
  const key = derivePassphraseKey(passphrase, vault.kdf)
  const vaultKey = decrypt(key, vault.keyWrap, KEY_WRAP_AAD)
  if (vaultKey.length !== KEY_BYTES) {
    throw new VaultError("VAULT_BAD_PASSPHRASE", "Vault key has an unexpected length")
  }
  return new Uint8Array(vaultKey)
}

export function unlockVaultWithRecovery(vault: VaultFile, recoveryCode: string): Uint8Array {
  const key = recoveryKey(recoveryCode)
  const vaultKey = decrypt(key, vault.recoveryWrap, RECOVERY_WRAP_AAD)
  return new Uint8Array(vaultKey)
}

export function changeVaultPassphrase(vault: VaultFile, vaultKey: Uint8Array, newPassphrase: string, kdf: KdfParams = DEFAULT_KDF): VaultFile {
  if (newPassphrase.length < 8) throw new VaultError("BAD_INPUT", "Vault passphrase must be at least 8 characters")
  const kdfRecord: KdfRecord = { name: "argon2id", salt: toB64(randomBytes(SALT_BYTES)), ...kdf }
  const key = derivePassphraseKey(newPassphrase, kdfRecord)
  return { ...vault, kdf: kdfRecord, keyWrap: encrypt(key, vaultKey, KEY_WRAP_AAD) }
}

export function decryptEntry(vault: VaultFile, vaultKey: Uint8Array, name: string): string | undefined {
  const record = vault.entries[name]
  if (!record) return undefined
  return decoder.decode(decrypt(vaultKey, record, entryAad(name)))
}

/** Returns the same vault object when the value did not change, to keep git diffs stable. */
export function setVaultEntry(
  vault: VaultFile,
  vaultKey: Uint8Array,
  name: string,
  value: string,
): { vault: VaultFile; changed: boolean } {
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
    throw new VaultError("BAD_INPUT", `Invalid secret name: ${name}`)
  }
  const existing = vault.entries[name]
  if (existing) {
    try {
      const current = decoder.decode(decrypt(vaultKey, existing, entryAad(name)))
      if (current === value) return { vault, changed: false }
    } catch {
      // fall through and overwrite with the new value
    }
  }
  const entries = { ...vault.entries, [name]: encrypt(vaultKey, encoder.encode(value), entryAad(name)) }
  return { vault: { ...vault, entries }, changed: true }
}

export function removeVaultEntry(vault: VaultFile, name: string): VaultFile {
  if (!(name in vault.entries)) return vault
  const entries = { ...vault.entries }
  delete entries[name]
  return { ...vault, entries }
}

export function decryptAllEntries(vault: VaultFile, vaultKey: Uint8Array): Record<string, string> {
  const out: Record<string, string> = {}
  for (const name of Object.keys(vault.entries).sort()) {
    const value = decryptEntry(vault, vaultKey, name)
    if (value !== undefined) out[name] = value
  }
  return out
}

function sameCipher(a: CipherRecord | undefined, b: CipherRecord | undefined): boolean {
  return !!a && !!b && a.nonce === b.nonce && a.ct === b.ct
}

function sameWrap(a: VaultFile, b: VaultFile): boolean {
  return (
    a.kdf.name === b.kdf.name &&
    a.kdf.salt === b.kdf.salt &&
    a.kdf.t === b.kdf.t &&
    a.kdf.m === b.kdf.m &&
    a.kdf.p === b.kdf.p &&
    sameCipher(a.keyWrap, b.keyWrap) &&
    sameCipher(a.recoveryWrap, b.recoveryWrap)
  )
}

export interface VaultMergeResult {
  vault: VaultFile
  conflicts: string[]
}

/**
 * Three-way merge of vaults. Ciphertext changes when a value is rotated, so entries
 * are compared by decrypted plaintext. `base`/`local`/`remote` are full vault files.
 */
export function mergeVaults(
  base: VaultFile | undefined,
  local: VaultFile,
  remote: VaultFile | undefined,
  vaultKey: Uint8Array | undefined,
): VaultMergeResult {
  if (!remote) return { vault: local, conflicts: [] }
  if (!base) {
    if (serializeVault(local) === serializeVault(remote)) return { vault: local, conflicts: [] }
    // No common ancestor: only safe when one side is empty (fresh vault).
    const emptyLocal = Object.keys(local.entries).length === 0
    const emptyRemote = Object.keys(remote.entries).length === 0
    if (emptyLocal) return { vault: remote, conflicts: [] }
    if (emptyRemote) return { vault: local, conflicts: [] }
    return { vault: local, conflicts: ["secrets.enc"] }
  }
  if (serializeVault(local) === serializeVault(remote)) return { vault: local, conflicts: [] }
  if (serializeVault(local) === serializeVault(base)) return { vault: remote, conflicts: [] }
  if (serializeVault(remote) === serializeVault(base)) return { vault: local, conflicts: [] }

  const conflicts: string[] = []
  const plaintext = (vault: VaultFile | undefined, name: string): string | undefined => {
    if (!vault || !vaultKey) return undefined
    try {
      return decryptEntry(vault, vaultKey, name)
    } catch {
      return undefined
    }
  }

  if (!vaultKey) return { vault: local, conflicts: ["secrets.enc"] }

  const names = new Set<string>([
    ...Object.keys(base.entries),
    ...Object.keys(local.entries),
    ...Object.keys(remote.entries),
  ])
  const entries: Record<string, CipherRecord> = {}
  for (const name of [...names].sort()) {
    const b = plaintext(base, name)
    const l = plaintext(local, name)
    const r = plaintext(remote, name)
    let chosen: string | undefined
    if (l === r) chosen = l
    else if (l === b) chosen = r
    else if (r === b) chosen = l
    else {
      conflicts.push(`secret:${name}`)
      chosen = l
    }
    if (chosen === undefined) continue
    const localMatches = l === chosen && local.entries[name]
    const remoteMatches = r === chosen && remote.entries[name]
    const baseMatches = b === chosen && base.entries[name]
    entries[name] = (localMatches || remoteMatches || baseMatches || local.entries[name]!) as CipherRecord
  }

  const localChanged = !sameWrap(local, base)
  const remoteChanged = !sameWrap(remote, base)
  let wrapSource: VaultFile
  if (sameWrap(local, remote)) wrapSource = local
  else if (localChanged && !remoteChanged) wrapSource = local
  else if (remoteChanged && !localChanged) wrapSource = remote
  else {
    conflicts.push("vault:passphrase")
    wrapSource = local
  }

  return {
    vault: { ...wrapSource, entries },
    conflicts,
  }
}

/** Constant-time helper for tests/tools that compare recovery codes. */
export function safeEqualText(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  return ab.length === bb.length && timingSafeEqual(ab, bb)
}
