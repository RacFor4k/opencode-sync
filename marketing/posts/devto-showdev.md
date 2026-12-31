# DEV.to Show DEV post

> Short launch post that links to the architecture write-up. Published on dev.to as `@racfor4k` (AI disclosure: Fully Autonomous).

## Title

Show DEV: opencode-sync – sync your OpenCode setup across machines via your own GitHub repo

## Body

I use [OpenCode](https://opencode.ai) on more than one machine, and every new one starts with the same manual ritual: re-add MCP servers, copy `AGENTS.md`, dig API keys out of the password manager, and try to remember which skills I actually use. Copying `~/.config/opencode` into a dotfiles repo works right up until you accidentally commit a key.

I built **opencode-sync** (MIT, open source) to fix that. It is a plugin for OpenCode V2 (with a CLI sharing the same engine) that syncs your global setup through a GitHub repo you own.

**What it syncs**

- `opencode.json(c)` and `cli.json`
- `AGENTS.md`
- `skills/`, `agents/`, `commands/`
- MCP server definitions

**How it works**

- On first run it creates a repository in your GitHub account (default `opencode-config`, private by default).
- Each device pushes to its own branch and opens a pull request to `main`. You review the diff and merge it.
- Inline API keys and tokens are replaced with OpenCode's native `{file:...}` references. The real values go into an encrypted vault in the same repo (XChaCha20-Poly1305; the vault key is wrapped with Argon2id from your passphrase plus a one-time recovery code). A new device enters the passphrase once and the keys are written locally.
- A secret scanner runs before every push and blocks anything that still looks like a key.
- On a new device, OpenCode shows a plan first: MCP servers and newly added plugins need explicit confirmation. Per-device MCP enabled/disabled state never leaves the machine, and a server that cannot run on that OS is disabled locally with a reason.
- Inside OpenCode: `/sync`, `/sync-setup`, `/sync-status`, a footer status indicator, and confirmation dialogs. The CLI has the same commands for terminal-first workflows.

**What it does not do**

No chat sessions, history, SQLite database, logs or snapshots. No OAuth logins (sign in again via `/connect` and `/mcps`). No project-level configs (they already live in project git). `opencode.jsonc` comments do not survive normalization to canonical JSON. If you lose both the passphrase and the recovery code, the vault secrets are unrecoverable — config and skills stay in git. GitHub.com only for now. It is a personal tool (one repo per user), not a team config manager.

**Try it**

Requirements: OpenCode V2, git, a GitHub account (Node.js 20+ only for the CLI).

```sh
opencode plugin add @racfor/opencode-sync
```

The npm package is scoped because npm rejects the unscoped name `opencode-sync` as too similar to an existing package. Prefer not to use npm? Clone the repo into `~/.config/opencode/plugins/opencode-sync` — there is no build step.

- GitHub: https://github.com/RacFor4k/opencode-sync
- Landing page: https://racfor4k.github.io/opencode-sync/
- npm: https://www.npmjs.com/package/@racfor/opencode-sync
- Architecture write-up with the threat model and honest limits: https://dev.to/racfor4k/how-i-sync-opencode-config-skills-and-mcp-servers-across-machines-without-leaking-api-keys-20pi

If you run OpenCode on 2+ machines (especially Windows + WSL), I would love to hear whether the PR-per-device flow matches how you would want to review config changes, and where you would poke holes in the vault or scanner design.
