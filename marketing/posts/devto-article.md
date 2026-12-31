# DEV Community article

> **Status:** Draft. Publish only after the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` is published to npm (pending as of 2026-12-31) and `opencode plugin add @racfor/opencode-sync` works on a clean machine. **The install section at the end of the article assumes this; do not publish before it is true.**
> - [ ] `RacFor4k` replaced everywhere.
> - [ ] Cover image exported from `assets.md` (1000×420 or 1280×640 works; dev.to crops to 1000×420 for the feed).
> - [ ] If this article also lives on your own site or the repo's docs, publish there first and set `canonical_url` below. If dev.to is the original, remove `canonical_url`.
>
> **Aligned with README/SECURITY.md on 2026-12-31:** OpenCode V2 only, Node.js 20+ for the CLI, `secrets.enc` vault layout, Argon2id (64 MiB, t=3, p=1), 120-bit recovery code, vault key cached in a local file (keychain planned), JSONC comments not carried, GitHub.com only.
>
> **Tags:** `opencode`, `ai`, `security`, `opensource` (dev.to allows max 4; if `opencode` isn't an established tag yet, swap it for `github` or `devtools`).

---

## Posting notes

- **When:** Week 1–2, weekday morning (US Eastern). DEV has a global feed; mornings US time tend to get the most first-day reads.
- **Formatting:** paste the front matter into dev.to's "front matter" block or set the fields in the editor. dev.to renders Markdown; code blocks need language hints.
- **Etiquette:** dev.to tolerates self-authored posts about your own open-source project, but the post has to be useful without the link. This one is written to be a real architecture write-up first and a launch second. Don't put the link in the first paragraph; don't cross-post the same text to Hashnode without setting a canonical URL.
- **Comments:** dev.to readers often ask "why not just X?" — answer in the comments and add the best question to the FAQ in the README if it comes up twice.
- **Syndication:** Hashnode and personal blog are fine afterwards with `canonical_url` pointing to the original.

---

## Front matter

```yaml
---
title: "How I sync OpenCode config, skills and MCP servers across machines without leaking API keys"
published: true
description: "A GitHub repo as storage, a PR per device, an encrypted vault for secrets and a device-local overlay — how opencode-sync is built, and the limits you should know."
tags: opencode, ai, security, opensource
# canonical_url: https://<your-blog-or-repo-docs-url>   # only if published elsewhere first
# cover_image: https://raw.githubusercontent.com/RacFor4k/opencode-sync/main/marketing/site/social-card.png
---
```

---

## Article

Every time I set up OpenCode on a new machine, the same ritual plays out. Install it, then start remembering: which MCP servers do I actually use? Where did I put that API key? Did I copy `AGENTS.md` over? Was it this laptop or the desktop that had the skill I wrote three months ago and forgot about?

Then comes the step where you copy `~/.config/opencode` into a git repo, run `git status`, see a key you pasted inline six months ago, and quietly delete the repo.

I wanted the convenience of "my whole setup just shows up on the new laptop" without the part where secrets end up in git. The result is **opencode-sync**, an open-source plugin for OpenCode V2 (with a CLI sharing the same engine). This post is about how it works, the design decisions behind it, and — just as important — what it deliberately does not do.

## What I wanted

Stripped down, the requirements were:

1. **Sync the things I actually customize.** Global OpenCode config (`opencode.json(c)` and `cli.json`), `AGENTS.md`, `skills/`, `agents/`, `commands/`, and MCP server definitions.
2. **Never commit a plaintext secret.** Not in a config file, not in a diff, not in a commit message, not in a log.
3. **Make sync reviewable.** Config changes can install packages, start servers and change what an agent is allowed to do. I wanted to see them before they land.
4. **Don't make me run a server.** No backend, no account, no telemetry. I already pay for a GitHub account.
5. **Survive differences between machines.** My Windows box has MCP servers that make no sense on Linux. Two machines disagreeing about which server is enabled shouldn't turn into a broken config on one of them.

That set of constraints led to a design where GitHub is the database and the UI, and all the OpenCode-specific intelligence lives on the client.

## The shape of the architecture

There is no opencode-sync service. There are only three moving parts:

- **The client** — an OpenCode plugin (TUI: `/sync`, `/sync-setup`, `/sync-status`, a footer indicator, confirmation dialogs) plus a CLI (`opencode-sync setup`, `attach`, `status`, `sync`, `merge`, `unlock`, …) that wraps the same engine. It figures out what changed, sanitizes it, encrypts secrets, and talks to GitHub.
- **Your repository** — created on first run in your own GitHub account. Default name `opencode-config`, private by default; you choose the name and visibility.
- **GitHub's pull requests** — the review gate. Every device pushes to its own branch (`sync/<device>` — in the current implementation `sync/<hostname>-<id>`) and opens a PR to `main`.

There is no fourth part. No sync daemon phoning home, no key escrow, no database.

Inside the repository, the layout is deliberately boring:

```text
opencode-config/
├── README.md              # generated
├── sync.json              # marker + manifest
├── global/
│   ├── opencode.json      # canonical JSON; inline secrets replaced with {file:...}
│   ├── cli.json
│   ├── AGENTS.md
│   ├── skills/…
│   ├── agents/…
│   └── commands/…
└── secrets.enc            # encrypted vault (when secrets exist)
```

### First run

On the first machine, `/sync` walks through it:

1. Pick the GitHub account, repository name and visibility.
2. Set a vault passphrase (minimum 8 characters). You are shown a one-time recovery code — save it.
3. The plugin sanitizes the global config: inline keys are pulled out and replaced with OpenCode's native `{file:...}` references.
4. The real values go into `secrets.enc`, an encrypted vault stored in the same repo.
5. Everything is pushed and the first PR is opened. Merge it, and `main` becomes your canonical setup.

GitHub access comes from `GITHUB_TOKEN` / `GH_TOKEN`, an existing `gh auth login`, or OpenCode's GitHub integration, depending on what your setup exposes.

### A normal change

Say I add a browser MCP server with an inline API key on my work laptop. Before anything is staged, the plugin rewrites the inline value in the local config — a simplified before/after (the slug in the current implementation looks like `exa-api-key`):

```diff
  // ~/.config/opencode/opencode.jsonc
