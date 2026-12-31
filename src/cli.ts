#!/usr/bin/env node
import readline from "node:readline/promises"
import { stdin as input, stdout as output } from "node:process"
import { SyncError, isSyncError } from "./core/errors.js"
import type { ChangePlan } from "./core/describe.js"
import { GitHubForge, resolveGithubToken } from "./core/github.js"
import { SyncEngine } from "./core/engine.js"
import type { Visibility } from "./core/forge.js"
import { DEFAULT_REPO_NAME } from "./core/paths.js"

const VERSION = "0.1.0"
const YES = new Set(["yes", "y", "д", "да"])

const useColor = !!output.isTTY && !process.env.NO_COLOR
const paint = (code: string, text: string) => (useColor ? `\x1b[${code}m${text}\x1b[0m` : text)
const bold = (text: string) => paint("1", text)
const dim = (text: string) => paint("2", text)
const green = (text: string) => paint("32", text)
const yellow = (text: string) => paint("33", text)
const red = (text: string) => paint("31", text)
const cyan = (text: string) => paint("36", text)

interface ParsedArgs {
  command?: string
  positional: string[]
  values: Record<string, string>
  flags: Set<string>
}

const VALUE_FLAGS = new Set(["name", "owner", "passphrase", "repo", "data-dir", "config-dir"])
const BOOL_FLAGS = new Set(["public", "private", "yes", "merge", "json", "help", "version", "recovery"])

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = { positional: [], values: {}, flags: new Set() }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    if (!arg.startsWith("--")) {
      if (parsed.command === undefined) parsed.command = arg
      else parsed.positional.push(arg)
      continue
    }
    const eq = arg.indexOf("=")
    const key = eq >= 0 ? arg.slice(2, eq) : arg.slice(2)
    const inlineValue = eq >= 0 ? arg.slice(eq + 1) : undefined
    if (BOOL_FLAGS.has(key)) {
      if (inlineValue !== undefined) throw new SyncError("BAD_INPUT", `Flag --${key} does not take a value`)
      parsed.flags.add(key)
      continue
    }
    if (VALUE_FLAGS.has(key)) {
      const value = inlineValue ?? argv[++i]
      if (value === undefined) throw new SyncError("BAD_INPUT", `Flag --${key} requires a value`)
      parsed.values[key] = value
      continue
    }
    throw new SyncError("BAD_INPUT", `Unknown flag: --${key}`)
  }
  return parsed
}

let rl: readline.Interface | undefined
function getRl(): readline.Interface {
  if (!rl) rl = readline.createInterface({ input, output })
  return rl
}

async function ask(prompt: string): Promise<string> {
  const answer = await getRl().question(prompt)
  return answer.trim()
}

async function askYesNo(prompt: string, defaultYes = false): Promise<boolean> {
  if (!input.isTTY) return false
  const suffix = defaultYes ? " [Y/n] " : " [y/N] "
  const answer = (await ask(`${prompt}${suffix}`)).toLowerCase()
  if (!answer) return defaultYes
  return YES.has(answer)
}

/** Prompt without echoing typed characters on an interactive terminal. */
async function askHidden(prompt: string): Promise<string> {
  if (!input.isTTY) return ask(prompt)
  // Raw mode and readline cannot share stdin; close the line interface first.
  if (rl) {
    rl.close()
    rl = undefined
  }
  output.write(prompt)
  return new Promise<string>((resolve) => {
    const stream = input
    stream.setRawMode(true)
    stream.resume()
    stream.setEncoding("utf8")
    let value = ""
    const finish = (result?: string) => {
      stream.off("data", onData)
      stream.setRawMode(false)
      stream.pause()
      output.write("\n")
      if (result === undefined) process.exit(130)
      resolve(result)
    }
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          finish(value)
          return
        }
        if (ch === "\u0003") {
          finish(undefined)
          return
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1)
            output.write("\b \b")
          }
          continue
        }
        if (ch === "\u001b") continue
        value += ch
        output.write("*")
      }
    }
    stream.on("data", onData)
  })
}

