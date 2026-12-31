# X / Twitter thread (12 posts)

> **Status:** Draft. Do not post until the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` published to npm (pending as of 2026-12-31); `opencode plugin add @racfor/opencode-sync` verified. (Until then the repo README documents a local-checkout install, but don't point a launch thread at it.)
> - [ ] `RacFor4k` replaced in post 11.
> - [ ] 20–30s GIF attached to post 1 (see `assets.md`), with alt text.
> - [ ] Repo has social preview, README quickstart and limitations.
>
> **Aligned with README (checked 2026-12-31):** OpenCode V2 only, Node.js 20+ for the CLI, `secrets.enc` vault, JSONC comments not carried, vault key kept in a local file (keychain not implemented yet), GitHub.com only.

---

## Posting notes

- **Account:** post from your personal account (or the project account if one exists). Add a one-line disclosure only if it isn't obvious: "I built this."
- **When:** same morning as the Show HN or the day before (so the thread has a day of its own). Tue–Thu, 13:00–16:00 UTC is a reasonable default for US-morning + EU-afternoon overlap. Avoid weekends.
- **Format:** each block below is one post, numbered for your reference (don't include "1/12" unless you like it — it reads cleaner without). Character counts are under 280 including line breaks, verified.
- **Media:** attach the `/sync` GIF to post 1. Add the PR screenshot to post 3 and the "new device consent" screenshot to post 5 if you want visual anchors. Always add alt text.
- **After posting:** reply to every substantive reply within the first 2 hours; quote-post your own thread 2–3 days later with a single concrete detail (e.g., the scanner blocking a fake key) — don't repeat the thread.
- **Do not:** tag @opencode or large accounts begging for boosts, run giveaways, or ask for likes/reposts. If @opencode notices organically, fine; don't solicit it.
- **Optional single post (225 chars)** if you'd rather not thread:

```
opencode-sync: one OpenCode setup, every machine. Config, skills, agents and MCP servers sync through your own GitHub repo. Keys are encrypted, every change is a PR. Open source (MIT). https://github.com/RacFor4k/opencode-sync
```

---

## Thread

### 1 / 12 (275 chars) — attach GIF

```
Every new laptop means rebuilding your OpenCode setup from memory: API keys, MCP servers, skills, agents, AGENTS.md.

One careless copy-paste and a key ends up in git.

I built opencode-sync so the setup travels between machines without the secrets ever landing in a repo. 🧵
```

### 2 / 12 (255 chars)

```
What it is: an OpenCode plugin (plus a CLI on the same engine).

On first run it creates a GitHub repo in your account — private by default, default name opencode-config.

No backend. No account. No telemetry. GitHub is the storage, history and review UI.
```

### 3 / 12 (220 chars)

```
Every device gets its own branch: sync/<device>.

Change a skill, add an MCP server, rotate a key → opencode-sync opens a pull request to main.

You review the diff and merge it like code. Other machines pull the result.
```

### 4 / 12 (278 chars)

```
The part I care most about: secrets.

Inline API keys become OpenCode's native {file:...} references. Real values live in an encrypted vault in that repo.

XChaCha20-Poly1305, vault key wrapped by an Argon2id-derived key from your passphrase, recovery code as a second wrapping.
```

### 5 / 12 (227 chars)

```
On a new device: review the plan, confirm MCP servers/plugins (both mean running code), enter the vault passphrase once. Secrets are decrypted and written locally.

The PR is the review gate. The confirmation is the second one.
```

### 6 / 12 (214 chars)

```
Before every push, a fail-closed secret scanner checks for vault values, common token patterns and unsanitized sensitive config fields.

If something looks like a secret, the push is blocked. Fail closed, not open.
```

### 7 / 12 (198 chars)

```
Device-specific things stay local.

Example: an MCP server that only works on Windows is disabled on Linux instead of syncing as a broken command.

Per-device enabled/disabled state is never pushed.
```

### 8 / 12 (246 chars)

```
What syncs: opencode.json(c), cli.json, AGENTS.md, skills/, agents/, commands/, MCP server definitions.

What doesn't: chat sessions, history, SQLite DB, logs, snapshots, OAuth logins (just sign in again on the new device), project-level configs.
```

### 9 / 12 (274 chars)

```
Honest limits:

• Lose both passphrase and recovery code → secrets are unrecoverable (config and skills are still safe in git).
• Public repos are opt-in with a warning — configs can contain personal paths and notes.
• Built for one person + their own repo. Not a team tool.
```

### 10 / 12 (258 chars)

```
Two more honest details:

• Configs are normalized to canonical JSON, so comments in opencode.jsonc don't survive sync.
• After unlock, the vault key lives in a local file (mode 0600) — OS keychain storage isn't implemented yet. Only GitHub.com is supported.
```

### 11 / 12 (190 chars)

```
It's open source (MIT). Needs OpenCode V2 and Node 20+ for the CLI.

Install: opencode plugin add @racfor/opencode-sync
Repo, security model and limitations: https://github.com/RacFor4k/opencode-sync
```

### 12 / 12 (240 chars)

```
If you run OpenCode on 2+ machines — especially Windows + WSL — I'd love feedback:

• Does PR-per-device match how you'd want to review config changes?
• Anything in the crypto or scanner design you'd poke at?

Replies open. What's missing?
```

---

## Alt text for attached media

- **GIF in post 1:** "Screen recording of OpenCode: running /sync opens a panel that creates a GitHub repository and shows a plan; a confirmation dialog appears, then a pull request link."
- **PR screenshot (post 3):** "GitHub pull request from branch sync/work-laptop to main. The diff in global/opencode.json shows API keys only as {file:...} references and secrets.enc updated with ciphertext."
- **Consent screenshot (post 5):** "OpenCode dialog on a new device listing an MCP server and a plugin, each with an Allow/Deny choice before anything is enabled."

(Use the real UI from your build for the recordings; the alt text above describes what the shots should show — adjust wording to match what is actually on screen.)