-     "environment": { "EXA_API_KEY": "demo-not-a-real-key" }
+     "environment": { "EXA_API_KEY": "{file:~/.config/opencode/secrets/exa-api-key}" }
```

What lands in the pull request is the sanitized side: in the repository the config lives at `global/opencode.json`, so the PR from `sync/work-laptop` to `main` shows the new `{file:...}` reference plus an updated `secrets.enc` — ciphertext, nonces, salts and secret names, never the value. The original inline plaintext never enters git at all.

I review the diff, merge it, and the next time the desktop syncs it pulls `main`. Different keys on two devices merge per key, and skill files merge per file. If two machines edited the same key differently, that's reported as a conflict rather than silently overwritten.

### A new device

On the new machine, the flow is:

1. Install the plugin and connect it to the same repo.
2. Review the plan — what will be created, overwritten or removed locally, and what isn't applicable on this OS.
3. Confirm MCP servers and plugins explicitly.
4. Enter the vault passphrase (or the recovery code) once. Secrets are decrypted and written locally.
5. From then on, changes go through PRs from this device's branch like any other machine.

## The part that matters: secrets

The naive version of this tool is a git wrapper. The hard part is everything around keys.

### Inline keys become file references

OpenCode supports `{file:...}` references, so the synced config never needs the literal secret. The plugin rewrites inline keys to `{file:~/.config/opencode/secrets/<slug>}`, writes the real value to that local file (mode `0600`, best effort on Windows) and into the vault. Existing `{env:...}`, `{file:...}` and `{identity:...}` references are left untouched. After a sync, the local config is normalized in place so OpenCode keeps working without changes.

That means the config in git is safe to read, diff and review. What you see in a PR is that a key reference was added, moved or removed — never the key itself.

### The encrypted vault

The real values are encrypted on-device before they leave it, and stored as `secrets.enc` in the same repository:

- **Cipher:** XChaCha20-Poly1305. A random 256-bit vault key encrypts every secret entry, with the entry name bound as associated data (AAD) so ciphertext can't be swapped between entries.
- **Key wrapping:** the vault key is wrapped with a key derived from your passphrase using **Argon2id** (64 MiB, t=3, p=1). Unlocking means deriving that key and unwrapping.
- **Recovery:** at setup you get a one-time **120-bit recovery code**, which is a separate wrapping of the same vault key. If you forget the passphrase, the recovery code still unlocks the vault.

The wrapped-key design is what makes the recovery code possible without storing the passphrase anywhere: both the passphrase-derived key and the recovery code unlock the same vault key. `secrets.enc` stores only ciphertext, nonces, salts and secret names.

After unlock, the vault key is kept locally in `<dataDir>/vault.key` (mode `0600`, best effort on Windows) so you aren't asked for the passphrase on every sync. OS keychain storage is planned, not implemented yet.

The passphrase and recovery code never go to GitHub. Secrets are decrypted only on the device, only after you unlock the vault. Plaintext secrets do not appear in PR diffs, PR descriptions or logs.

### A fail-closed scanner in front of every push

Encryption handles keys the plugin knows about. The scanner handles the ones it doesn't.

Before every push, opencode-sync scans what is about to be committed for three things: known vault values, token patterns (`ghp_…`, `github_pat_…`, `sk-…`, `AKIA…`, `xox…`, `AIza…`, PEM private keys, JWTs) and unsanitized sensitive fields in the JSON configs. If anything matches, the push is blocked — fail closed — and findings are shown masked. There is an escape hatch (`OPENCODE_SYNC_SCAN_ALLOW`) for repo paths where documentation examples legitimately contain token-shaped strings; it never exempts leaked vault values or inline config secrets.

This is the seatbelt for the case where a key gets pasted somewhere unexpected: a comment in `AGENTS.md`, a stray file in `skills/`, an MCP server definition with an inline token.

## Running code needs a "yes"

There's a security angle to sync that has nothing to do with secrets. Installing a plugin or starting an MCP server means running code on the new machine. A merged PR in your config repo can therefore change what runs on every device that pulls it.

So opencode-sync treats that as a decision, not a side effect:

- **On a new device**, new or changed MCP servers and newly added plugins are not enabled silently. You get a plan and a confirmation step first.
- **Every change is a PR.** Nothing lands on `main` without passing through a diff you can read. The PR is the review gate; the confirmation prompt is the second one.
- **Optional background sync** (if you enable it) pushes and pulls, but it never auto-merges PRs and never accepts MCP or plugin confirmations. Those wait until you run `/sync`.

If you share a repo with someone else — or someone gets access to it — they can propose changes, but you still have to merge them and then approve them on the device. (That said, read the limits below: this is a personal tool, not a hardened multi-user system.)

## Device-local state: the part sync shouldn't touch

Two of my machines shouldn't have the same MCP server list. A server that runs a Windows-only command will simply fail on Linux, and syncing it verbatim would ship a broken config to that machine.

So opencode-sync keeps device-specific state local. Which MCP servers are enabled is tracked per device (in an overlay file in the plugin data directory) and never pushed. MCP servers whose command cannot run on the machine are disabled automatically with a reason and listed under "needs attention", instead of syncing a broken command.

That's also why "sync everything in `~/.config/opencode`" was never the goal. Some of what's in there is shared identity, and some of it is this-machine-only.

## What I deliberately left out

Scope is a feature. opencode-sync does **not** sync:

- **Chat sessions, history, the SQLite database, logs or snapshots.** These are large, noisy, often machine-specific, and more sensitive than config. Leaving them out keeps the repo small and the threat model simple.
- **OAuth login sessions for providers or MCP servers.** You sign in again on a new device (`/connect`, `/mcps`). Copying auth state between machines is not something I wanted this tool to be responsible for. A remote MCP server that needs OAuth is configured, but you still run `sign in` on each device.
- **Project-level configs inside your repositories.** Those already live in project git, where they belong.
- **Team or organization management.** This is one person, one repo. Teams have different problems (roles, shared secrets, audit), and team-oriented products exist for that.

## Honest limits of the security model

I'd rather you hear this from me than find out later:

- **Encryption protects the vault at rest.** After unlock, the vault key sits in a local file (mode `0600`, best effort on Windows; keychain not yet). Once secrets are materialized under `~/.config/opencode/secrets/`, they're ordinary files on that device, readable by OpenCode and anything else with access. opencode-sync doesn't change endpoint security.
- **A weak passphrase is still weak.** Argon2id makes offline guessing expensive; it doesn't make a bad passphrase good. Use a unique one, and keep the recovery code somewhere safe and offline.
- **Public repos are possible but discouraged.** The repo is private by default, and public is an explicit opt-in with a warning. Secrets stay encrypted either way — but configs, `AGENTS.md` and skills often contain personal paths, project names and notes. Encrypting the vault does not sanitize the rest.
- **GitHub.com is a dependency.** GitHub is the storage, history and review layer; GitHub Enterprise Server isn't supported right now. If you don't want your sanitized config and encrypted vault on GitHub, this tool isn't for you.
- **The scanner is a safety net, not a proof.** It checks vault values, known token patterns and unsanitized config fields. A sufficiently unusual secret hidden in an unusual place can still slip past pattern matching — which is why the vault and the PR review exist as separate layers.
- **JSONC comments don't survive.** Configs are normalized to canonical JSON on sync, so comments in `opencode.jsonc` are not carried across devices and disappear locally after the first sync. The generated `README.md` and `sync.json` in the repo are managed by the plugin.
- **Some things are skipped.** Large files (over 5 MB), hidden files and symlinks inside synced directories are not synced.
- **Conflicts are surfaced, not auto-resolved.** If two devices edit the same config key differently, the sync stops and lists the conflicting paths; you resolve them like any merge conflict.
- **No backend also means no magic.** There's no server pushing updates to your desktop. Sync happens when you run the plugin or CLI on a device. The TUI and CLI are implemented; a Desktop GUI part isn't included yet.

None of these are footnotes to hide. They're the boundaries of what the tool is trying to be: a careful way to carry your OpenCode setup between your own machines.

## Status and how to try it

opencode-sync is open source (MIT). It needs **OpenCode V2** (it uses the V2 plugin API), **Node.js 20+** for the CLI, `git`, and a GitHub account.

Install from npm:

```sh
opencode plugin add @racfor/opencode-sync
```

The package is scoped (`@racfor/opencode-sync`) because npm rejects the unscoped name `opencode-sync` as too similar to an existing package. Prefer not to use npm? Clone the repository straight into OpenCode's global plugins folder — there is no build step, OpenCode loads the TypeScript sources directly:

```sh
git clone https://github.com/RacFor4k/opencode-sync ~/.config/opencode/plugins/opencode-sync
```

On Windows PowerShell:

```powershell
git clone https://github.com/RacFor4k/opencode-sync "$env:USERPROFILE\.config\opencode\plugins\opencode-sync"
```

Then reload OpenCode and run `/sync`.

The code, the README and the security notes live here: **https://github.com/RacFor4k/opencode-sync**

If you try it, I'd like to hear about two things in particular: whether the PR-per-device flow matches how you'd want to review config changes, and where you'd poke holes in the vault or the scanner design. Those are the parts where outside eyes are worth the most.
