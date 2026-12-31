import { createSignal } from "solid-js"
import { Plugin } from "@opencode/plugin/tui"
import { SyncRpc } from "./rpc.js"

type ToastVariant = "info" | "success" | "warning" | "error"

interface PlanLike {
  files?: Array<{ path: string; kind: string }>
  mcpServers?: Array<{ name: string; status: string; description: string }>
  plugins?: { added: string[]; removed: string[] }
  secrets?: { added: string[]; changed: string[]; removed: string[] }
  needsMcpConfirmation?: boolean
  needsPluginsConfirmation?: boolean
}

function planSummary(plan: PlanLike | undefined): string {
  if (!plan) return ""
  const lines: string[] = []
  const files = plan.files ?? []
  if (files.length > 0) {
    lines.push(`Files: ${files.length}`)
    for (const f of files.slice(0, 6)) lines.push(`  ${f.kind === "added" ? "+" : f.kind === "removed" ? "-" : "~"} ${f.path}`)
    if (files.length > 6) lines.push(`  … and ${files.length - 6} more`)
  }
  const servers = plan.mcpServers ?? []
  if (servers.length > 0) {
    lines.push("MCP servers:")
    for (const s of servers) {
      lines.push(`  ${s.status === "added" ? "+" : s.status === "removed" ? "-" : "~"} ${s.name} — ${s.description}`)
    }
  }
  const plugins = plan.plugins ?? { added: [], removed: [] }
  if (plugins.added.length > 0) lines.push(`Plugins to install: ${plugins.added.join(", ")}`)
  if (plugins.removed.length > 0) lines.push(`Plugins removed: ${plugins.removed.join(", ")}`)
  const secrets = plan.secrets ?? { added: [], changed: [], removed: [] }
  const secretParts: string[] = []
  if (secrets.added.length) secretParts.push(`added: ${secrets.added.join(", ")}`)
  if (secrets.changed.length) secretParts.push(`rotated: ${secrets.changed.join(", ")}`)
  if (secrets.removed.length) secretParts.push(`removed: ${secrets.removed.join(", ")}`)
  if (secretParts.length > 0) lines.push(`Secrets (encrypted): ${secretParts.join("; ")}`)
  return lines.join("\n")
}

function errorText(error: unknown): string {
  const e = error as { data?: { message?: string }; message?: string }
  return e?.data?.message ?? e?.message ?? String(error)
}

