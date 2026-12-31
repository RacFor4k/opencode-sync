# Security

## Reporting a vulnerability

Please do not open a public issue for security problems. Report privately via
GitHub Security Advisories on the repository ("Report a vulnerability"), or
contact the maintainer listed on the repository profile. Include a minimal
reproduction and the version/commit you tested against.

## Design summary

- **Secrets at rest in git are encrypted client-side.** Inline secrets are
  replaced with `{file:...}` references before anything is committed. Real
  values go into `secrets.enc`, encrypted with XChaCha20-Poly1305 under a random
  256-bit vault key. The vault key is wrapped with an Argon2id-derived key
  (64 MiB, t=3, p=1) from the user's passphrase and separately wrapped with a
  120-bit recovery code. AAD binds each ciphertext to its purpose and entry name.
- **The vault key** is stored locally in `<dataDir>/vault.key` with mode `0600`
  (best effort on Windows; OS keychain integration is planned). It never leaves
  the device except in wrapped form.
- **Fail-closed scanner** runs before every push: vault values, common token
  patterns and unsanitized sensitive config fields block the push. Findings
  never include raw values. `OPENCODE_SYNC_SCAN_ALLOW` can exempt token-pattern
  findings on specific repo paths (documentation examples), never vault values
  or inline config secrets.
- **Code execution surface.** Synced configuration can add plugins (npm
  packages) and MCP servers (local commands / remote endpoints). Applying new
  or changed MCP servers and newly added plugins on a device requires explicit
  confirmation in the plan; PR review is the gate before changes reach `main`.
- **GitHub token** is used from `GITHUB_TOKEN`/`GH_TOKEN`, the `gh` CLI login, or
  OpenCode's GitHub integration. It is injected into git calls through
  environment-provided git config, never written to remote URLs, `.git/config`,
  state files or error messages.
- **Public repositories** are opt-in with a warning: even without secrets, the
  repository exposes config structure, personal paths and `AGENTS.md` content.

## Out of scope / known limitations

- Local attackers with access to your user account and the plugin data
  directory can read `vault.key` and materialized secret files.
- OAuth sessions of providers and MCP servers are not exported or synced.
- GitHub Enterprise Server is not supported.
- Losing both the passphrase and the recovery code makes vault contents
  unrecoverable.
