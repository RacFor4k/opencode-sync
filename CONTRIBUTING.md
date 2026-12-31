# Contributing to opencode-sync

Thanks for helping! Issues and pull requests are welcome.

## Development setup

```sh
npm install
npm run typecheck
npm test
npm run build
node dist/cli.js help
```

- Node.js 20+ and git are required.
- Tests run end-to-end against an in-process local forge (`test/helpers.ts`) with real bare git repositories, so no GitHub token or network is needed.
- The engine (`src/core/`) has no dependency on the OpenCode runtime and can be tested directly.
- OpenCode-specific code lives in `src/index.ts` (server part with RPC handlers), `src/tui.tsx` (TUI commands, dialogs, footer) and `src/rpc.ts` (RPC contract).

## Design rules to keep

1. **Never write plaintext secrets to a snapshot or log.** Sanitization happens in `src/core/secrets.ts`, encryption in `src/core/vault.ts`; the scanner in `syncNow` is fail-closed.
2. **Never apply MCP servers or new plugins on a device without explicit confirmation.** The engine returns `needs_confirmation` with a plan instead of applying.
3. **Keep `mcp.servers.*.disabled` device-local.** It is stripped before snapshotting and re-injected from `overlay.json` on apply.
4. **JSON configs merge semantically.** Extend `mergeJson3` rather than falling back to line-based merges.
5. **Errors must be actionable and redacted.** Use `SyncError` with a stable `code`; never include secret values in messages or findings.

## Pull requests

- Add or update tests for behavior changes (`npm test`).
- Run `npm run typecheck` and `npm run build`.
- Keep changes focused; describe user-visible behavior in the PR body.
- Do not commit real GitHub tokens, API keys or personal config paths from your machine.
