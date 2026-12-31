# Reddit — other subreddits (tailored drafts + when to skip)

> **Status:** Draft. Post only after the pre-publish gate is green and after you have re-read each subreddit's rules.
>
> **Pre-publish gate:** `opencode-sync` published to npm (pending as of 2026-12-31), install verified on a clean machine, `RacFor4k` replaced.
>
> **Rules caveat:** Reddit blocks automated rule lookups, so everything below comes from third-party compilations of subreddit rules (Okara, rules read Sep 2026; Prowlo, Sep 2026; Hubbub, Sep 2026; certifiedkarma, Dec 2026) and **must be re-checked** at `https://www.reddit.com/r/<subreddit>/about/rules` plus the pinned posts before posting. When a sub's rules are unclear, the answer is modmail, not a gamble.

---

## Quick triage

| Subreddit | Verdict | Why | Timing |
| --- | --- | --- | --- |
| r/LocalLLaMA | Post once, later (Week 3–4), with local-first angle | ~10% self-promo limit, affiliation must be disclosed (third-party) | Weekday, US morning |
| r/coolgithubprojects | Post once (Week 1–2) | Built for GitHub projects; GitHub-hosted only (third-party) | Weekday |
| r/opensource | Post once (Week 1–2), use **Promotional** flair | Promo allowed with flair; under-10% guideline, no drive-by accounts (third-party) | Weekday |
| r/commandline | Comment-first; standalone only if mods/rules allow | Unverified rules; CLI subs are strict about self-promo | After you have comment history |
| r/devops | Comment-only unless rules clearly allow project posts | DevOps subs generally down-rank vendor/tool promo | Ongoing |
| r/SideProject | Optional, low priority | High volume, low intent; title format `[Project name] - [Short description]` (third-party) | Week 3–4 if at all |

**Discipline:** never post the same text to two subs. Space posts 2–3 days apart. Keep a ratio: for every 1 post about opencode-sync, leave several genuinely useful comments in the same community with no link.

---

## r/LocalLLaMA

**Rules status:** Third-party (certifiedkarma, Dec 2026): about 10% of your posts, and **affiliation must be disclosed**. Verify.
**Angle:** local-first privacy: your MCP servers (including local-model ones), skills and config live in your own repo; no vendor; secrets encrypted client-side. Do **not** claim anything about local model performance or benchmarks.

**Title (95 chars):**

```
opencode-sync: keep OpenCode config, skills and MCP servers in sync across machines (encrypted vault, PR per device)
```

Too long for a title? Use this (86 chars):

```
opencode-sync: sync OpenCode config and MCP servers across machines without plaintext secrets
```

**Body:**

```
Author disclosure: I built this. Free, MIT, open source.

I use OpenCode with a mix of hosted and local models, and I kept hitting the same annoyances when moving between machines: my MCP server list drifted, a Windows-only MCP server broke things on Linux, and I never had a clean way to carry skills/agents/commands/AGENTS.md across without copying a folder by hand and hoping no key came along for the ride.

opencode-sync is an OpenCode plugin (+ CLI on the same engine) that:
- creates a GitHub repo in your account on first run (private by default; you pick name and visibility);
- gives each device a branch (`sync/<device>`) and opens a PR to `main` — you review the diff and merge;
- syncs `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/` and MCP server definitions;
- replaces inline API keys with OpenCode `{file:...}` references and puts the values in an encrypted vault in the same repo (XChaCha20-Poly1305; vault key wrapped with an Argon2id-derived key from your passphrase; one-time recovery code as a second wrapping);
- runs a fail-closed secret scanner before every push (vault values, token patterns, unsanitized sensitive config fields);
- keeps device-specific state local: e.g. an MCP server that only works on Windows is auto-disabled on Linux rather than synced as a broken command, and enabled/disabled state is never pushed;
- asks before enabling MCP servers or plugins on a new device.

No backend, no account, no telemetry. What it does NOT sync: sessions/history/SQLite/logs/snapshots, OAuth logins, project-level configs. Configs are normalized to canonical JSON, so `opencode.jsonc` comments are not carried across devices. Lose the passphrase and the recovery code and vault secrets are unrecoverable (config and skills stay in git). Needs OpenCode V2 (V2 plugin API), Node 20+ for the CLI, git, and a GitHub.com account.

Install: `opencode plugin add @racfor/opencode-sync`
Repo + security model: https://github.com/RacFor4k/opencode-sync

Curious what the local-first crowd thinks: is "own GitHub repo + client-side encrypted vault" a reasonable trade-off for you, or would a purely LAN/self-hosted remote be the only version you'd use? Honest answers welcome.
```

