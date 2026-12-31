# Reddit — r/opencode (+ r/opencodecli variant)

> **Status:** Draft. Do not post until the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` is published to npm (pending as of 2026-12-31) and `opencode plugin add @racfor/opencode-sync` works on a clean machine.
> - [ ] `RacFor4k` replaced with your GitHub username.
> - [ ] Repo public, README quickstart works, limitations section present.
> - [ ] One GIF or screenshot attached (see `assets.md`; GIF of `/sync` works best).
> - [ ] You have read the subreddit sidebar/rules **today** and messaged the mods if anything about a plugin launch is unclear.

---

## Posting notes

- **r/opencode** exists and is active: ~58k members (reddapi, Dec 2026); about 50 posts/day and ~490 comments/day (Syften, Dec 2026); busiest hour 15:00 UTC, busiest weekday Tuesday. Related subreddit: **r/opencodecli** (smaller, and by overlap stats more tolerant of tool posts — verify).
- **Rules status:** Reddit blocks automated rule fetches, so I could not verify r/opencode's full rule text. A third-party profile snippet (Thread Otter, via search) suggests r/opencode asks people to check with the mods first. **Action:** open `https://www.reddit.com/r/opencode/about/rules`, check pinned posts for a launch/self-promotion thread or flair requirement, and send a 2-line modmail before posting:
  > "Hi mods — I built a free, open-source OpenCode plugin (opencode-sync, MIT) that syncs global config/MCP/skills across machines via your own GitHub repo. Is a single [author disclosure + feedback request] post allowed here, and is there a preferred flair or weekly thread? Happy to follow whatever you prefer."
