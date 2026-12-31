# Reddit — r/selfhosted (Megathread first, standalone post later)

> **Status:** Draft. Do not post until the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` is published to npm (pending as of 2026-12-31) and `opencode plugin add @racfor/opencode-sync` works on a clean machine.
> - [ ] `RacFor4k` replaced with your GitHub username.
> - [ ] You have read `https://www.reddit.com/r/selfhosted/about/rules` and the current pinned threads **today**.

---

## Posting notes (read first — r/selfhosted has a specific culture)

- **Rules status:** not directly verified (Reddit blocks automated fetching). A third-party compilation of subreddit rules (Okara, rules read Sep 2026) reports:
  - Self-hosted projects can be promoted **in moderation if production-ready and documented**.
  - Projects **younger than 3 months** (from first public commit/post) belong in the **New Project Megathread** (pinned), not as standalone posts.
  - **Wednesdays** allow tools for self-hosters, correctly flaired, even if they are not themselves self-hosted.
  - **Action:** check the pinned megathread and the sidebar before posting. If anything is ambiguous, modmail first. The megathread route is the right first move for a brand-new project.
- **Culture fit — be honest about the boundary:** r/selfhosted readers will correctly point out that GitHub is not self-hosted. Don't oversell. The honest pitch is: *no vendor, no account on someone's sync service, no telemetry, your data is plain files in a git repo you control and can clone anywhere.* Say that in the first sentence and you'll be treated fairly; pretend it's "self-hosted" and you'll get roasted.
- **Timing:** megathread comment any weekday; standalone post (if/when eligible) on a **Wednesday**, morning US Eastern.
- **Etiquette:** one comment in the megathread with a clear structure, no link-only comment, disclose authorship, answer replies for the first day, no reposting the same text as other subs.

---

## Option A (do this first): New Project Megathread comment

Find the current pinned "New Project Megathread" in r/selfhosted and post this as a top-level comment.

```
**opencode-sync** — keep your OpenCode (terminal AI coding agent) setup in sync across machines through a GitHub repo you own, without committing plaintext secrets.

Disclosure: I'm the author. Free and open source (MIT).

The honest framing: GitHub is the storage layer, so this isn't "self-hosted" in the runs-on-your-own-box sense. What it is: no vendor service, no account with anyone except your own GitHub repo, no backend and no telemetry. Your config is plain files plus git in a repo you can clone, inspect or walk away with.

What it does:
- On first run, creates a repo in your GitHub account (private by default) and syncs global OpenCode config: `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/` and MCP server definitions.
- Each device gets its own branch (`sync/<device>`) and opens a PR to `main`, so config changes are reviewed and merged like code.
- Inline API keys are replaced with OpenCode `{file:...}` references; the real values go into an end-to-end encrypted vault (`secrets.enc`) stored in the same repo: XChaCha20-Poly1305 under a random 256-bit vault key, wrapped with an Argon2id-derived key from your passphrase and separately with a 120-bit recovery code.
- A fail-closed scanner blocks any push that looks like it contains a secret (vault values, token patterns, unsanitized sensitive config fields).
- New devices require explicit confirmation before enabling MCP servers or plugins; device-specific state (e.g. a Windows-only MCP server) stays local.

Not included: sessions/history/SQLite/logs/snapshots, OAuth logins, project-level configs. Configs are normalized to canonical JSON (JSONC comments don't carry over); hidden files, symlinks and files >5 MB in synced directories are skipped. Lose the passphrase and recovery code and vault secrets are gone (config and skills stay in git). Single user + own repo, not a team tool. GitHub.com only (no GitHub Enterprise Server).

Requires OpenCode V2 (V2 plugin API), Node.js 20+ for the CLI, git, and a GitHub account. Install: `opencode plugin add @racfor/opencode-sync` (npm package — see repo for current status; until then a local checkout works). Repo + README + security model: https://github.com/RacFor4k/opencode-sync

Happy to answer questions about the crypto, the git layout or why I didn't build a server.
```

---

## Option B (later, only if the rules allow): Wednesday standalone post

Only post this if the sub's current rules (or a mod) allow a standalone project post for a project under 3 months old, or once the repo is older than 3 months and has docs + a release. Use the right flair (e.g. "Project" / "Guide" — whichever the sub uses for original projects) and attach the architecture GIF from `assets.md`.

### Title (104 chars)

```
opencode-sync: sync your OpenCode AI coding setup across machines via your own private GitHub repo
```

