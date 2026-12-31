import { describe, expect, it } from "vitest"
import serverPlugin from "../src/index.js"
import { SyncRpc } from "../src/rpc.js"

describe("server plugin", () => {
  it("registers the RPC contract and reports missing GitHub auth cleanly", async () => {
    const handlers: Record<string, (...args: any[]) => Promise<any>> = {}
    const emitted: unknown[] = []
    let disposed = false
    let definition: unknown

    const ctx = {
      options: {},
      integration: {
        connection: {
          active: async () => undefined,
          resolve: async () => undefined,
        },
      },
      rpc: {
        register: async (def: unknown, registered: Record<string, (...args: any[]) => Promise<any>>) => {
          definition = def
          Object.assign(handlers, registered)
          return {
            events: { emit: async (...args: unknown[]) => void emitted.push(args) },
            dispose: async () => {
              disposed = true
            },
          }
        },
      },
    }

    const savedGithub = process.env.GITHUB_TOKEN
    const savedGh = process.env.GH_TOKEN
    delete process.env.GITHUB_TOKEN
    delete process.env.GH_TOKEN
    try {
      expect(serverPlugin.id).toBe("opencode-sync")
      const cleanup = await serverPlugin.setup(ctx as any)
      expect(definition).toBe(SyncRpc)
      expect(Object.keys(handlers).sort()).toEqual(Object.keys(SyncRpc.methods).sort())
      await expect(handlers.status!({})).rejects.toMatchObject({ code: "NOT_AUTHORIZED" })
      await expect(handlers.findRepos!({})).rejects.toMatchObject({ code: "NOT_AUTHORIZED" })
      await expect(handlers.setMcpDisabled!({})).rejects.toMatchObject({ code: "BAD_INPUT" })
      await cleanup?.()
      expect(disposed).toBe(true)
    } finally {
      if (savedGithub !== undefined) process.env.GITHUB_TOKEN = savedGithub
      if (savedGh !== undefined) process.env.GH_TOKEN = savedGh
    }
  })
})