---

## r/coolgithubprojects

**Rules status:** Third-party (Okara, Sep 2026): GitHub-hosted projects only; reposts only if the project added new features and the original post is >6 months old. Verify.
**Angle:** short, repo-first, show the mechanism. No essay.

**Title (86 chars):**

```
opencode-sync — sync your OpenCode setup across machines via your own GitHub repo
```

**Body:**

```
I built a small OpenCode plugin that treats your AI coding setup like code.

On first run it creates a repo in your GitHub account (private by default), then every machine gets its own branch (`sync/<device>`) and opens a PR to `main`. It syncs global `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/` and MCP server definitions.

Secrets: inline keys are rewritten to OpenCode `{file:...}` references, and the real values go into an encrypted vault (`secrets.enc`) in the same repo (XChaCha20-Poly1305 under a random 256-bit vault key, wrapped via Argon2id-derived key from your passphrase, recovery code as a second wrapping). A fail-closed scanner blocks pushes that look like they contain a key. New devices ask before enabling MCP servers/plugins, and device-specific state stays local. The repo holds `global/opencode.json`, `global/cli.json`, `global/AGENTS.md`, `global/skills/…`, `global/agents/`, `global/commands/` and `secrets.enc`.

Not for sessions/history/OAuth logins/project configs. Configs are normalized to canonical JSON, so `opencode.jsonc` comments don't carry over. If you lose the passphrase and the recovery code, secrets are gone.

Repo + README: https://github.com/RacFor4k/opencode-sync
Install: `opencode plugin add @racfor/opencode-sync` (needs OpenCode V2; Node 20+ for the CLI; git; GitHub.com)

Feedback on the security model very welcome.
```

---

## r/opensource

**Rules status:** Third-party (Okara, Sep 2026): sharing open-source projects is allowed with the **Promotional** flair; the sub cites Reddit's under-10% guideline and says drive-by posts from accounts that don't engage may be removed. Verify the flair name at posting time.
**Angle:** open-source ownership, MIT, no vendor lock-in; ask for contributors on specific areas.

**Title (84 chars):**

```
opencode-sync: MIT-licensed OpenCode config/MCP sync with an encrypted secret vault
```

**Body:**

```
I'm the author. I just open-sourced opencode-sync (MIT): an OpenCode plugin + CLI that syncs your global OpenCode setup across machines through a GitHub repo you own.

The problem it solves: every new machine means rebuilding config, MCP servers, skills, agents, commands and `AGENTS.md` by hand. Copying `~/.config/opencode` works until a key ends up in git or one machine ends up with a broken MCP server.

Design choices worth a look:
- **GitHub as the only backend.** A repo is created in your account (private by default). Each device pushes to `sync/<device>` and opens a PR to `main`; you review and merge. No server, no account, no telemetry.
- **Secrets never go to git in plaintext.** Inline keys become OpenCode `{file:...}` references; real values are stored in an encrypted vault in the same repo (XChaCha20-Poly1305, vault key wrapped with an Argon2id-derived key from your passphrase, recovery code as a second wrapping).
- **Fail-closed scanner.** Before every push it checks for known vault values, common token patterns and unsanitized sensitive config fields, and blocks on a match (findings are masked).
- **Consent on new devices.** MCP servers and plugins are only enabled after you confirm; per-device state stays local.

Limitations (full list in the README): no sessions/history/SQLite/logs/snapshots, no OAuth logins, no project-level configs. Configs are normalized to canonical JSON, so `opencode.jsonc` comments are not carried across devices; hidden files, symlinks and files >5 MB in synced directories are skipped. After unlock the vault key is cached locally (mode 0600; OS keychain planned, not implemented yet). If both passphrase and recovery code are lost, the vault is unrecoverable. Requires OpenCode V2, Node 20+ for the CLI, git, GitHub.com. Single-user tool.

Repo: https://github.com/RacFor4k/opencode-sync

Where I'd love help: reviews of the crypto/vault format, testing on Windows + WSL and macOS, and edge cases in merging `opencode.jsonc` across devices.
```

