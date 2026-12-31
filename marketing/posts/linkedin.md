# LinkedIn post

> **Status:** Draft. Post only after the pre-publish gate is green.
>
> **Pre-publish gate**
> - [ ] `opencode-sync` published to npm (pending as of 2026-12-31); install verified on a clean machine.
> - [ ] `RacFor4k` replaced in the first comment below.
> - [ ] Repo public with README quickstart + security section; landing page live.

---

## Posting notes

- **When:** Tuesday–Thursday, morning to mid-morning in your local timezone. LinkedIn rewards the first 60–90 minutes of engagement, so post when you can reply.
- **Link placement:** keep the post itself link-free (LinkedIn's feed tends to dampen posts with outbound links) and put the links in the **first comment**, which is included below. If your audience prefers links inline, add `https://github.com/RacFor4k/opencode-sync` on its own line at the end.
- **Tone:** first-person, plain, no "I'm thrilled to announce". No tagging strangers, no emoji strings, no "Agree?" bait.
- **Engage:** reply to every comment in the first two hours, especially critical ones. If someone asks "why not just use X?", answer with specifics and acknowledge what X does well.
- **Optional single-image:** attach the PR mock or the `/sync` screenshot (1200×627) — a text-only post is also fine and often performs better.

---

## Main post (~215 words)

```
Every new laptop used to mean a fresh start. Now it means a scavenger hunt.

Which MCP servers do I actually use? Where is that API key? Did I copy AGENTS.md from the desktop or the other way around?

I use OpenCode across several machines, and rebuilding its setup by hand got old fast. Copying the config folder into git worked right up until a key nearly ended up in a commit.

So I built opencode-sync: an open-source OpenCode plugin (plus a CLI) that syncs your global setup — config, skills, agents, commands, AGENTS.md and MCP servers — through a GitHub repository you own.

Three design decisions I keep coming back to:

1. Every device gets its own branch and opens a pull request. Config changes get reviewed like code.
2. Inline API keys become {file:...} references; real values live in an encrypted vault. A fail-closed scanner blocks any push that looks like it contains a secret.
3. A new device asks before enabling MCP servers or plugins, because both mean running code. Device-specific state stays local.

What it doesn't do: sessions, history, OAuth logins, project configs. Lose both the passphrase and the recovery code, and vault secrets can't be recovered.

It's open source (MIT). Links in the comments.

If you run OpenCode on more than one machine, I'd value your take on the PR-per-device workflow — and where you'd poke holes in the security model.

#OpenSource #DevTools #Security #AI
```

## First comment (post immediately after the post)

```
Repo + README (install, security model, limitations): https://github.com/RacFor4k/opencode-sync

Landing page: https://RacFor4k.github.io/opencode-sync/
```

---

## Short variant (~95 words) — use if you post from a personal profile that rarely talks about code

```
New laptop, same ritual: remember which MCP servers I use, find the API keys, copy over AGENTS.md, hope no key ends up in git.

So I built opencode-sync: an open-source OpenCode plugin that syncs your global OpenCode setup through a GitHub repo you own.

Every device opens a pull request. Inline keys become {file:...} references backed by an encrypted vault. A secret scanner blocks suspicious pushes. No backend, no account, no telemetry.

It doesn't sync sessions, history or OAuth logins — and losing both passphrase and recovery code means losing the vault's secrets.

MIT-licensed. Link in the comments.
```