function closePrompts(): void {
  rl?.close()
  rl = undefined
}

function helpText(): string {
  return `opencode-sync ${VERSION} — sync your OpenCode setup across devices through your own GitHub repo

Usage: opencode-sync <command> [options]

Commands:
  setup                 Create a GitHub repo, initialize the encrypted vault and open the first PR
    --name <repo>       Repository name (default: ${DEFAULT_REPO_NAME})
    --public            Create a public repository (default: private; configs may contain personal data)
    --owner <owner>     GitHub user or organization that owns the repo (default: authenticated user)
    --passphrase <p>    Vault passphrase (prefer the interactive prompt; flag is visible in shell history)
    --merge             Merge the first PR right after it is created
  attach [owner/repo]   Connect this device to an existing sync repository
    --passphrase <p>    Vault passphrase (prompted if omitted and the vault is locked)
    --recovery          Ask for the recovery code instead of the passphrase
  status                Show repo, vault, incoming changes, local changes and PR state
  sync                  Pull incoming changes (with MCP/plugin confirmation) and push local ones as a PR
    --yes               Confirm MCP servers and plugins without prompting
    --merge             Merge the PR right after it is created or updated
  merge                 Merge the current device's open sync PR
  unlock                Unlock the encrypted vault with the passphrase (or --recovery)
  mcp enable <name>     Enable an MCP server on this device only (never synced)
  mcp disable <name>    Disable an MCP server on this device only (never synced)
  change-passphrase     Re-wrap the vault key with a new passphrase
  find                  List sync repositories found on the connected GitHub account
  help                  Show this help

Global options:
  --json                Machine-readable output where supported
  --config-dir <dir>    Override OpenCode config dir (default: ~/.config/opencode)
  --data-dir <dir>      Override plugin state dir (default: ~/.local/share/opencode/opencode-sync)

GitHub auth: GITHUB_TOKEN / GH_TOKEN, an existing \`gh auth login\`, or GitHub integration inside OpenCode.
`
}

async function makeEngine(parsed: ParsedArgs): Promise<SyncEngine> {
  const token = await resolveGithubToken()
  if (!token) {
    throw new SyncError(
      "NOT_AUTHORIZED",
      "GitHub token not found. Set GITHUB_TOKEN (classic PAT with 'repo' scope), run `gh auth login`, or use OpenCode with a connected GitHub account.",
    )
  }
  const forge = new GitHubForge(token)
  const paths: { configDir?: string; dataDir?: string } = {}
  if (parsed.values["config-dir"]) paths.configDir = parsed.values["config-dir"]
  if (parsed.values["data-dir"]) paths.dataDir = parsed.values["data-dir"]
  return new SyncEngine({ forge, paths })
}

function printPlan(plan: ChangePlan, options: { allFiles?: boolean } = {}): void {
  const maxFiles = options.allFiles ? 200 : 40
  if (plan.files.length > 0) {
    console.log(bold("Files:"))
    for (const file of plan.files.slice(0, maxFiles)) {
      const mark = file.kind === "added" ? green("A") : file.kind === "removed" ? red("D") : yellow("M")
      console.log(`  ${mark} ${file.path}`)
    }
    if (plan.files.length > maxFiles) console.log(dim(`  … and ${plan.files.length - maxFiles} more`))
  }
  if (plan.mcpServers.length > 0) {
    console.log(bold("MCP servers:"))
    for (const s of plan.mcpServers) {
      const mark = s.status === "added" ? green("+") : s.status === "removed" ? red("-") : yellow("~")
      console.log(`  ${mark} ${s.name} ${dim("—")} ${s.description}`)
    }
  }
  if (plan.plugins.added.length || plan.plugins.removed.length) {
    console.log(bold("Plugins:"))
    for (const p of plan.plugins.added) console.log(`  ${green("+")} ${p}`)
    for (const p of plan.plugins.removed) console.log(`  ${red("-")} ${p}`)
  }
  if (plan.secrets.added.length || plan.secrets.changed.length || plan.secrets.removed.length) {
    console.log(bold("Secrets (encrypted, names only):"))
    for (const s of plan.secrets.added) console.log(`  ${green("+")} ${s}`)
    for (const s of plan.secrets.changed) console.log(`  ${yellow("~")} ${s}`)
    for (const s of plan.secrets.removed) console.log(`  ${red("-")} ${s}`)
  }
}