---

## r/commandline

**Rules status:** **Unverified.** CLI communities commonly restrict self-promotion; assume the answer is "no" until the sidebar/rules say otherwise.
**Verdict:** Comment-first. Spend a couple of weeks answering threads about dotfiles, config management and AI CLI tools with no link. Only post if the rules allow tool releases, and then use this short, no-fluff version.

**Title (75 chars):**

```
opencode-sync — sync OpenCode config across machines via git PRs, keys encrypted
```

**Body:**

```
Author here. `opencode-sync` is an OpenCode plugin + CLI that syncs global OpenCode artifacts (`opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/`, MCP server definitions) across machines through a GitHub repo you own.

- One branch per device (`sync/<device>`), one PR to `main`. Review, merge, other devices pull.
- Inline keys become `{file:...}` refs; values live in an encrypted vault in the repo (XChaCha20-Poly1305, Argon2id-derived wrapping key, recovery code as second wrapping).
- Fail-closed secret scanner before each push.
- MCP servers/plugins need explicit confirmation on a new device; per-device state stays local.
- No backend, no account, no telemetry.

Not included: sessions/history/DB/logs/OAuth logins/project configs. Configs are normalized to canonical JSON (JSONC comments dropped); hidden files, symlinks and files >5 MB are skipped; only GitHub.com is supported.

Requires OpenCode V2, Node 20+ for the CLI, git. Install: `opencode plugin add @racfor/opencode-sync`
https://github.com/RacFor4k/opencode-sync
```

---

## r/devops

**Rules status:** **Unverified.** Assume project promotion is unwelcome unless the rules say otherwise.
**Verdict:** Comment-only. Answer threads about secrets in dotfiles, SOPS/age, config drift and onboarding laptops — mention opencode-sync only when someone explicitly asks about OpenCode, with a one-line disclosure ("I built this, so take it with a grain of salt"). No standalone post unless a mod approves. No draft needed; the r/opensource version can be shortened if a mod says yes.

---

## r/SideProject (optional)

**Rules status:** Third-party: no posted rules (Prowlo, Sep 2026); title format `[Project name] - [Short description]` (Okara, Sep 2026). High volume, low intent — treat it as a backlink and feedback channel, not a growth channel. Verify.

**Title:**

```
[opencode-sync] - Sync your OpenCode setup across machines via GitHub, with secrets in an encrypted vault
```

**Body:**

```
I use OpenCode on multiple machines and got tired of rebuilding config, MCP servers, skills and prompts every time I switched computers — or worse, nearly committing an API key.

opencode-sync (open source, MIT) creates a GitHub repo in your account and syncs your global OpenCode setup through it: every device opens a PR, you review and merge. Inline API keys are swapped for `{file:...}` references and stored in an encrypted vault; a scanner blocks pushes that look like secrets. Device-specific settings stay local, and new devices ask before enabling MCP servers or plugins.

It does not sync sessions/history/OAuth logins, configs are normalized to canonical JSON (so JSONC comments don't carry over), and losing both passphrase and recovery code means losing vault secrets. Needs OpenCode V2, Node 20+ for the CLI, git and a GitHub.com account.

https://github.com/RacFor4k/opencode-sync

Would love feedback from anyone juggling a desktop, a laptop and a WSL setup.
```
