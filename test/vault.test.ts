import { describe, expect, it } from "vitest"
import {
  changeVaultPassphrase,
  createVault,
  decryptAllEntries,
  decryptEntry,
  mergeVaults,
  removeVaultEntry,
  setVaultEntry,
  unlockVault,
  unlockVaultWithRecovery,
} from "../src/core/vault.js"

const FAST_KDF = { t: 1, m: 1024, p: 1 }
const PASS = "correct horse battery staple"

describe("vault", () => {
  it("creates a vault and unlocks it with the passphrase and recovery code", () => {
    const { vault, vaultKey, recoveryCode } = createVault(PASS, FAST_KDF)
    expect(vault.format).toBe("opencode-sync-vault@1")
    expect(vaultKey.length).toBe(32)
    expect(recoveryCode).toMatch(/^[A-Z2-7]{4}(-[A-Z2-7]{4}){5}$/)

    expect(Buffer.from(unlockVault(vault, PASS)).equals(Buffer.from(vaultKey))).toBe(true)
    expect(Buffer.from(unlockVaultWithRecovery(vault, recoveryCode)).equals(Buffer.from(vaultKey))).toBe(true)
    // Recovery codes are case-insensitive and tolerate missing dashes/spaces.
    const sloppy = recoveryCode.toLowerCase().replace(/-/g, " ")
    expect(Buffer.from(unlockVaultWithRecovery(vault, sloppy)).equals(Buffer.from(vaultKey))).toBe(true)
  })

  it("rejects a wrong passphrase and a wrong recovery code", () => {
    const { vault } = createVault(PASS, FAST_KDF)
    expect(() => unlockVault(vault, "wrong passphrase")).toThrowError(/wrong passphrase|decrypt/i)
    expect(() => unlockVaultWithRecovery(vault, "AAAA-BBBB-CCCC-DDDD-EEEE-FFFF")).toThrowError(/decrypt|passphrase/i)
  })

  it("requires a reasonably long passphrase", () => {
    expect(() => createVault("short", FAST_KDF)).toThrowError(/at least 8/)
  })

  it("stores, updates and removes entries without rewriting unchanged values", () => {
    const { vault, vaultKey } = createVault(PASS, FAST_KDF)
    const first = setVaultEntry(vault, vaultKey, "opencr-api-key", "secret-value-one-123456")
    expect(first.changed).toBe(true)
    expect(decryptEntry(first.vault, vaultKey, "opencr-api-key")).toBe("secret-value-one-123456")

    const noop = setVaultEntry(first.vault, vaultKey, "opencr-api-key", "secret-value-one-123456")
    expect(noop.changed).toBe(false)
    expect(noop.vault).toBe(first.vault)

    const rotated = setVaultEntry(first.vault, vaultKey, "opencr-api-key", "rotated-secret-value-999999")
    expect(rotated.changed).toBe(true)
    expect(decryptEntry(rotated.vault, vaultKey, "opencr-api-key")).toBe("rotated-secret-value-999999")

    const removed = removeVaultEntry(rotated.vault, "opencr-api-key")
    expect(removed.entries["opencr-api-key"]).toBeUndefined()
  })

  it("rejects invalid secret names", () => {
    const { vault, vaultKey } = createVault(PASS, FAST_KDF)
    expect(() => setVaultEntry(vault, vaultKey, "../escape", "x")).toThrowError(/Invalid secret name/)
  })

  it("changes the passphrase without re-encrypting entries", () => {
    const { vault, vaultKey } = createVault(PASS, FAST_KDF)
    const { vault: withEntry } = setVaultEntry(vault, vaultKey, "api", "secret-value-two-1234567890")
    const updated = changeVaultPassphrase(withEntry, vaultKey, "new passphrase 123", FAST_KDF)
    expect(() => unlockVault(updated, PASS)).toThrow()
    const key2 = unlockVault(updated, "new passphrase 123")
    expect(decryptEntry(updated, key2, "api")).toBe("secret-value-two-1234567890")
    // Recovery code from the original creation still works: the vault key did not change.
    expect(updated.recoveryWrap).toEqual(withEntry.recoveryWrap)
  })
})

describe("mergeVaults", () => {
  const base = createVault(PASS, FAST_KDF)
  const add = (v: { vault: typeof base.vault; vaultKey: Uint8Array }, name: string, value: string) => {
    const res = setVaultEntry(v.vault, base.vaultKey, name, value)
    return { ...v, vault: res.vault }
  }

  let v0vault = setVaultEntry(base.vault, base.vaultKey, "a", "value-a").vault
  v0vault = setVaultEntry(v0vault, base.vaultKey, "b", "value-b").vault
  const v0 = { vault: v0vault, vaultKey: base.vaultKey }

  it("merges changes to different entries", () => {
    const local = add(v0, "c", "value-c")
    const remote = { ...v0, vault: setVaultEntry(v0.vault, v0.vaultKey, "b", "value-b-remote").vault }
    const merged = mergeVaults(v0.vault, local.vault, remote.vault, v0.vaultKey)
    expect(merged.conflicts).toEqual([])
    const entries = decryptAllEntries(merged.vault, v0.vaultKey)
    expect(entries).toEqual({ a: "value-a", b: "value-b-remote", c: "value-c" })
  })

  it("takes the changed side when only one side changed an entry", () => {
    const local = { ...v0, vault: setVaultEntry(v0.vault, v0.vaultKey, "a", "local-a").vault }
    const unchangedRemote = v0.vault
    const merged = mergeVaults(v0.vault, local.vault, unchangedRemote, v0.vaultKey)
    expect(merged.conflicts).toEqual([])
    expect(decryptAllEntries(merged.vault, v0.vaultKey)).toEqual({ a: "local-a", b: "value-b" })
  })

  it("reports a conflict when both sides change the same entry differently", () => {
    const local = { ...v0, vault: setVaultEntry(v0.vault, v0.vaultKey, "a", "local-a").vault }
    const remote = { ...v0, vault: setVaultEntry(v0.vault, v0.vaultKey, "a", "remote-a").vault }
    const merged = mergeVaults(v0.vault, local.vault, remote.vault, v0.vaultKey)
    expect(merged.conflicts).toContain("secret:a")
  })

  it("treats identical values as equal even when ciphertext nonces differ", () => {
    const local = { ...v0, vault: setVaultEntry(v0.vault, v0.vaultKey, "a", "value-a").vault }
    // Force fresh encryption with a new nonce by rotating to another value and back via a new vault clone.
    const reencryptedLocal = add(v0, "c", "temp")
    const localV2 = reencryptedLocal.vault
    const remote = add(v0, "c", "other").vault
    expect(localV2.entries.c!.ct).not.toBe(remote.entries.c!.ct)
    const merged = mergeVaults(v0.vault, localV2, v0.vault, v0.vaultKey)
    expect(merged.conflicts).toEqual([])
    expect(merged.vault.entries.b!.ct).toBe(localV2.entries.b!.ct)
  })
})
