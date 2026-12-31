# Architecture notes

## Pieces

| File | Role |
| --- | --- |
| `src/core/paths.ts` | Default config/data directories, repo/branch names |
| `src/core/snapshot.ts` | `Snapshot = Map<repoPath, Buffer>`, directory IO, atomic writes, file diffs |
| `src/core/layout.ts` | Local collection (`global/...`), apply-to-local, overlay injection, MCP portability, generated files, config/plugin/MCP deltas |
| `src/core/secrets.ts` | Sensitive-name/value detection, `{file:...}` sanitization, ref extraction, fail-closed scanner, secret materialization |
| `src/core/vault.ts` | Vault format, Argon2id + XChaCha20-Poly1305, recovery code, entry ops, three-way vault merge |
| `src/core/merge.ts` | Semantic JSON three-way merge and snapshot merge with conflict reporting |
| `src/core/git.ts` | Git CLI wrapper: clone/fetch, snapshot read at ref, snapshot commit + force-push of device branch, env-injected HTTPS auth |
| `src/core/forge.ts` / `github.ts` | Forge interface + GitHub REST implementation (repo, topics, PRs, merge) |
| `src/core/engine.ts` | Orchestrator: setup, attach, unlock, pull/apply, sync, merge, status, locks |
| `src/core/describe.ts` | Change plans, PR title/body, summaries |
| `src/cli.ts` | Interactive CLI over the engine |
| `src/rpc.ts` | RPC contract shared by server and TUI |
| `src/index.ts` | OpenCode server plugin: RPC handlers, token resolution, optional auto-sync |
| `src/tui.tsx` | OpenCode TUI plugin: commands, dialogs, footer slot, attach/create wizards |

## Sync algorithm (`SyncEngine.syncNow`)

1. Acquire `sync.lock` in the data directory.
2. Resolve the GitHub token, build `SyncEngine`, clone/fetch `origin/main` into `<dataDir>/repos/<owner>__<name>`.
3. If this device attached but has not applied the repo yet: plan incoming (empty base → main), require confirmations for MCP/plugins, apply main to local (keeping extra local files), save baseline.
4. If `main` moved since the baseline:
   - Build an incoming plan: files, MCP delta, plugin delta, vault entry delta, confirmation flags.
   - If MCP/plugins need confirmation and flags are missing → return `{status:"needs_confirmation", plan}` without touching local config.
   - Collect the local snapshot. `secrets.enc` is merged by decrypting entries and comparing plaintext (ciphertext nonces change on every write): `base`, `local`, `remote`.
   - Merge with `mergeSnapshots(base, local, remote)`: JSON for `opencode.json(c)`/`cli.json` per key; other files per file; generated `README.md`/`sync.json` excluded and regenerated. Conflicts throw `SyncError("CONFLICT")`.
   - Apply merged snapshot locally with previous-baseline-aware deletion, materialize secrets, save baseline = `main`.
5. Collect local snapshot (fresh, sanitized):
   - Parse main config → strip device-local `mcp.servers.*.disabled` → `sanitizeConfig` replaces inline secrets with `{file:~/.config/opencode/secrets/<slug>}` → new secrets and edited secret files are written into the vault.
   - Snapshot includes `global/...`, `secrets.enc`, generated `README.md` and `sync.json` (manifest createdAt preserved from `main`).
   - Normalize local config on disk (sanitized JSON + overlay flags), auto-disable non-portable MCP servers.
6. Fail-closed scan of the snapshot. If findings remain → `{status:"blocked", findings}` (no branch changes).
7. If snapshot differs from `main`: push a single snapshot commit to `sync/<device>` (force-push; branch is owned by the device) with the token in env-provided git config, create/update the PR with a summary that never contains secret values.
8. If `merge` was requested, merge the PR via the forge, fetch `main` again until the merge commit appears, replace baseline.

`applyIncoming` reuses the attach/update branch of the same logic without push.

## Device-local overlay

`overlay.json` in the data directory holds:

```json
{
  "mcpDisabled": { "atlassian": true, "windows-mcp": true },
  "needsAttention": { "windows-mcp": "executable not found on this machine: ..." }
}
```

- Seeded from the existing local config's `disabled` flags at setup/attach.
- `disabled` is stripped from shared snapshots (`stripLocalConfigFields`) and injected into the local config on apply (`applyLocalSnapshot`).
- On apply, each server without an explicit overlay decision is checked for portability: absolute/`PATH` lookup for local commands, URL shape for remote. Non-portable servers are disabled locally and recorded in `needsAttention`.
- `setMcpDisabled` updates the overlay and rewrites only the local config.

## Vault format

`secrets.enc`:

```json
{
  "format": "opencode-sync-vault@1",
  "kdf": { "name": "argon2id", "salt": "b64", "t": 3, "m": 65536, "p": 1 },
  "keyWrap": { "nonce": "b64", "ct": "b64" },
  "recoveryWrap": { "nonce": "b64", "ct": "b64" },
  "entries": { "<slug>": { "nonce": "b64", "ct": "b64" } }
}
```

- `keyWrap` encrypts the random 32-byte vault key with the Argon2id-derived passphrase key (AAD `opencode-sync:key-wrap:v1`).
- `recoveryWrap` encrypts the vault key with SHA-256(`opencode-sync:recovery:<normalized 24-char base32 code>`), 120 bits of entropy (AAD `opencode-sync:recovery-wrap:v1`).
- Each entry is XChaCha20-Poly1305 with AAD `opencode-sync:entry:v1:<slug>`.
- Local copies: `vault.json` (same JSON) and `vault.key` (raw 32-byte key, base64, mode 0600).
- `setVaultEntry` returns the same vault object when the plaintext is unchanged, so syncing without secret edits produces no diff.
- `mergeVaults` compares decrypted plaintext per entry, merges wrapping metadata separately, and reports `secret:<name>` / `vault:passphrase` conflicts.

## Snapshot & merge semantics

- Snapshots contain whole files relative to the repo root; baseline is mirrored under `<dataDir>/baseline/` and also lives in git as the last synced `main`.
- `diffSnapshots` is used for local/incoming plans and PR bodies; generated files (`README.md`, `sync.json`) are excluded from user-facing plan file lists.
- `mergeJson3` per key: equal sides win; a side equal to base yields the other side; objects recurse (including two objects added under a new key); arrays/scalars changed differently are conflicts; delete-vs-edit is a conflict.
- Files deleted on one side and untouched on the other are deleted in the merge; binary files follow the same per-file rules.
- `README.md` and `sync.json` are never merged; they are regenerated with the manifest from `main` (or the local state's `createdAt` on the very first push).

## Testing

`test/helpers.ts` implements `LocalForge`: an in-memory repo/PR registry backed by real bare git repositories (`git init --bare`, branches, pushes via the engine's `Git`, PR "merge" = update `refs/heads/main` to the branch SHA). This exercises actual commit/push/fetch/read code paths and multi-device flows without network access.