export default Plugin.define({
  id: "opencode-sync.tui",
  async setup(context) {
    const rpc = context.client.rpc(SyncRpc)
    const [status, setStatus] = createSignal<any | null>(null)
    let busy = false
    let disposed = false
    let refreshing = false
    let announced = false

    const toast = (message: string, variant: ToastVariant = "info", title = "opencode-sync") => {
      context.ui.toast.show({ title, message, variant, duration: 5000 })
    }

    const alertError = async (error: unknown) => {
      await context.ui.dialog.alert({ title: "opencode-sync", message: errorText(error) })
    }

    const refresh = async () => {
      if (disposed || refreshing) return
      refreshing = true
      try {
        const next = (await rpc.status({})) as any
        if (!disposed) setStatus(next)
        if (!next.configured && !announced && !disposed) {
          announced = true
          toast("Run /sync to sync your OpenCode setup through your private GitHub repo", "info")
        }
      } catch {
        // OpenCode server may be starting or offline; keep the last known status.
      } finally {
        refreshing = false
      }
    }

    const askPassphrase = async (title = "Unlock secret vault"): Promise<string | undefined> => {
      const passphrase = await context.ui.dialog.prompt({
        title,
        description: "Enter the vault passphrase to decrypt your API keys on this device. Leave empty to use a recovery code instead.",
        placeholder: "Vault passphrase",
      })
      if (passphrase === undefined) return undefined
      if (passphrase.length > 0) return passphrase
      return context.ui.dialog.prompt({ title: "Recovery code", placeholder: "XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" })
    }

    const unlock = async (): Promise<boolean> => {
      const secret = await askPassphrase()
      if (!secret) return false
      try {
        // Recovery codes are long base32 groups; passphrases can be anything, so try
        // the passphrase first and fall back to the recovery code only on failure.
        try {
          await rpc.unlock({ passphrase: secret })
        } catch (firstError) {
          if (!/^[A-Za-z2-7\s-]{20,}$/.test(secret)) throw firstError
          await rpc.unlockWithRecovery({ code: secret })
        }
        toast("Vault unlocked", "success")
        await refresh()
        return true
      } catch (error) {
        await alertError(error)
        return false
      }
    }

    const syncLoop = async (): Promise<void> => {
      let acceptMcp = false
      let acceptPlugins = false
      for (let round = 0; round < 6; round++) {
        const res = (await rpc.sync({ acceptMcp, acceptPlugins })) as any
        if (res.status === "locked") {
          if (!(await unlock())) return
          continue
        }
        if (res.status === "needs_confirmation") {
          const plan = (res.plan ?? {}) as PlanLike
          let mcpOk = true
          let pluginsOk = true
          if (plan.needsMcpConfirmation) {
            mcpOk =
              (await context.ui.dialog.confirm({
                title: "Apply incoming MCP servers?",
                message:
                  `${planSummary({ mcpServers: plan.mcpServers })}\n\nMCP servers can start local processes and receive credentials on this device.` +
                  `\n\nApply these MCP changes on this device?`,
                label: { confirm: "Apply", cancel: "Cancel sync" },
              })) ?? false
            if (!mcpOk) {
              toast("Sync cancelled — nothing was applied", "info")
              return
            }
          }
          if (plan.needsPluginsConfirmation) {
            const added = plan.plugins?.added ?? []
            pluginsOk =
              (await context.ui.dialog.confirm({
                title: "Install synced plugins?",
                message: `These plugins from the repository will be added to your config and installed by OpenCode:\n\n${added.map((p) => `• ${p}`).join("\n")}\n\nPlugins run code inside OpenCode. Install them?`,
                label: { confirm: "Install", cancel: "Cancel sync" },
              })) ?? false
            if (!pluginsOk) {
              toast("Sync cancelled — nothing was applied", "info")
              return
            }
          }
          acceptMcp = mcpOk
          acceptPlugins = pluginsOk
          continue
        }
        if (res.status === "blocked") {
          const findings = (res.findings ?? []) as Array<{ path: string; rule: string; detail: string }>
          const lines = findings.map((f) => `• ${f.path}: ${f.rule} — ${f.detail}`)
          await context.ui.dialog.alert({
            title: "Push blocked: possible secret detected",
            message: `The secret scanner stopped this push. Remove the secret from the file or move it into the vault, then sync again.\n\n${lines.join("\n")}`,
          })
          return
        }
        if (res.status === "pr_created" || res.status === "pr_updated") {
          const pr = res.pr as { number: number; url: string } | undefined
          const summary = planSummary(res.plan)
          const mergeNow =
            (await context.ui.dialog.confirm({
              title: res.status === "pr_created" ? "Sync PR opened" : "Sync PR updated",
              message: `${pr ? `PR #${pr.number}: ${pr.url}\n\n` : ""}${summary}\n\nMerge it now? Merging updates main and lets other devices pull these changes.`,
              label: { confirm: "Merge now", cancel: "Keep PR open" },
            })) ?? false
          if (mergeNow) {
            const merged = (await rpc.mergePr({})) as any
            if (merged.merged) {
              toast(`Merged${merged.pr ? ` PR #${merged.pr.number}` : ""}`, "success")
            } else {
              toast(merged.message ?? "PR was not merged", "warning")
            }
          } else if (pr) {
            toast(`PR ready: ${pr.url}`, "success")
          }
          return
        }
        if (res.status === "merged") {
          toast("PR merged", "success")
          return
        }
        if (res.status === "pulled") {
          const attention = res.needsAttention as Record<string, string> | undefined
          const notice = attention && Object.keys(attention).length > 0 ? `\nMCP disabled here: ${Object.keys(attention).join(", ")}` : ""
          toast(`Pulled incoming changes${notice}`, "success")
          return
        }
        if (res.status === "attached") {
          toast("Repository applied on this device", "success")
          return
        }
        toast("Everything is up to date", "info")
        return
      }
    }

    const runAttach = async (): Promise<void> => {
      const found = (await rpc.findRepos({})) as any
      const repos = (found.repos ?? []) as Array<{ owner: string; name: string; visibility: string; description: string }>
      if (repos.length === 0) {
        await context.ui.dialog.alert({
          title: "No sync repositories found",
          message:
            "No repository with the opencode-sync marker was found on this GitHub account. Create one on another device first, or choose “Create a new repository” here.",
        })
        return
      }
      let picked: string | undefined
      if (repos.length === 1) {
        picked = `${repos[0]!.owner}/${repos[0]!.name}`
      } else {
        picked = await context.ui.dialog.select<string>({
          title: "Connect to existing sync repository",
          placeholder: "Select a repository",
          options: repos.map((r) => ({
            title: `${r.owner}/${r.name}`,
            value: `${r.owner}/${r.name}`,
            description: r.description || r.visibility,
          })),
        })
      }
      if (!picked) return
      const slash = picked.indexOf("/")
      const owner = picked.slice(0, slash)
      const name = picked.slice(slash + 1)
      await rpc.attach({ owner, name })
      toast(`Connected to ${picked} — review incoming changes`, "info")
      await syncLoop()
    }

    const runSetup = async (): Promise<void> => {
      const mode = await context.ui.dialog.select<string>({
        title: "opencode-sync — set up this device",
        placeholder: "Create a new repository or connect to an existing one",
        options: [
          {
            title: "Create a new repository",
            value: "create",
            description: "Creates a private repo (opencode-config by default) under your GitHub account",
          },
          {
            title: "Connect to an existing sync repository",
            value: "attach",
            description: "For a second device: find your repo, review changes, unlock the vault",
          },
        ],
      })
      if (!mode) return
      if (mode === "attach") {
        await runAttach()
        return
      }

      const intro = await context.ui.dialog.confirm({
        title: "Create a new sync repository?",
        message:
          "A GitHub repository will hold your OpenCode config, skills, AGENTS.md and MCP servers.\n\n" +
          "Secrets are replaced with {file:...} references and encrypted in an end-to-end vault before anything leaves this device.",
        label: { confirm: "Continue", cancel: "Cancel" },
      })
      if (!intro) return

      const repoName = await context.ui.dialog.prompt({
        title: "Repository name",
        description: "A repository with this name will be created in your GitHub account (or connected if it already exists).",
        placeholder: "opencode-config",
        value: "opencode-config",
      })
      if (repoName === undefined) return
      const name = repoName.trim() || "opencode-config"

      const visibility = (await context.ui.dialog.select({
        title: "Repository visibility",
        current: "private",
        options: [
          { title: "Private (recommended)", value: "private", description: "Only you can read the repository" },
          {
            title: "Public",
            value: "public",
            description: "Anyone can read config, skills and AGENTS.md — secrets stay encrypted",
          },
        ],
      })) as "private" | "public" | undefined
      if (!visibility) return
      if (visibility === "public") {
        const ok = await context.ui.dialog.confirm({
          title: "Public repository?",
          message:
            "Even without secrets, a public repo exposes personal paths, project names and instructions in AGENTS.md, skills and config. Continue with a public repository?",
          label: { confirm: "Public", cancel: "Use private" },
        })
        if (!ok) return
      }

      const pass1 = await context.ui.dialog.prompt({
        title: "Vault passphrase",
        description: "At least 8 characters. It protects your API keys in the encrypted vault. You will enter it once on each new device.",
        placeholder: "vault passphrase",
      })
      if (pass1 === undefined) return
      if (pass1.length < 8) {
        await context.ui.dialog.alert({ title: "opencode-sync", message: "The vault passphrase must be at least 8 characters." })
        return
      }
      const pass2 = await context.ui.dialog.prompt({ title: "Repeat passphrase", placeholder: "vault passphrase" })
      if (pass2 !== pass1) {
        await context.ui.dialog.alert({ title: "opencode-sync", message: "Passphrases do not match. Run /sync to start again." })
        return
      }

      const setup = (await rpc.setUp({ repoName: name, visibility, passphrase: pass1 })) as any
      await context.ui.dialog.alert({
        title: "Save your recovery code",
        message:
          `Repository created: ${setup.repo?.htmlUrl ?? name}\n\n` +
          `Recovery code (shown only once):\n${setup.recoveryCode}\n\n` +
          "Store it in a password manager. It unlocks the vault if you forget the passphrase; opencode-sync cannot show it again.",
      })
      await syncLoop()
    }

    const runSyncCommand = async (): Promise<void> => {
      if (busy) {
        toast("opencode-sync is already working", "info")
        return
      }
      busy = true
      try {
        const current = (await rpc.status({})) as any
        if (!current.configured) {
          await runSetup()
        } else {
          await syncLoop()
        }
      } catch (error) {
        await alertError(error)
      } finally {
        busy = false
        await refresh()
      }
    }

    const runSetupCommand = async (): Promise<void> => {
      if (busy) return
      busy = true
      try {
        const current = (await rpc.status({})) as any
        if (current.configured) {
          await context.ui.dialog.alert({
            title: "opencode-sync",
            message: `Already connected to ${current.repo?.owner}/${current.repo?.name} as ${current.deviceName}. Run /sync to synchronize.`,
          })
          return
        }
        await runSetup()
      } catch (error) {
        await alertError(error)
      } finally {
        busy = false
        await refresh()
      }
    }

    const showStatus = async (): Promise<void> => {
      try {
        const s = (await rpc.status({})) as any
        if (!s.configured) {
          await context.ui.dialog.alert({
            title: "opencode-sync status",
            message: "Not configured on this device yet. Run /sync to create or connect a repository.",
          })
          return
        }
        const lines: string[] = []
        lines.push(`${s.repo?.owner}/${s.repo?.name} (${s.repo?.visibility})`)
        lines.push(`Device: ${s.deviceName} · branch ${s.branch}`)
        lines.push(
          s.vault?.enabled
            ? `Vault: ${s.vault.locked ? "locked" : "unlocked"} (${s.vault.entries} secret${s.vault.entries === 1 ? "" : "s"})`
            : "Vault: none",
        )
        if (s.pr) lines.push(`PR #${s.pr.number}: ${s.pr.url}`)
        if (s.offline) lines.push(`Offline: ${s.error ?? "cannot reach GitHub"}`)
        if (s.incoming) lines.push(`Incoming changes:\n${planSummary(s.incoming)}`)
        else if (!s.offline) lines.push("Incoming: none")
        if (s.local?.files?.length) {
          lines.push(`Local changes (not pushed): ${s.local.files.length}`)
          for (const f of s.local.files.slice(0, 5)) lines.push(`  ${f.path}`)
        }
        if (s.needsAttention && Object.keys(s.needsAttention).length > 0) {
          lines.push("MCP disabled here:")
          for (const [name, reason] of Object.entries(s.needsAttention)) lines.push(`  ${name}: ${reason}`)
        }
        await context.ui.dialog.alert({ title: "opencode-sync status", message: lines.join("\n") })
      } catch (error) {
        await alertError(error)
      }
    }

    context.keymap.layer(() => ({
      mode: "global",
      priority: 20,
      commands: [
        {
          id: "opencode-sync.sync",
          title: "Sync: sync now (or set up on first run)",
          description: "Pull incoming OpenCode config changes and push local ones as a PR",
          group: "opencode-sync",
          palette: true,
          slash: { name: "sync" },
          run: async () => {
            await runSyncCommand()
          },
        },
        {
          id: "opencode-sync.setup",
          title: "Sync: set up on this device",
          description: "Create a GitHub repo or connect this device to an existing sync repository",
          group: "opencode-sync",
          palette: true,
          slash: { name: "sync-setup" },
          run: async () => {
            await runSetupCommand()
          },
        },
        {
          id: "opencode-sync.status",
          title: "Sync: show status",
          description: "Show opencode-sync repo, vault, incoming and local changes",
          group: "opencode-sync",
          palette: true,
          slash: { name: "sync-status" },
          run: async () => {
            await showStatus()
          },
        },
      ],
    }))

    const unregisterFooter = context.ui.slot({
      append: "home.footer.status",
      render: () => {
        const s = status()
        if (!s?.configured) return <text fg={context.theme.text.base}>SYNC · /sync</text>
        let label = "SYNC ✓"
        if (s.vaultLocked) label = "SYNC · locked"
        else if (s.incoming) label = "SYNC ↓ incoming"
        else if (s.local?.files?.length) label = `SYNC ●${s.local.files.length}`
        else if (s.pr) label = `SYNC PR #${s.pr.number}`
        return <text fg={context.theme.text.base}>{label}</text>
      },
    })

    // Best-effort reactive refresh; polling catches edits made outside OpenCode too.
    const timer = setInterval(() => {
      void refresh()
    }, 30_000)
    void refresh()

    return () => {
      disposed = true
      clearInterval(timer)
      unregisterFooter()
    }
  },
})
