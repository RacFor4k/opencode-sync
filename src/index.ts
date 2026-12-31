import { Plugin } from "@opencode/plugin"
import { SyncEngine } from "./core/engine.js"
import { SyncError } from "./core/errors.js"
import { GitHubForge, resolveGithubToken } from "./core/github.js"
import { SyncRpc } from "./rpc.js"

/**
 * Resolve a GitHub token for the sync operations:
 * 1. OpenCode's connected GitHub integration (if the build exposes one),
 * 2. GITHUB_TOKEN / GH_TOKEN environment variables,
 * 3. an existing `gh auth login`.
 */
async function resolveToken(ctx: unknown): Promise<string | undefined> {
  try {
    const integration = (ctx as { integration?: any }).integration
    const connection = await integration?.connection?.active?.("github")
    if (connection) {
      const credential = await integration.connection.resolve(connection)
      const token = credential?.access ?? credential?.key ?? credential?.token
      if (typeof token === "string" && token.length > 0) return token
    }
  } catch {
    // Integration API is optional / experimental; fall through to env and gh CLI.
  }
  return resolveGithubToken()
}

export default Plugin.define({
  id: "opencode-sync",
  async setup(ctx) {
    const makeEngine = async (): Promise<SyncEngine> => {
      const token = await resolveToken(ctx)
      if (!token) {
        throw new SyncError(
          "NOT_AUTHORIZED",
          "No GitHub access. Connect GitHub in OpenCode, set GITHUB_TOKEN / GH_TOKEN, or run `gh auth login` and retry.",
        )
      }
      return new SyncEngine({ forge: new GitHubForge(token) })
    }

    let emit: ((data: { reason: string }) => Promise<void>) | undefined

    const registration = await ctx.rpc.register(SyncRpc, {
      status: async () => {
        const engine = await makeEngine()
        return (await engine.status()) as unknown as Record<string, unknown>
      },
      setUp: async (input) => {
        const args = input as { repoName?: string; visibility?: "private" | "public"; passphrase?: string; owner?: string }
        if (!args.passphrase) throw new SyncError("BAD_INPUT", "A vault passphrase is required")
        const engine = await makeEngine()
        const result = await engine.setupRepo({
          name: args.repoName,
          visibility: args.visibility,
          owner: args.owner,
          passphrase: args.passphrase,
        })
        await emit?.({ reason: "setup" })
        return result as unknown as Record<string, unknown>
      },
      attach: async (input) => {
        const args = input as { owner?: string; name?: string; passphrase?: string }
        if (!args.owner || !args.name) throw new SyncError("BAD_INPUT", "owner and name are required")
        const engine = await makeEngine()
        const result = await engine.attachRepo({ owner: args.owner, name: args.name, passphrase: args.passphrase })
        await emit?.({ reason: "attach" })
        return result as unknown as Record<string, unknown>
      },
      applyIncoming: async (input) => {
        const args = input as { acceptMcp?: boolean; acceptPlugins?: boolean }
        const engine = await makeEngine()
        const result = await engine.applyIncoming({ acceptMcp: args.acceptMcp, acceptPlugins: args.acceptPlugins })
        await emit?.({ reason: "apply" })
        return result as unknown as Record<string, unknown>
      },
      sync: async (input) => {
        const args = input as { acceptMcp?: boolean; acceptPlugins?: boolean; merge?: boolean }
        const engine = await makeEngine()
        const result = await engine.syncNow({ acceptMcp: args.acceptMcp, acceptPlugins: args.acceptPlugins, merge: args.merge })
        await emit?.({ reason: "sync" })
        return result as unknown as Record<string, unknown>
      },
      mergePr: async () => {
        const engine = await makeEngine()
        const result = await engine.mergeCurrentPr()
        await emit?.({ reason: "merge" })
        return result as unknown as Record<string, unknown>
      },
      unlock: async (input) => {
        const args = input as { passphrase?: string }
        if (!args.passphrase) throw new SyncError("BAD_INPUT", "passphrase is required")
        const engine = await makeEngine()
        const result = await engine.unlockVault(args.passphrase)
        await emit?.({ reason: "unlock" })
        return result as unknown as Record<string, unknown>
      },
      unlockWithRecovery: async (input) => {
        const args = input as { code?: string }
        if (!args.code) throw new SyncError("BAD_INPUT", "code is required")
        const engine = await makeEngine()
        const result = await engine.unlockVaultWithRecovery(args.code)
        await emit?.({ reason: "unlock" })
        return result as unknown as Record<string, unknown>
      },
      findRepos: async () => {
        const engine = await makeEngine()
        const repos = await engine.findSyncRepos()
        return {
          repos: repos.map((r) => ({
            owner: r.owner,
            name: r.name,
            visibility: r.visibility,
            description: r.description ?? "",
            updatedAt: r.updatedAt ?? "",
          })),
        }
      },
      setMcpDisabled: async (input) => {
        const args = input as { name?: string; disabled?: boolean }
        if (!args.name) throw new SyncError("BAD_INPUT", "name is required")
        const engine = await makeEngine()
        const overlay = await engine.setMcpDisabled(args.name, args.disabled !== false)
        await emit?.({ reason: "overlay" })
        return { ok: true, overlay } as unknown as Record<string, unknown>
      },
      changePassphrase: async (input) => {
        const args = input as { currentPassphrase?: string; newPassphrase?: string }
        if (!args.currentPassphrase || !args.newPassphrase) {
          throw new SyncError("BAD_INPUT", "currentPassphrase and newPassphrase are required")
        }
        const engine = await makeEngine()
        const result = await engine.changePassphrase(args.currentPassphrase, args.newPassphrase)
        await emit?.({ reason: "passphrase" })
        return result as unknown as Record<string, unknown>
      },
    })
    emit = async (data) => {
      try {
        await registration.events.emit("changed", data)
      } catch {
        // UI event emission is best-effort.
      }
    }

    // Optional background push/pull. Off by default because it creates PRs without
    // the user watching; enable with plugin options: { autoSync: true, autoSyncIntervalMinutes: 15 }.
    // Interactive confirmations (MCP/plugins) are never auto-accepted: the engine
    // returns "needs_confirmation" and leaves the decision to /sync in the UI.
    let autoTimer: ReturnType<typeof setInterval> | undefined
    let autoFirst: ReturnType<typeof setTimeout> | undefined
    let autoRunning = false
    const options = (ctx.options ?? {}) as { autoSync?: boolean; autoSyncIntervalMinutes?: number }
    if (options.autoSync === true) {
      const intervalMs = Math.max(1, Number(options.autoSyncIntervalMinutes ?? 15) || 15) * 60_000
      const tick = async () => {
        if (autoRunning) return
        autoRunning = true
        try {
          const engine = await makeEngine()
          if (!engine.isConfigured()) return
          const result = await engine.syncNow({})
          if (["pr_created", "pr_updated", "pulled", "merged", "needs_confirmation", "blocked"].includes(result.status)) {
            await emit?.({ reason: `auto:${result.status}` })
          }
        } catch {
          // Background sync is best-effort; the user can always run /sync to see details.
        } finally {
          autoRunning = false
        }
      }
      autoFirst = setTimeout(() => void tick(), 5_000)
      autoFirst.unref?.()
      autoTimer = setInterval(() => void tick(), intervalMs)
      autoTimer.unref?.()
    }

    return async () => {
      emit = undefined
      if (autoTimer) clearInterval(autoTimer)
      if (autoFirst) clearTimeout(autoFirst)
      await registration.dispose()
    }
  },
})