- **Timing:** Tuesday–Thursday, around 15:00–16:00 UTC (the sub's busiest hour per Syften). Avoid the same day as your Show HN.
- **Etiquette:** lead with the problem, disclose authorship in the first two lines, say what it does *not* do, ask one specific question, attach one visual, no link in the title, no cross-posting the same text to other subs, and stay in the comments for 2–3 hours.
- **Don't** post the same day in both r/opencode and r/opencodecli. Give r/opencode 4–7 days, fold in the feedback, then post the shorter technical variant.
- **After posting:** if a comment points out a bug or a real limitation, reply, then edit the post with "Edit: fixed in ... / added to README" once it's true.

---

## r/opencode — Title (178 chars)

```
I got tired of rebuilding my OpenCode setup on every machine, so I built opencode-sync (config + skills + MCP via your own GitHub repo, keys in an encrypted vault)
```

Shorter alternative (99 chars):

```
opencode-sync: sync your OpenCode setup across machines through your own GitHub repo
```

## r/opencode — Body

```
I run OpenCode on more than one machine, and every new one starts with the same ritual: re-add MCP servers, dig API keys out of the password manager, copy over skills/agents/commands/AGENTS.md, then notice a week later that one machine has been running a stale config.

I've been working on **opencode-sync** to fix that. Full disclosure: I'm the author.

**How it works**
- On first run it creates a repo in your GitHub account (default `opencode-config`, private unless you choose otherwise).
- Each device gets its own branch (`sync/<device>`) and opens a PR to `main`. Nothing lands on `main` until you look at the diff and merge it.
- It syncs the global stuff: `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/` and MCP server definitions.
- Inline API keys get replaced with OpenCode `{file:...}` references. The actual values go into an encrypted vault in the same repo (XChaCha20-Poly1305; the vault key is wrapped with a key derived from your passphrase via Argon2id, and a one-time recovery code is a second wrapping). A new device unlocks it once and writes the keys locally.
- A secret scanner runs before every push and blocks the push if it finds known vault values, common token patterns or unsanitized sensitive config fields.
- On a new device it asks before enabling MCP servers or plugins. Device-specific state stays local — e.g. a Windows-only MCP server is disabled on Linux rather than synced as a broken command.
- TUI inside OpenCode (`/sync`, `/sync-setup`, `/sync-status`, a footer indicator, confirmation dialogs) and a CLI with the same engine. No backend, no account, no telemetry.

**What it doesn't do:** chat sessions/history/SQLite/logs/snapshots, provider or MCP OAuth logins (you sign in again on the new device), or project-level configs inside your repos. Configs are normalized to canonical JSON, so `opencode.jsonc` comments don't survive sync. If you lose both the passphrase and the recovery code, the secrets are unrecoverable (config and skills are still in git). It's a personal tool, not a team config manager. GitHub.com only for now.

Install: `opencode plugin add @racfor/opencode-sync` (needs OpenCode V2; Node 20+ for the CLI)
Repo + README: https://github.com/RacFor4k/opencode-sync

I'd mainly like feedback from people who actually run OpenCode on 2+ machines, especially Windows + WSL: does the PR-per-device flow match how you'd want to review config changes, and is there anything in the encryption or scanner design you'd poke at? Happy to answer anything.
```

---

## r/opencodecli — Title (shorter, more technical)

```
opencode-sync: encrypted, PR-per-device sync for global OpenCode config, skills, agents and MCP servers
```

## r/opencodecli — Body

```
Author here. I built opencode-sync because copying `~/.config/opencode` between machines kept going wrong in the same three ways: secrets near git, MCP servers that only exist on one OS, and no review before a config landed on another machine.

What it does, briefly:
- Creates a GitHub repo in your account (private by default) and syncs global artifacts: `opencode.json(c)`, `cli.json`, `AGENTS.md`, `skills/`, `agents/`, `commands/`, MCP server definitions.
- One branch per device (`sync/<device>`), one PR to `main`. Review the diff, merge, other devices pull.
- Inline keys become OpenCode `{file:...}` refs; the values live in an encrypted vault (XChaCha20-Poly1305, vault key wrapped via Argon2id-derived key from your passphrase, one-time recovery code as a second wrapping).
- Fail-closed secret scanner before every push: vault values, token patterns, and unsanitized sensitive config fields; findings are masked.
- New device: review the plan, explicitly confirm MCP servers/plugins, enter the passphrase once.
- Per-device enabled/disabled state stays local; MCP servers whose command can't run on that OS are auto-disabled with an explanation.
- TUI (`/sync`, `/sync-setup`, `/sync-status`, footer indicator) + CLI (`opencode-sync setup|attach|status|sync|merge|unlock|…`) on the same engine. No backend, no telemetry.

Not included: sessions/history/DB/logs/snapshots, OAuth logins, project-level configs. Heads-up: `opencode.json(c)` is normalized to canonical JSON, so JSONC comments don't survive sync; hidden files, symlinks and files >5 MB in synced directories are skipped; same-key edits on two devices are reported as conflicts rather than overwritten. Losing passphrase + recovery code means losing vault secrets (config/skills remain in git). Needs OpenCode V2 (V2 plugin API), Node 20+ for the CLI, git, GitHub.com.

Install: `opencode plugin add @racfor/opencode-sync` — https://github.com/RacFor4k/opencode-sync

Happy to go deep on the crypto or the git/PR flow if useful. Genuinely interested in how you'd want the device overlay to behave when the same skill or MCP server is configured differently on two machines.
```

---

## Replies to likely comments (adapt, don't paste verbatim)

- **"How is this different from [other sync plugin]?"** "Fair question — there are a few tools in this space now. What I focused on: secrets never sit in plaintext in the repo (inline keys become `{file:...}` refs backed by an encrypted vault), every device's change goes through a PR instead of a direct push, and enabling MCP servers/plugins on a new device needs an explicit yes. If you already have a setup that works for you, keep it; if secrets-in-git or unreviewed pushes are what bothers you, this is aimed at that."
- **"Why not just use chezmoi / a dotfiles repo?"** "I used a dotfiles repo before. It's generic, so it has no idea that an inline `apiKey` needs to become a `{file:...}` reference or that an MCP server is Windows-only. That OpenCode-aware layer is most of the work."
- **"Can I use it with a public repo?"** "Yes, but it's opt-in with a warning: secrets are encrypted either way, but the sanitized config and `AGENTS.md` can still contain personal paths and notes."
- **"Does it work with OpenCode V1 / V2?"** "V2 only right now — it uses the V2 plugin API. Node 20+ for the CLI." (Matches the README; update if support changes.)
- **"What if two machines edit the same config key?"** "It's a semantic three-way merge: JSON per key, skills and other files per file. Different keys merge automatically; the same key edited differently on two devices is reported as a conflict, nothing is overwritten silently."
