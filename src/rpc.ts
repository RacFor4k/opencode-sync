import { Rpc } from "@opencode/plugin/rpc"

/**
 * Server <-> UI contract for opencode-sync. Schemas are intentionally loose objects:
 * the shapes are validated by the core engine, and the UI reads typed fields from
 * `SyncResult`/`StatusResult` in the engine module.
 */
const AnyObject = { type: "object", additionalProperties: true } as const

export const SyncRpc = Rpc.define({
  id: "opencode-sync",
  methods: {
    status: { input: AnyObject, output: AnyObject },
    setUp: { input: AnyObject, output: AnyObject },
    attach: { input: AnyObject, output: AnyObject },
    applyIncoming: { input: AnyObject, output: AnyObject },
    sync: { input: AnyObject, output: AnyObject },
    mergePr: { input: AnyObject, output: AnyObject },
    unlock: { input: AnyObject, output: AnyObject },
    unlockWithRecovery: { input: AnyObject, output: AnyObject },
    findRepos: { input: AnyObject, output: AnyObject },
    setMcpDisabled: { input: AnyObject, output: AnyObject },
    changePassphrase: { input: AnyObject, output: AnyObject },
  },
  events: {
    changed: {
      schema: { type: "object", additionalProperties: true },
    },
  },
})
