# Show HN — Hacker News

> **Status:** Draft. Do not post until the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` is published to npm (pending as of 2026-12-31) and `opencode plugin add @racfor/opencode-sync` works on a clean machine.
> - [ ] Repo is public, README has a quickstart, security model and limitations section.
> - [ ] You have replaced `RacFor4k` in the copy below.
> - [ ] You can stay in the thread for 4–6 hours.
>
> **Why HN last-ish:** Show HN is explicitly for things people can try *now*. Posting before install works will burn the one good first impression.

---

## Posting notes

- **Channel:** Hacker News, Show HN. **Verified** rules (fetched 2026-12-31 from `https://news.ycombinator.com/showhn.html`):
  - Title must begin with `Show HN`.
  - It must be something people can run and try without signups or emails.
  - It must be a personal project you are around to discuss.
  - No landing pages or reading material — link the repo, put context in the text field.
  - Newsletters, lists and sign-up pages are off topic for Show HN.
  - Never ask friends to upvote or comment — HN treats voting rings as a bannable offence.
- **Submission mechanics:** URL field = `https://github.com/RacFor4k/opencode-sync`, text field = the body below (HN renders plain text; keep the blank lines, `-` lists and bare URLs). Title = the title below.
- **Timing:** heuristic, not an HN rule — Tue–Thu, 08:00–11:00 US Eastern (13:00–16:00 UTC). Avoid posting on the same day as Product Hunt or a Reddit push; HN needs you present for the first 4–6 hours.
- **Etiquette:** disclose nothing you can't back with the repo; answer "why not just dotfiles / chezmoi / a private repo / Cloud sync?" plainly; don't argue with negative comments, ask what would change their mind. No "please upvote" anywhere.
- **If it doesn't take off:** do not delete and repost the same day. HN permits a repost only after a story got no real discussion, and even then weeks later with a genuine update ("Show HN: opencode-sync – ... (v0.2)") is the better route.
- **What to watch in the first 2 hours:** comments that point to real flaws (crypto, scanner, MCP consent) → fix or document first, then reply with the fix.

---

## Title (72 chars)

```
Show HN: opencode-sync – Sync OpenCode config and MCP servers via GitHub
```

## URL

```
https://github.com/RacFor4k/opencode-sync
```

## Text (paste into the HN text field)

```
Hi HN — I built opencode-sync, an open-source plugin for OpenCode that keeps your setup in sync across machines through a GitHub repository you own.

Every new laptop meant rebuilding my OpenCode setup by hand: provider keys, MCP servers, skills, agents, commands, AGENTS.md. Copying ~/.config/opencode between machines works until a key ends up in a repo, two machines disagree about which MCP server should be enabled, or a Windows-only server lands on Linux and breaks.

What it does:

- On first run it creates a GitHub repo in your account (private by default, default name opencode-config) and pushes a sanitized copy of your global OpenCode setup.
- Every device writes to its own branch (sync/<device>) and opens a pull request to main. You review the diff and merge it like code; other devices pull the result.
- Inline API keys are replaced with OpenCode's native {file:...} references. The real values go into an encrypted vault stored in the same repo: XChaCha20-Poly1305, with the vault key wrapped by a key derived from your passphrase (Argon2id); a one-time recovery code is a second wrapping. On a new device you enter the passphrase once and the secrets are materialized locally.
- A fail-closed secret scanner runs before every push: known vault values, common token patterns and unsanitized sensitive config fields. If something looks like a secret, the push is blocked.
- On a new device it asks before enabling MCP servers or plugins, since both mean running code.
- Device-specific state stays local. A Windows-only MCP server is disabled on Linux instead of being synced as a broken command, and per-device enabled/disabled state is never pushed.
- Syncs opencode.json(c), cli.json, AGENTS.md, skills/, agents/, commands/ and MCP server definitions into the repo (global/opencode.json, global/cli.json, secrets.enc and so on). There is a TUI inside OpenCode (/sync, /sync-setup, /sync-status, a footer indicator, confirmation dialogs) and a CLI with the same engine.
- No backend, no account, no telemetry. GitHub.com is the storage, history and review UI (GitHub Enterprise Server isn't supported).

What it doesn't do, on purpose: it doesn't sync chat sessions, history, the SQLite database, logs or snapshots. It doesn't sync provider or MCP OAuth sessions, so you sign in again on the new device. It never touches project-level configs inside your repos. Your opencode.jsonc comments don't survive sync either: configs are normalized to canonical JSON. And if you lose both the passphrase and the recovery code, the vault can't be recovered: your config and skills are still safe in git, but the secrets are gone. One more honest detail: after unlock, the vault key is kept in a local file (mode 0600), not the OS keychain yet. It's built for one person with their own repo, not for teams.

It's MIT-licensed. It needs OpenCode V2 and Node.js 20+ for the CLI. Install: opencode plugin add @racfor/opencode-sync

Code, README and the security model: https://github.com/RacFor4k/opencode-sync

I'd especially value feedback on the threat model, the crypto choices and the PR-per-device flow. What would you want to see handled differently?
```

---

## First-comment material (post only if a question needs it)

Use these only to answer real questions; don't dump them unprompted.

- **"Why not just a private dotfiles repo?"** That's what I did first. It works right up until you rotate a key or onboard a new machine: someone has to remember which keys are in which file, and one `git add -A` is all it takes. opencode-sync does the OpenCode-aware part (key → `{file:...}` reference → encrypted vault) and makes every device go through a PR.
- **"Why GitHub and not my own server?"** Because most developers already have GitHub, and pull requests, history and access control come for free with no backend to run. The trade-off is that GitHub is a dependency and sees the (encrypted) vault and your sanitized config.
- **"What if the passphrase leaks?"** The vault file alone is not enough to decrypt without a passphrase or recovery code; with a passphrase, an attacker with repo access can decrypt. Use a unique passphrase and keep the recovery code offline.
- **"Does it sync sessions?"** No. Sessions, history, the SQLite DB, logs and snapshots stay out on purpose. See "What it doesn't do" in the README.
- **"What happens when two machines edit the same key?"** README: configs are merged with a semantic three-way merge (JSON per key, skills/files per file); editing the same key differently on two devices is reported as a conflict, nothing is overwritten silently.
- **"GitHub Enterprise / self-hosted git?"** Not today: only GitHub.com is supported right now.
- **"OpenCode V1 or V2?"** "V2 only for now — the plugin uses the V2 plugin API. Node.js 20+ is needed for the CLI." (Matches the README; update if that changes.)