interface Confirmations {
  acceptMcp: boolean
  acceptPlugins: boolean
}

async function confirmPlan(plan: ChangePlan, autoYes: boolean, jsonMode: boolean): Promise<Confirmations | undefined> {
  if (!plan.requiresConfirmation) return { acceptMcp: true, acceptPlugins: true }
  if (jsonMode || !input.isTTY) {
    if (!autoYes) return undefined
    return { acceptMcp: true, acceptPlugins: true }
  }
  let acceptMcp = false
  let acceptPlugins = false
  if (plan.needsMcpConfirmation) {
    printPlan(plan)
    console.log(yellow("MCP servers run local commands or receive credentials on this device."))
    acceptMcp = autoYes || (await askYesNo("Apply these MCP server changes on this device?", false))
    if (!acceptMcp) return undefined
  }
  if (plan.needsPluginsConfirmation) {
    console.log(bold("Plugins to install (they run code inside OpenCode):"))
    for (const p of plan.plugins.added) console.log(`  ${green("+")} ${p}`)
    acceptPlugins = autoYes || (await askYesNo("Install these plugins on this device?", false))
    if (!acceptPlugins) return undefined
  }
  return { acceptMcp, acceptPlugins }
}

async function ensureUnlockedForCli(engine: SyncEngine, parsed: ParsedArgs, jsonMode: boolean): Promise<boolean> {
  const status = await engine.status()
  if (!status.configured || !status.vaultLocked) return true
  if (jsonMode || !input.isTTY) return false
  for (let attempt = 0; attempt < 3; attempt++) {
    const passphrase = await askHidden("Vault passphrase (empty line for recovery code): ")
    try {
      if (passphrase) {
        const res = await engine.unlockVault(passphrase)
        console.log(green(`Vault unlocked (${res.entries} secret${res.entries === 1 ? "" : "s"}).`))
      } else {
        const code = await ask("Recovery code: ")
        const res = await engine.unlockVaultWithRecovery(code)
        console.log(green(`Vault unlocked with recovery code (${res.entries} secrets).`))
      }
      return true
    } catch (error) {
      console.log(red(error instanceof Error ? error.message : String(error)))
    }
  }
  return false
}

