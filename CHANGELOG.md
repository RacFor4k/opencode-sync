# Changelog

## 0.1.1

- Published as `@racfor/opencode-sync` on npm (the unscoped `opencode-sync` name is rejected by npm as too similar to an existing package).
- README: npm badges, install from npm, links to the landing page and architecture write-up. Valid `bin` path for the CLI.

## 0.1.0 — first public release

First public cut.

### Added

- OpenCode V2 plugin with a server part (RPC handlers), TUI part (`/sync`, `/sync-setup`, `/sync-status`, footer status, dialogs) and an `opencode-sync` CLI sharing the same engine.
- Onboarding: create a GitHub repository (name, visibility, owner, private by default) or attach to an existing `opencode-config` repository discovered by name/topic.
- Repo layout `global/` (`opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/`), `secrets.enc`, `sync.json`, generated `README.md`.
- Device branches `sync/<hostname>-<id>` with a single snapshot commit, automatic PR creation/update and merge support.
- Secret sanitizer: inline keys/tokens become `{file:~/.config/opencode/secrets/<slug>}` references; existing `{env:...}`/`{file:...}` references are preserved.
- End-to-end encrypted vault: XChaCha20-Poly1305 entries, random 256-bit vault key, Argon2id-wrapped by passphrase, 120-bit recovery code wrap, passphrase change, three-way vault merge.
- Fail-closed secret scanner with masked findings and a path allowlist for token patterns in documentation.
- Semantic three-way JSON merge, per-file merge for other content, conflict reporting, named-secret diffs; incoming MCP servers and newly added plugins require confirmation.
- Device-local MCP overlay (enabled/disabled flags) and portability checks that auto-disable MCP servers that cannot run on the current machine.
- Optional background sync via plugin options `autoSync` / `autoSyncIntervalMinutes`.
- 42 tests covering vault crypto/merge, sanitizer/scanner, JSON merge, layout/portability, plugin wiring and multi-device end-to-end flows against a local bare-git forge.

### Known limitations

- TUI + CLI only; no Desktop GUI part yet.
- Vault key is stored in a 0600 local file, not the OS keychain yet.
- JSONC comments are not preserved; configs are normalized to canonical JSON.
- GitHub.com only; OAuth provider/MCP sessions and project-level configs are not synced.