### Body

```
**TL;DR:** I use OpenCode (an open-source terminal coding agent) on several machines. Rebuilding its config — API keys, MCP servers, skills, agents, commands, AGENTS.md — on every new box was painful and one careless copy away from a leaked key. So I built opencode-sync: it keeps that setup in a GitHub repo you own, opens a pull request from each device, and keeps secrets in an encrypted vault instead of the config files.

Author disclosure: it's my project, MIT-licensed, free.

**Why this fits here (and where it doesn't)**
GitHub is the storage and review layer. That means it is not self-hosted in the strict sense, and I won't pretend otherwise. What you get instead of a sync SaaS: no backend, no account, no telemetry, no vendor. The repo holds plain text config, the encrypted vault and the full history. If you ever want to leave, you clone the repo and keep everything.

**What it does**
1. First run creates a repo in your GitHub account (default name `opencode-config`, private by default; you pick name and visibility).
2. It syncs global OpenCode artifacts: `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/`, MCP server definitions.
3. Each device pushes to its own branch (`sync/<device>`) and opens a PR to `main`. You review the diff and merge; other devices pull.
4. Inline keys are replaced with OpenCode `{file:...}` references. Real values go to an encrypted vault (`secrets.enc`) in the same repo.
5. Before every push, a fail-closed scanner checks for vault values, common token patterns and unsanitized sensitive config fields, and blocks the push if something looks like a secret (findings are masked).
6. On a new device: review the plan, confirm MCP servers/plugins explicitly, enter the vault passphrase once (or the one-time recovery code from setup). Secrets are written locally.
7. Device-specific state stays local. Example: an MCP server that only works on Windows is auto-disabled on Linux with an explanation instead of syncing a broken command.

**Crypto, in one paragraph**
Secrets are encrypted on-device before they ever leave it: every entry is encrypted with XChaCha20-Poly1305 under a random 256-bit vault key, with the entry name bound as associated data. The vault key is wrapped by a key derived from your passphrase with Argon2id (64 MiB, t=3, p=1), and separately by a 120-bit recovery code. After unlock the vault key is kept in a local file (mode 0600; OS keychain is planned, not implemented yet). Plaintext secrets never appear in PR diffs, PR descriptions or logs.

**What it doesn't do**
No chat sessions, history, SQLite DB, logs or snapshots. No OAuth login sessions for providers or MCP servers (sign in again on the new device). No project-level configs. Configs are normalized to canonical JSON, so `opencode.jsonc` comments are not carried across devices; hidden files, symlinks and files over 5 MB in synced directories are skipped. If you lose both the passphrase and the recovery code, the vault can't be recovered. Single user, own repo — not a team config manager. Only GitHub.com is supported (not GitHub Enterprise Server).

**Try it / requirements**
Requires OpenCode V2 (V2 plugin API), Node.js 20+ for the CLI, git, and a GitHub account. Install: `opencode plugin add @racfor/opencode-sync` (npm publish status in the repo; until then the README documents a local-checkout install). CLI with the same engine is included (`opencode-sync setup|attach|status|sync|merge|unlock|…`); TUI inside OpenCode (`/sync`, `/sync-setup`, `/sync-status`, footer indicator).

Repo, README, security model and limitations: https://github.com/RacFor4k/opencode-sync

Feedback welcome — especially from anyone running OpenCode across Windows + WSL or Linux boxes, and from anyone who wants to poke holes in the threat model.
```

---

## Replies to likely comments

- **"This isn't self-hosted."** "Agreed — GitHub is the backend. I'd rather say that up front than dress it up. If you want a sync tool with no external service at all, this isn't it; if you're fine with your own GitHub repo as storage and want no vendor in the middle, it fits."
- **"Why not Gitea / Forgejo / self-hosted git?"** "Not today — only GitHub.com is supported right now (not even GitHub Enterprise Server). If that changes I'll post an update." Don't promise roadmap items that aren't committed.
- **"Is my config safe if the repo is public?"** "Secrets are encrypted client-side either way, and inline keys are replaced by `{file:...}` refs before anything is committed. But configs and `AGENTS.md` can contain personal paths and notes, so public is opt-in with a warning and private is the default. Also note PRs are the review gate: synced config can install packages/plugins and run MCP commands."
- **"Where do I report a security issue?"** Point to the security policy in the repo (maintainer: add `SECURITY.md` — see `github-listing.md`).