async function runSyncFlow(engine: SyncEngine, parsed: ParsedArgs, opts: { mergeRequested: boolean; autoYes: boolean; jsonMode: boolean }): Promise<number> {
  let acceptMcp = false
  let acceptPlugins = false
  for (let round = 0; round < 6; round++) {
    const result = await engine.syncNow({ acceptMcp, acceptPlugins })
    if (result.status === "needs_confirmation") {
      if (!result.plan) return 1
      printPlan(result.plan)
      const confirmed = await confirmPlan(result.plan, opts.autoYes, opts.jsonMode)
      if (!confirmed) {
        if (opts.jsonMode) console.log(JSON.stringify(result, null, 2))
        else console.log(yellow("Nothing was applied. Run sync again and confirm the changes when ready."))
        return opts.jsonMode ? 2 : 0
      }
      acceptMcp = confirmed.acceptMcp
      acceptPlugins = confirmed.acceptPlugins
      continue
    }
    if (result.status === "locked") {
      if (opts.jsonMode) {
        console.log(JSON.stringify(result, null, 2))
        return 2
      }
      const unlocked = await ensureUnlockedForCli(engine, parsed, opts.jsonMode)
      if (!unlocked) {
        console.log(red("The vault is locked. Run `opencode-sync unlock` first."))
        return 1
      }
      continue
    }
    if (result.status === "blocked") {
      if (opts.jsonMode) {
        console.log(JSON.stringify(result, null, 2))
      } else {
        console.log(red("Push blocked: the secret scanner found something that looks like a secret."))
        for (const f of result.findings ?? []) console.log(`  ${red("!")} ${f.path}: ${f.rule} — ${f.detail}`)
        console.log(dim("Remove the secret from the file (or move it into the vault via a {file:...} reference) and run sync again."))
      }
      return 1
    }
    if (result.status === "pr_created" || result.status === "pr_updated") {
      if (opts.jsonMode && !opts.mergeRequested) {
        console.log(JSON.stringify(result, null, 2))
        return 0
      }
      console.log(green(`PR ${result.status === "pr_created" ? "created" : "updated"}: ${result.pr?.url ?? "(no url)"}`))
      if (result.plan) printPlan(result.plan)
      if (result.needsAttention && Object.keys(result.needsAttention).length > 0) {
        console.log(yellow("MCP servers disabled on this device:"))
        for (const [name, reason] of Object.entries(result.needsAttention)) console.log(`  - ${name}: ${reason}`)
      }
      let shouldMerge = opts.mergeRequested
      if (!shouldMerge && !opts.jsonMode && input.isTTY) shouldMerge = await askYesNo("Merge this PR now?", false)
      if (shouldMerge) {
        const merged = await engine.mergeCurrentPr()
        if (merged.merged) {
          console.log(green(`Merged${merged.pr ? ` PR #${merged.pr.number}` : ""}.`))
          return 0
        }
        console.log(yellow(`PR was not merged: ${merged.message ?? "unknown reason"}`))
        return 0
      }
      return 0
    }
    if (result.status === "merged") {
      if (opts.jsonMode) console.log(JSON.stringify(result, null, 2))
      else console.log(green(`Merged PR${result.pr ? ` #${result.pr.number}` : ""}.`))
      return 0
    }
    // up_to_date, pulled, attached
    if (opts.jsonMode) {
      console.log(JSON.stringify(result, null, 2))
      return 0
    }
    if (result.status === "pulled") {
      console.log(green("Pulled incoming changes."))
      if (result.plan) printPlan(result.plan)
    } else if (result.status === "attached") {
      console.log(green("Repository applied on this device."))
    } else {
      console.log(green("Everything is up to date."))
    }
    if (result.needsAttention && Object.keys(result.needsAttention).length > 0) {
      console.log(yellow("MCP servers disabled on this device:"))
      for (const [name, reason] of Object.entries(result.needsAttention)) console.log(`  - ${name}: ${reason}`)
    }
    return 0
  }
  console.log(red("Too many confirmation rounds; aborting."))
  return 1
}

async function promptNewPassphrase(parsed: ParsedArgs): Promise<string> {
  if (parsed.values.passphrase) return parsed.values.passphrase
  if (!input.isTTY) throw new SyncError("BAD_INPUT", "Pass --passphrase when stdin is not an interactive terminal")
  const first = await askHidden("New vault passphrase (min 8 chars, shown as *): ")
  if (first.length < 8) throw new SyncError("BAD_INPUT", "Vault passphrase must be at least 8 characters")
  const second = await askHidden("Repeat vault passphrase: ")
  if (first !== second) throw new SyncError("BAD_INPUT", "Passphrases do not match")
  return first
}

async function cmdSetup(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  const jsonMode = parsed.flags.has("json")
  let name = parsed.values.name ?? DEFAULT_REPO_NAME
  let visibility: Visibility = parsed.flags.has("public") ? "public" : "private"
  if (input.isTTY && !jsonMode) {
    if (!parsed.values.name) {
      const answer = await ask(`Repository name [${DEFAULT_REPO_NAME}]: `)
      if (answer) name = answer
    }
    if (!parsed.flags.has("public") && !parsed.flags.has("private")) {
      const answer = (await ask("Repository visibility — 1) Private (recommended)  2) Public  [1]: ")).toLowerCase()
      visibility = answer === "2" || answer === "public" ? "public" : "private"
    }
  }
  if (visibility === "public" && !jsonMode && input.isTTY) {
    const ok = await askYesNo(
      "A public repo exposes your AGENTS.md, skills and config structure to everyone (secrets stay encrypted). Continue public?",
      false,
    )
    if (!ok) {
      console.log("Aborted. Re-run without --public to create a private repository.")
      return 0
    }
  }
  const passphrase = await promptNewPassphrase(parsed)
  const setup = await engine.setupRepo({ name, visibility, owner: parsed.values.owner, passphrase })
  if (!jsonMode) {
    console.log(green(`Repository created: ${setup.repo.htmlUrl}`))
    console.log(`Device branch: ${cyan(setup.branch)}`)
    console.log("")
    console.log(yellow(bold("Recovery code — save it now; it is shown only once:")))
    console.log(yellow(bold(`  ${setup.recoveryCode}`)))
    console.log(dim("Keep it in a password manager together with the passphrase. It can unlock the secret vault if you forget the passphrase."))
    console.log("")
  }
  if (jsonMode) {
    const sync = await engine.syncNow({})
    let mergeResult: unknown = null
    if (sync.status === "blocked") {
      console.log(JSON.stringify({ setup: { repo: setup.repo.htmlUrl, branch: setup.branch, recoveryCode: setup.recoveryCode }, sync }, null, 2))
      return 1
    }
    if (parsed.flags.has("merge") && sync.pr) mergeResult = await engine.mergeCurrentPr()
    console.log(
      JSON.stringify(
        { setup: { repo: setup.repo.htmlUrl, branch: setup.branch, recoveryCode: setup.recoveryCode }, sync, merge: mergeResult },
        null,
        2,
      ),
    )
    return 0
  }
  const exit = await runSyncFlow(engine, parsed, {
    mergeRequested: parsed.flags.has("merge"),
    autoYes: parsed.flags.has("yes") || jsonMode,
    jsonMode,
  })
  console.log(dim(`Store the recovery code safely — opencode-sync cannot show it again.`))
  return exit
}

async function resolveRepoArg(engine: SyncEngine, parsed: ParsedArgs): Promise<{ owner: string; name: string } | undefined> {
  const spec = parsed.positional[0] ?? parsed.values.repo
  if (spec) {
    const [owner, name] = spec.includes("/") ? spec.split("/") : [undefined, spec]
    if (!name) throw new SyncError("BAD_INPUT", "Repository must be specified as owner/name")
    if (!owner) throw new SyncError("BAD_INPUT", "Repository must be specified as owner/name")
    return { owner, name }
  }
  const repos = await engine.findSyncRepos()
  if (repos.length === 0) {
    console.log("No sync repositories found on the connected GitHub account.")
    console.log("Run `opencode-sync setup` to create one on this device.")
    return undefined
  }
  if (repos.length === 1) {
    console.log(`Found sync repository: ${repos[0]!.owner}/${repos[0]!.name}`)
    return { owner: repos[0]!.owner, name: repos[0]!.name }
  }
  if (!input.isTTY) {
    console.log("Multiple sync repositories found; pass owner/name:")
    for (const r of repos) console.log(`  ${r.owner}/${r.name}`)
    return undefined
  }
  repos.forEach((r, i) => console.log(`  ${i + 1}. ${r.owner}/${r.name} ${dim(r.description ?? "")}`))
  const answer = await ask("Select repository number: ")
  const index = Number.parseInt(answer, 10) - 1
  const chosen = repos[index]
  if (!chosen) throw new SyncError("BAD_INPUT", "Invalid selection")
  return { owner: chosen.owner, name: chosen.name }
}

async function cmdAttach(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  const jsonMode = parsed.flags.has("json")
  const target = await resolveRepoArg(engine, parsed)
  if (!target) return 1
  const attach = await engine.attachRepo({ owner: target.owner, name: target.name, passphrase: parsed.values.passphrase })
  if (!jsonMode) {
    console.log(green(`Connected to ${attach.repo.owner}/${attach.repo.name} (${attach.repo.visibility}).`))
    console.log(bold("Incoming plan:"))
    printPlan(attach.plan, { allFiles: true })
    if (attach.unlockError) console.log(yellow(`Passphrase did not unlock the vault: ${attach.unlockError}`))
  }
  let acceptMcp = false
  let acceptPlugins = false
  if (attach.plan.requiresConfirmation) {
    const confirmed = await confirmPlan(attach.plan, parsed.flags.has("yes") || false, jsonMode)
    if (!confirmed) {
      if (jsonMode) console.log(JSON.stringify(attach, null, 2))
      else console.log(yellow("Nothing was applied yet. Run `opencode-sync sync` when you are ready to confirm the plan."))
      return jsonMode ? 2 : 0
    }
    acceptMcp = confirmed.acceptMcp
    acceptPlugins = confirmed.acceptPlugins
  } else if (parsed.flags.has("yes")) {
    acceptMcp = true
    acceptPlugins = true
  }

  if (attach.vaultLocked) {
    if (jsonMode || !input.isTTY) {
      if (jsonMode) console.log(JSON.stringify(attach, null, 2))
      else console.log(yellow("Vault is locked. Run `opencode-sync unlock --recovery` (or pass --passphrase) and then `opencode-sync sync`."))
      return 2
    }
    let unlocked = false
    for (let attempt = 0; attempt < 3 && !unlocked; attempt++) {
      try {
        if (parsed.flags.has("recovery")) {
          const code = await ask("Recovery code: ")
          await engine.unlockVaultWithRecovery(code)
        } else {
          const passphrase = await askHidden("Vault passphrase: ")
          await engine.unlockVault(passphrase)
        }
        unlocked = true
      } catch (error) {
        console.log(red(error instanceof Error ? error.message : String(error)))
      }
    }
    if (!unlocked) {
      console.log(red("Could not unlock the vault. The repository is attached; run `opencode-sync unlock` and `opencode-sync sync` later."))
      return 1
    }
    console.log(green("Vault unlocked."))
  }

  const applied = await engine.applyIncoming({ acceptMcp, acceptPlugins })
  if (applied.status === "needs_confirmation") {
    printPlan(applied.plan)
    console.log(yellow("Confirmation required. Run sync again."))
    return 2
  }
  if (jsonMode) {
    console.log(JSON.stringify({ attach: { repo: attach.repo, plan: attach.plan }, apply: applied }, null, 2))
    return 0
  }
  console.log(green(`Applied ${attach.repo.owner}/${attach.repo.name} on this device.`))
  if (applied.written?.length) console.log(dim(`Written: ${applied.written.length} paths, removed: ${applied.removed?.length ?? 0}`))
  if (applied.needsAttention && Object.keys(applied.needsAttention).length > 0) {
    console.log(yellow("MCP servers disabled on this device:"))
    for (const [name, reason] of Object.entries(applied.needsAttention)) console.log(`  - ${name}: ${reason}`)
  }
  console.log(dim("Restart or reload OpenCode if a provider still shows an empty key; the config files were updated live."))
  const status = await engine.status()
  if (status.local && status.local.files.length > 0) {
    console.log(yellow(`Local files not in the repo yet (${status.local.files.length}): run \`opencode-sync sync\` to propose them in a PR.`))
  }
  return 0
}

async function cmdStatus(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  const status = await engine.status()
  if (parsed.flags.has("json")) {
    console.log(JSON.stringify(status, null, 2))
    return 0
  }
  if (!status.configured) {
    console.log("opencode-sync is not configured on this device.")
    console.log(dim("Run `opencode-sync setup` or `/sync` in OpenCode."))
    return 0
  }
  console.log(bold(`${status.repo?.owner}/${status.repo?.name}`) + dim(` (${status.repo?.visibility})`))
  console.log(`Device: ${status.deviceName}  branch: ${cyan(status.branch ?? "")}`)
  if (status.vault?.enabled) {
    console.log(`Vault:  ${status.vault.locked ? red("locked") : green("unlocked")} (${status.vault.entries} secret${status.vault.entries === 1 ? "" : "s"})`)
  } else {
    console.log("Vault:  none")
  }
  if (status.offline) {
    console.log(red(`GitHub/network unavailable: ${status.error}`))
  } else {
    console.log(`Main:   ${status.mainSha?.slice(0, 7)}  baseline: ${status.baselineSha?.slice(0, 7)}${status.attached ? "" : " (not applied yet)"}`)
  }
  if (status.pr) console.log(`PR:     #${status.pr.number} ${status.pr.url}`)
  if (status.incoming) {
    console.log(bold("Incoming:"))
    printPlan(status.incoming)
    if (status.incoming.requiresConfirmation) console.log(yellow("  Needs confirmation on this device before it is applied."))
  } else if (!status.offline) {
    console.log("Incoming: none")
  }
  if (status.local) {
    if (status.local.files.length === 0) console.log("Local:  no unpushed changes")
    else {
      console.log(bold("Local changes:"))
      for (const f of status.local.files) {
        const mark = f.kind === "added" ? green("A") : f.kind === "removed" ? red("D") : yellow("M")
        console.log(`  ${mark} ${f.path}`)
      }
      console.log(dim("  Run `opencode-sync sync` to push them as a PR."))
    }
  }
  if (status.needsAttention && Object.keys(status.needsAttention).length > 0) {
    console.log(yellow("MCP servers disabled on this device:"))
    for (const [name, reason] of Object.entries(status.needsAttention)) console.log(`  - ${name}: ${reason}`)
  }
  return 0
}

async function cmdSync(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  const status = await engine.status()
  if (!status.configured) throw new SyncError("NOT_CONFIGURED", "opencode-sync is not set up on this device. Run `opencode-sync setup` or `opencode-sync attach` first.")
  const jsonMode = parsed.flags.has("json")
  if (status.vaultLocked) {
    if (jsonMode) {
      console.log(JSON.stringify(status, null, 2))
      return 2
    }
    const unlocked = await ensureUnlockedForCli(engine, parsed, jsonMode)
    if (!unlocked) {
      console.log(red("The vault is locked. Run `opencode-sync unlock` first (use --recovery if you forgot the passphrase)."))
      return 2
    }
  }
  return runSyncFlow(engine, parsed, {
    mergeRequested: parsed.flags.has("merge"),
    autoYes: parsed.flags.has("yes") || false,
    jsonMode,
  })
}

async function cmdMerge(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  const res = await engine.mergeCurrentPr()
  if (parsed.flags.has("json")) {
    console.log(JSON.stringify(res, null, 2))
    return res.merged ? 0 : 1
  }
  if (res.merged) {
    console.log(green(`Merged PR${res.pr ? ` #${res.pr.number}` : ""}${res.mainSha ? ` (main is now ${res.mainSha.slice(0, 7)})` : ""}.`))
    return 0
  }
  console.log(yellow(`PR was not merged: ${res.message ?? "unknown reason"}`))
  return 1
}

async function cmdUnlock(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  if (!engine.isConfigured()) throw new SyncError("NOT_CONFIGURED", "opencode-sync is not set up on this device.")
  const passphrase = parsed.values.passphrase ?? (await askHidden("Vault passphrase: "))
  const res = await engine.unlockVault(passphrase)
  if (parsed.flags.has("json")) console.log(JSON.stringify(res, null, 2))
  else console.log(green(`Vault unlocked (${res.entries} secret${res.entries === 1 ? "" : "s"}).`))
  return 0
}

async function cmdUnlockRecovery(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  if (!engine.isConfigured()) throw new SyncError("NOT_CONFIGURED", "opencode-sync is not set up on this device.")
  const code = await ask("Recovery code: ")
  const res = await engine.unlockVaultWithRecovery(code)
  if (parsed.flags.has("json")) console.log(JSON.stringify(res, null, 2))
  else console.log(green(`Vault unlocked with recovery code (${res.entries} secret${res.entries === 1 ? "" : "s"}).`))
  return 0
}

async function cmdMcp(parsed: ParsedArgs): Promise<number> {
  const action = parsed.positional[0]
  const name = parsed.positional[1]
  if ((action !== "enable" && action !== "disable") || !name) {
    throw new SyncError("BAD_INPUT", "Usage: opencode-sync mcp <enable|disable> <server-name>")
  }
  const engine = await makeEngine(parsed)
  const overlay = await engine.setMcpDisabled(name, action === "disable")
  if (parsed.flags.has("json")) console.log(JSON.stringify(overlay, null, 2))
  else console.log(green(`MCP server "${name}" ${action === "disable" ? "disabled" : "enabled"} on this device only.`))
  return 0
}

async function cmdChangePassphrase(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  if (!engine.isConfigured()) throw new SyncError("NOT_CONFIGURED", "opencode-sync is not set up on this device.")
  const current = await askHidden("Current vault passphrase: ")
  const next = await promptNewPassphrase(parsed)
  await engine.changePassphrase(current, next)
  console.log(green("Passphrase changed. The new wrapped key will be pushed with the next sync."))
  return 0
}

async function cmdFind(parsed: ParsedArgs): Promise<number> {
  const engine = await makeEngine(parsed)
  const repos = await engine.findSyncRepos()
  if (parsed.flags.has("json")) {
    console.log(JSON.stringify(repos, null, 2))
    return 0
  }
  if (repos.length === 0) {
    console.log("No sync repositories found.")
    return 0
  }
  for (const repo of repos) {
    console.log(`${repo.owner}/${repo.name} ${dim(repo.visibility)} ${dim(repo.htmlUrl)}`)
    if (repo.description) console.log(`  ${repo.description}`)
  }
  return 0
}

async function main(): Promise<number> {
  const parsed = parseArgs(process.argv.slice(2))
  if (parsed.flags.has("version") || parsed.command === "version") {
    console.log(VERSION)
    return 0
  }
  if (parsed.flags.has("help") || !parsed.command || parsed.command === "help") {
    console.log(helpText())
    return 0
  }
  switch (parsed.command) {
    case "setup":
      return cmdSetup(parsed)
    case "attach":
      return cmdAttach(parsed)
    case "status":
      return cmdStatus(parsed)
    case "sync":
      return cmdSync(parsed)
    case "merge":
      return cmdMerge(parsed)
    case "unlock":
      return parsed.flags.has("recovery") ? cmdUnlockRecovery(parsed) : cmdUnlock(parsed)
    case "mcp":
      return cmdMcp(parsed)
    case "change-passphrase":
      return cmdChangePassphrase(parsed)
    case "find":
      return cmdFind(parsed)
    default:
      throw new SyncError("BAD_INPUT", `Unknown command: ${parsed.command}. Run \`opencode-sync help\`.`)
  }
}

main()
  .then((code) => {
    closePrompts()
    process.exitCode = code
  })
  .catch((error) => {
    closePrompts()
    const jsonMode = process.argv.includes("--json")
    if (isSyncError(error) && error.code === "CONFLICT") {
      const details = error.details as { conflicts?: string[] } | undefined
      if (jsonMode) console.log(JSON.stringify({ error: { code: error.code, message: error.message, conflicts: details?.conflicts } }, null, 2))
      else {
        console.error(red(error.message))
        for (const c of details?.conflicts ?? []) console.error(`  - ${c}`)
        console.error(dim("Pull the incoming change or edit your local config so both sides agree, then run sync again."))
      }
    } else if (jsonMode) {
      const e = error as { code?: string; message?: string; details?: unknown }
      console.log(JSON.stringify({ error: { code: e.code ?? "ERROR", message: e.message ?? String(error), details: e.details } }, null, 2))
    } else {
      console.error(red(error instanceof Error ? error.message : String(error)))
      if (isSyncError(error) && error.code === "SECRET_SCAN_BLOCKED") {
        const findings = (error.details as Array<{ path: string; rule: string; detail: string }> | undefined) ?? []
        for (const f of findings) console.error(`  - ${f.path}: ${f.rule} — ${f.detail}`)
      }
    }
    process.exitCode = 1
  })
