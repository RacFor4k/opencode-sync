# opencode-sync — product brief

> Source of truth for the marketing agent. Do not invent features that are not listed here.
> The product is being built right now; avoid claims like "10k users", "battle-tested", specific version numbers or availability dates.

## One-liner

Sync your OpenCode setup — config, skills, agents, commands, `AGENTS.md`, MCP servers — across all your machines through a private GitHub repository, without leaking secrets.

## Longer pitch

Every new laptop means rebuilding your AI coding setup: API keys, MCP servers, custom skills, prompts, keybinds. Copy-pasting dotfiles is fragile and often leaks keys into git.

`opencode-sync` is an OpenCode plugin that:

- creates a **GitHub repository in your own account** on first run (default name `opencode-config`, private by default; user picks name and visibility);
- gives every device its own branch (`sync/<device>`) and opens a **pull request to `main`** — you review and merge config changes like code;
- syncs **global OpenCode artifacts**: `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/`, MCP server definitions;
- **never commits plaintext secrets**. Inline keys are replaced with native OpenCode `{file:...}` references; real values go into an **end-to-end encrypted vault** stored in the same repo. A new device unlocks the vault with one passphrase (plus a one-time recovery code at setup) and the secrets are materialized locally — no manual key copying;
- **asks before enabling MCP servers or plugins** on a new device (installing a plugin or starting an MCP server runs code);
- keeps **device-specific things local**: e.g. an MCP server that only works on Windows is disabled on Linux instead of shipping a broken command; per-device enabled/disabled state is never pushed;
- has a **fail-closed secret scanner** before every push (known vault values, common key patterns) — if something looks like a secret, the push is blocked;
- ships a **TUI experience** inside OpenCode (`/sync`, footer status, confirmation dialogs) and a **CLI** with the same engine;
- uses **no backend, no telemetry, no account**: GitHub is storage, history and review UI.

## What it does NOT do

- does not sync chat sessions, history, SQLite DB, logs or snapshots;
- does not sync OAuth login sessions of providers or MCP servers — you just sign in again on a new device (`/connect`, `/mcps`);
- does not touch project-level configs inside your repositories (those already live in project git);
- cannot recover secrets if both passphrase and recovery code are lost (config and skills are still safe);
- is not a team/enterprise config manager (single user, own repo).

## Target audience

- Developers who use OpenCode on 2+ machines (desktop + laptop, Windows + WSL/macOS/Linux, work + home PC).
- People who already version dotfiles and want the same discipline for their AI coding setup.
- Privacy-conscious users: repo can be private or public; secrets are encrypted client-side either way.
- OpenCode power users who collect skills, agents, commands and MCP servers.

## Key differentiators

| Alternative | Why opencode-sync is different |
| --- | --- |
| Copying `~/.config/opencode` manually / private dotfiles repo | Secrets leak; conflicts; no review; no device-specific overlay |
| Cloud sync (Dropbox/iCloud) | Binary conflicts, no history, no PR review, secrets in plaintext in cloud |
| Dotfiles managers (chezmoi, yadm) | Generic, no OpenCode-aware sanitization, no encrypted secret vault, no MCP confirmation flow |
| OpenCode Console / enterprise features | Team-oriented; opencode-sync is personal, free, self-owned (your GitHub repo) |

## How it works (for copy)

1. Install the plugin into OpenCode.
2. Run `/sync`: pick GitHub account, repo name, visibility; create repo.
3. Plugin sanitizes config, moves keys into an encrypted vault, opens your first PR.
4. On every device install the plugin and connect to the same repo: review the plan, confirm MCP servers, enter the vault passphrase once.
5. Every config change becomes a PR from your device branch. Review the diff, merge it, other devices pull it.

## Security model (accurate wording)

- Repo is private by default; public is opt-in with a warning because configs can contain personal paths and notes even without secrets.
- Secrets are encrypted on-device before leaving it (XChaCha20-Poly1305, vault key wrapped with Argon2id-derived key from the passphrase; recovery code as second wrapping).
- Plaintext secrets never appear in PR diffs, PR descriptions or logs.
- Secret scanner blocks pushes with detected keys.
- Synced config can install packages/plugins and run MCP commands — apply plans require explicit confirmation; PRs are the review gate.

## Naming

- Plugin / npm package: `opencode-sync` (name is free on npm as of 2026-12-31; not published yet).
- Default config repo: `opencode-config`.
- GitHub topic: `opencode-sync`.
- Placeholder URLs in marketing materials: `https://github.com/<owner>/opencode-sync` and `https://github.com/<you>/opencode-config` (do not guess the owner).
- Install command placeholder: `opencode plugin add opencode-sync` (npm publishing pending).

## Tone

Practical, calm, engineering-first. No hype, no "revolutionary", no emoji spam, no "10x". Show concrete problems and concrete diffs. Humor is fine in small doses. Mention limitations honestly — it builds trust.
