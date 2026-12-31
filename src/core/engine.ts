import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { randomBytes } from "node:crypto"
import { buildPrBody, buildPrTitle, GENERATED_PATHS, isDisplayPath, type ChangePlan } from "./describe.js"
import { SyncError, isSyncError } from "./errors.js"
import type { Forge, PullRequestRef, RepoRef, Visibility } from "./forge.js"
import { Git } from "./git.js"
import { parseJsonc, stringifyCanonical } from "./json.js"
import {
  applyGeneratedFiles,
  applyLocalSnapshot,
  checkMcpPortability,
  collectRawLocalFiles,
  defaultManifest,
  describeMcpServer,
  emptyOverlay,
  isEmptyMcpDelta,
  getMcpServers,
  getPluginNames,
  mcpDelta,
  parseConfigFromSnapshot,
  pluginDelta,
  readManifestFromSnapshot,
  renderReadme,
  repoPathToLocal,
  seedOverlayFromLocalConfig,
  setLocalMcpDisabled,
  stripLocalConfigFields,
  type Manifest,
  type OverlayData,
} from "./layout.js"
import { withFileLock } from "./lock.js"
import { mergeSnapshots } from "./merge.js"
import {
  branchForDevice,
  DEFAULT_BRANCH,
  DEFAULT_REPO_NAME,
  deviceSlug,
  resolvePaths,
  SYNC_TOPIC,
  type EnginePaths,
} from "./paths.js"
import { extractSecretRefs, materializeSecrets, sanitizeConfig, scanSnapshotForSecrets, type DiscoveredSecret, type LeakFinding } from "./secrets.js"
import {
  assertSafeRelPath,
  cloneSnapshot,
  diffSnapshots,
  readDirectorySnapshot,
  snapshotFromMap,
  writeSnapshotToDirectory,
  type FileDiff,
  type Snapshot,
} from "./snapshot.js"
import {
  changeVaultPassphrase,
  createVault,
  decryptAllEntries,
  mergeVaults,
  parseVault,
  serializeVault,
  setVaultEntry,
  unlockVault,
  unlockVaultWithRecovery,
  type KdfParams,
  type VaultFile,
} from "./vault.js"

export interface DeviceState {
  version: 1
  deviceId: string
  deviceName: string
  branch: string
  repo: { owner: string; name: string; visibility: Visibility; defaultBranch: string; cloneUrl: string; htmlUrl: string }
  vault: { enabled: boolean } | null
  /** null = repo was attached but its main snapshot has not been applied yet. */
  baselineMainSha: string | null
  pr?: { number: number; url: string }
  author: { name: string; email: string; login?: string }
  createdAt: string
}

export interface SyncEngineOptions {
  paths?: Partial<EnginePaths>
  forge: Forge
  git?: Git
  now?: () => Date
  platform?: NodeJS.Platform
  hostname?: string
  vaultKdf?: KdfParams
  /**
   * Repo paths where token-pattern findings are allowed (e.g. documentation with
   * example keys). Known vault values and unsanitized config fields are never allowed.
   * Also read from OPENCODE_SYNC_SCAN_ALLOW (comma-separated paths, `*` suffix supported).
   */
  scanAllowlist?: string[]
}

export interface SetupResult {
  repo: RepoRef
  deviceName: string
  branch: string
  recoveryCode: string
  createdAt: string
}

export interface AttachResult {
  repo: RepoRef
  plan: ChangePlan
  vaultLocked: boolean
  unlockError?: string
}

export interface UnlockResult {
  unlocked: true
  entries: number
}

export interface ApplyResult {
  status: "attached" | "pulled" | "needs_confirmation"
  plan: ChangePlan
  pr?: { number: number; url: string }
  written?: string[]
  removed?: string[]
  needsAttention?: Record<string, string>
  filesChanged?: FileDiff[]
  vaultLocked?: boolean
}

export interface SyncResult {
  status: "up_to_date" | "needs_confirmation" | "attached" | "pulled" | "pr_created" | "pr_updated" | "merged" | "blocked" | "locked"
  plan?: ChangePlan
  pr?: { number: number; url: string }
  merged?: boolean
  message?: string
  findings?: LeakFinding[]
  filesChanged?: FileDiff[]
  written?: string[]
  removed?: string[]
  needsAttention?: Record<string, string>
  vaultLocked?: boolean
}

export interface MergeCurrentResult {
  merged: boolean
  pr?: { number: number; url: string }
  message?: string
  mainSha?: string
}

export interface StatusResult {
  configured: boolean
  repo?: DeviceState["repo"]
  deviceName?: string
  branch?: string
  vault?: { enabled: boolean; locked: boolean; entries: number }
  vaultLocked?: boolean
  attached?: boolean
  offline?: boolean
  error?: string
  mainSha?: string
  baselineSha?: string | null
  incoming?: ChangePlan | null
  local?: { files: FileDiff[] }
  pr?: { number: number; url: string; source: "state" | "github" } | null
  needsAttention?: Record<string, string>
  warnings?: string[]
  configDir: string
  dataDir: string
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function emptySnapshot(): Snapshot {
  return new Map()
}

function isGeneratedPath(p: string): boolean {
  return GENERATED_PATHS.has(p)
}

function parseVaultSafe(text: string | undefined): VaultFile | undefined {
  if (!text) return undefined
  try {
    return parseVault(text)
  } catch {
    return undefined
  }
}

function validateRepoName(name: string): string {
  const trimmed = name.trim()
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/.test(trimmed) || trimmed.endsWith(".git")) {
    throw new SyncError("BAD_INPUT", "Repository name may contain letters, digits, '.', '_' and '-' and must start with a letter or digit")
  }
  return trimmed
}

function repoRefFromState(state: DeviceState): RepoRef {
  return { ...state.repo }
}

export class SyncEngine {
  readonly paths: EnginePaths
  readonly forge: Forge
  readonly git: Git
  private readonly now: () => Date
  private readonly platform: NodeJS.Platform
  private readonly hostname: string
  private readonly vaultKdf?: KdfParams
  private readonly scanAllowlist: string[]

  constructor(options: SyncEngineOptions) {
    this.paths = resolvePaths(options.paths)
    this.forge = options.forge
    this.git = options.git ?? new Git({ auth: options.forge.gitAuth })
    this.now = options.now ?? (() => new Date())
    this.platform = options.platform ?? process.platform
    this.hostname = options.hostname ?? os.hostname()
    this.vaultKdf = options.vaultKdf
    this.scanAllowlist = (
      options.scanAllowlist ??
      (process.env.OPENCODE_SYNC_SCAN_ALLOW ? process.env.OPENCODE_SYNC_SCAN_ALLOW.split(",") : [])
    )
      .map((p) => p.trim().replace(/\\/g, "/"))
      .filter(Boolean)
  }

  /** Pattern findings can be allowlisted for docs; leaked vault values and inline config secrets never are. */
  private filterFindings(findings: LeakFinding[]): LeakFinding[] {
    if (this.scanAllowlist.length === 0) return findings
    return findings.filter((finding) => {
      if (finding.rule === "known-secret" || finding.rule === "sensitive-field") return true
      const allowed = this.scanAllowlist.some((pattern) =>
        pattern.endsWith("*") ? finding.path.startsWith(pattern.slice(0, -1)) : finding.path === pattern,
      )
      return !allowed
    })
  }

  // ---------------------------------------------------------------- paths/state

  private get lockPath(): string {
    return path.join(this.paths.dataDir, "sync.lock")
  }
  private get statePath(): string {
    return path.join(this.paths.dataDir, "state.json")
  }
  private get overlayPath(): string {
    return path.join(this.paths.dataDir, "overlay.json")
  }
  private get vaultLocalPath(): string {
    return path.join(this.paths.dataDir, "vault.json")
  }
  private get vaultKeyPath(): string {
    return path.join(this.paths.dataDir, "vault.key")
  }
  private get baselineDir(): string {
    return path.join(this.paths.dataDir, "baseline")
  }
  private repoDir(state: DeviceState): string {
    return path.join(this.paths.dataDir, "repos", `${state.repo.owner}__${state.repo.name}`)
  }

  isConfigured(): boolean {
    return fs.existsSync(this.statePath)
  }

  loadState(): DeviceState | undefined {
    if (!fs.existsSync(this.statePath)) return undefined
    try {
      return JSON.parse(fs.readFileSync(this.statePath, "utf8")) as DeviceState
    } catch {
      throw new SyncError("CONFIG_PARSE_ERROR", `Local opencode-sync state is corrupted: ${this.statePath}`)
    }
  }

  private saveState(state: DeviceState): void {
    fs.mkdirSync(this.paths.dataDir, { recursive: true })
    const tmp = `${this.statePath}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2) + "\n")
    fs.renameSync(tmp, this.statePath)
  }

  private requireState(): DeviceState {
    const state = this.loadState()
    if (!state) {
      throw new SyncError("NOT_CONFIGURED", "opencode-sync is not set up on this device yet. Run /sync setup (or `opencode-sync setup`).")
    }
    return state
  }

  loadOverlay(): OverlayData {
    if (!fs.existsSync(this.overlayPath)) return emptyOverlay()
    try {
      const parsed = JSON.parse(fs.readFileSync(this.overlayPath, "utf8")) as Partial<OverlayData>
      return {
        mcpDisabled: parsed.mcpDisabled && typeof parsed.mcpDisabled === "object" ? parsed.mcpDisabled : {},
        needsAttention: parsed.needsAttention && typeof parsed.needsAttention === "object" ? parsed.needsAttention : {},
      }
    } catch {
      return emptyOverlay()
    }
  }

  private saveOverlay(overlay: OverlayData): void {
    fs.mkdirSync(this.paths.dataDir, { recursive: true })
    fs.writeFileSync(this.overlayPath, JSON.stringify(overlay, null, 2) + "\n")
  }

  private loadLocalVault(): VaultFile | undefined {
    if (!fs.existsSync(this.vaultLocalPath)) return undefined
    return parseVault(fs.readFileSync(this.vaultLocalPath, "utf8"))
  }

  private saveLocalVault(vault: VaultFile): void {
    fs.mkdirSync(this.paths.dataDir, { recursive: true })
    fs.writeFileSync(this.vaultLocalPath, serializeVault(vault))
  }

  private loadVaultKey(): Uint8Array | undefined {
    if (!fs.existsSync(this.vaultKeyPath)) return undefined
    try {
      const raw = Buffer.from(fs.readFileSync(this.vaultKeyPath, "utf8").trim(), "base64")
      return raw.length === 32 ? new Uint8Array(raw) : undefined
    } catch {
      return undefined
    }
  }

  private saveVaultKey(key: Uint8Array): void {
    fs.mkdirSync(this.paths.dataDir, { recursive: true })
    fs.writeFileSync(this.vaultKeyPath, Buffer.from(key).toString("base64"), { mode: 0o600 })
    try {
      fs.chmodSync(this.vaultKeyPath, 0o600)
    } catch {
      // Windows: best effort
    }
  }

  private loadBaseline(): Snapshot {
    return readDirectorySnapshot(this.baselineDir)
  }

  private saveBaseline(snapshot: Snapshot): void {
    writeSnapshotToDirectory(snapshot, this.baselineDir)
  }

  private manifestFor(state: DeviceState, ...snapshots: Array<Snapshot | undefined>): Manifest {
    for (const snap of snapshots) {
      if (!snap) continue
      const manifest = readManifestFromSnapshot(snap)
      if (manifest) return manifest
    }
    return defaultManifest(new Date(state.createdAt))
  }

  // ---------------------------------------------------------------- public: discovery

  async findSyncRepos(): Promise<RepoRef[]> {
    const repos = await this.forge.listRepos()
    return repos.filter((repo) => repo.name === DEFAULT_REPO_NAME || (repo.topics ?? []).includes(SYNC_TOPIC))
  }

  // ---------------------------------------------------------------- public: onboarding

  async setupRepo(input: { name?: string; visibility?: Visibility; owner?: string; passphrase: string; description?: string }): Promise<SetupResult> {
    return withFileLock(this.lockPath, async () => {
      if (this.isConfigured()) {
        throw new SyncError("ALREADY_CONFIGURED", "opencode-sync is already configured on this device. Use `sync` to push changes.")
      }
      const name = validateRepoName(input.name ?? DEFAULT_REPO_NAME)
      const visibility: Visibility = input.visibility ?? "private"
      if (visibility !== "private" && visibility !== "public") throw new SyncError("BAD_INPUT", "Visibility must be private or public")
      if (!input.passphrase || input.passphrase.length < 8) {
        throw new SyncError("BAD_INPUT", "Vault passphrase must be at least 8 characters")
      }

      const viewer = await this.forge.getViewer()
      const owner = input.owner || viewer.login
      const existing = await this.forge.findRepo(owner, name)
      if (existing) {
        throw new SyncError(
          "REPO_EXISTS",
          `Repository ${owner}/${name} already exists. Use "attach" to connect to it instead of creating a new one.`,
          { repo: existing },
        )
      }
      const repo = await this.forge.createRepo({ owner, name, visibility, description: input.description })
      await this.forge.addTopic(repo, SYNC_TOPIC)

      const repoDir = path.join(this.paths.dataDir, "repos", `${repo.owner}__${repo.name}`)
      await this.git.cloneIfMissing(repoDir, repo.cloneUrl)
      const mainRef = `refs/remotes/origin/${repo.defaultBranch}`
      let mainSha: string | undefined
      let lastError: unknown
      for (let attempt = 0; attempt < 6; attempt++) {
        try {
          mainSha = await this.git.fetchBranch(repoDir, repo.defaultBranch)
          break
        } catch (error) {
          lastError = error
          await sleep(600)
        }
      }
      if (!mainSha) {
        throw isSyncError(lastError)
          ? lastError
          : new SyncError("GIT_ERROR", `Repository ${owner}/${name} was created but its ${repo.defaultBranch} branch is not readable yet. Run sync again in a moment.`)
      }
      const baseline = await this.git.readSnapshotAt(repoDir, mainRef)

      const deviceId = randomBytes(4).toString("hex")
      const deviceName = this.hostname
      const createdAt = this.now().toISOString()
      const state: DeviceState = {
        version: 1,
        deviceId,
        deviceName,
        branch: branchForDevice(deviceName, deviceId),
        repo: {
          owner: repo.owner,
          name: repo.name,
          visibility: repo.visibility,
          defaultBranch: repo.defaultBranch,
          cloneUrl: repo.cloneUrl,
          htmlUrl: repo.htmlUrl,
        },
        vault: { enabled: true },
        baselineMainSha: mainSha,
        author: { name: viewer.name || viewer.login, email: viewer.email, login: viewer.login },
        createdAt,
      }

      const created = createVault(input.passphrase, this.vaultKdf)
      this.saveLocalVault(created.vault)
      this.saveVaultKey(created.vaultKey)
      this.saveBaseline(baseline)
      this.saveOverlay(seedOverlayFromLocalConfig(this.paths.configDir, emptyOverlay()))
      this.saveState(state)

      return {
        repo: { ...repo, topics: [...new Set([...(repo.topics ?? []), SYNC_TOPIC])] },
        deviceName,
        branch: state.branch,
        recoveryCode: created.recoveryCode,
        createdAt,
      }
    })
  }

  async attachRepo(input: { owner: string; name: string; passphrase?: string }): Promise<AttachResult> {
    return withFileLock(this.lockPath, async () => {
      if (this.isConfigured()) {
        throw new SyncError("ALREADY_CONFIGURED", "opencode-sync is already configured on this device.")
      }
      const name = validateRepoName(input.name)
      const repo = await this.forge.findRepo(input.owner, name)
      if (!repo) throw new SyncError("REPO_NOT_FOUND", `Repository ${input.owner}/${name} was not found or is not accessible with the current GitHub account.`)

      const repoDir = path.join(this.paths.dataDir, "repos", `${repo.owner}__${repo.name}`)
      await this.git.cloneIfMissing(repoDir, repo.cloneUrl)
      const mainRef = `refs/remotes/origin/${repo.defaultBranch}`
      const mainSha = await this.git.fetchBranch(repoDir, repo.defaultBranch)
      const remoteSnap = await this.git.readSnapshotAt(repoDir, mainRef)
      if (!readManifestFromSnapshot(remoteSnap)) {
        throw new SyncError("REPO_MISMATCH", `${repo.owner}/${repo.name} does not look like an opencode-sync repository (sync.json marker is missing).`)
      }

      const viewer = await this.forge.getViewer()
      const deviceId = randomBytes(4).toString("hex")
      const deviceName = this.hostname
      const vaultText = remoteSnap.get("secrets.enc")?.toString("utf8")
      let vaultLocked = false
      let unlockError: string | undefined

      const state: DeviceState = {
        version: 1,
        deviceId,
        deviceName,
        branch: branchForDevice(deviceName, deviceId),
        repo: {
          owner: repo.owner,
          name: repo.name,
          visibility: repo.visibility,
          defaultBranch: repo.defaultBranch,
          cloneUrl: repo.cloneUrl,
          htmlUrl: repo.htmlUrl,
        },
        vault: vaultText ? { enabled: true } : null,
        baselineMainSha: null,
        author: { name: viewer.name || viewer.login, email: viewer.email, login: viewer.login },
        createdAt: this.now().toISOString(),
      }

      // Store the remote vault locally; without a key it stays encrypted and locked.
      if (vaultText) {
        const parsed = parseVaultSafe(vaultText)
        if (!parsed) throw new SyncError("REPO_MISMATCH", "secrets.enc in the repository is malformed.")
        this.saveLocalVault(parsed)
        fs.mkdirSync(this.paths.dataDir, { recursive: true })
        fs.rmSync(this.vaultKeyPath, { force: true })
        vaultLocked = true
        if (input.passphrase) {
          try {
            const key = unlockVault(parsed, input.passphrase)
            this.saveVaultKey(key)
            vaultLocked = false
          } catch (error) {
            unlockError = error instanceof Error ? error.message : String(error)
          }
        }
      }

      this.saveBaseline(emptySnapshot())
      this.saveOverlay(seedOverlayFromLocalConfig(this.paths.configDir, emptyOverlay()))
      this.saveState(state)

      return {
        repo,
        plan: this.planChanges(emptySnapshot(), remoteSnap),
        vaultLocked,
        unlockError,
      }
    })
  }

  async unlockVault(passphrase: string): Promise<UnlockResult> {
    return withFileLock(this.lockPath, async () => {
      this.requireState()
      const vault = this.loadLocalVault()
      if (!vault) throw new SyncError("VAULT_NOT_FOUND", "This sync repository has no encrypted vault.")
      const key = unlockVault(vault, passphrase)
      this.saveVaultKey(key)
      const entries = decryptAllEntries(vault, key)
      materializeSecrets(entries, this.paths.secretsDir)
      return { unlocked: true, entries: Object.keys(entries).length }
    })
  }

  async unlockVaultWithRecovery(code: string): Promise<UnlockResult> {
    return withFileLock(this.lockPath, async () => {
      this.requireState()
      const vault = this.loadLocalVault()
      if (!vault) throw new SyncError("VAULT_NOT_FOUND", "This sync repository has no encrypted vault.")
      const key = unlockVaultWithRecovery(vault, code)
      this.saveVaultKey(key)
      const entries = decryptAllEntries(vault, key)
      materializeSecrets(entries, this.paths.secretsDir)
      return { unlocked: true, entries: Object.keys(entries).length }
    })
  }

  async changePassphrase(currentPassphrase: string, newPassphrase: string): Promise<{ changed: true }> {
    return withFileLock(this.lockPath, async () => {
      this.requireState()
      const vault = this.loadLocalVault()
      if (!vault) throw new SyncError("VAULT_NOT_FOUND", "This sync repository has no encrypted vault.")
      const key = unlockVault(vault, currentPassphrase)
      const updated = changeVaultPassphrase(vault, key, newPassphrase, this.vaultKdf)
      this.saveLocalVault(updated)
      return { changed: true }
    })
  }

  async setMcpDisabled(name: string, disabled: boolean): Promise<OverlayData> {
    return withFileLock(this.lockPath, async () => {
      this.requireState()
      const overlay = setLocalMcpDisabled(this.paths.configDir, this.loadOverlay(), name, disabled)
      this.saveOverlay(overlay)
      return overlay
    })
  }

  // ---------------------------------------------------------------- local collection

  private async ensureRepoClone(state: DeviceState): Promise<{ repoDir: string; mainRef: string; mainSha: string; remoteSnap: Snapshot }> {
    const repoDir = this.repoDir(state)
    await this.git.cloneIfMissing(repoDir, state.repo.cloneUrl)
    const mainSha = await this.git.fetchBranch(repoDir, state.repo.defaultBranch)
    const mainRef = `refs/remotes/origin/${state.repo.defaultBranch}`
    const remoteSnap = await this.git.readSnapshotAt(repoDir, mainRef)
    return { repoDir, mainRef, mainSha, remoteSnap }
  }

  private collectLocal(state: DeviceState, manifest: Manifest, options: { persistVault: boolean; requireUnlocked: boolean }): {
    snapshot: Snapshot
    vault?: VaultFile
    vaultKey?: Uint8Array
    vaultDirty: boolean
    discovered: DiscoveredSecret[]
    warnings: string[]
  } {
    const raw = collectRawLocalFiles(this.paths.configDir)
    const snapshot = new Map<string, Buffer>(raw.snapshot)
    const warnings = [...raw.warnings]
    const discovered: DiscoveredSecret[] = []
    let refs: string[] = []
    const vaultEnabled = !!state.vault?.enabled

    if (raw.mainConfig) {
      const stripped = stripLocalConfigFields(raw.mainConfig.config)
      const sanitized = sanitizeConfig(stripped)
      discovered.push(...sanitized.secrets)
      warnings.push(...sanitized.warnings)
      snapshot.set(raw.mainConfig.repoPath, Buffer.from(stringifyCanonical(sanitized.config), "utf8"))
      refs = extractSecretRefs(sanitized.config)
    }

    let vault: VaultFile | undefined
    let vaultKey: Uint8Array | undefined
    let vaultDirty = false
    if (vaultEnabled) {
      let currentVault = this.loadLocalVault()
      if (!currentVault) throw new SyncError("VAULT_NOT_FOUND", "Vault metadata is missing locally. Re-run setup or restore vault.json.")
      vaultKey = this.loadVaultKey()
      if (options.requireUnlocked && !vaultKey) {
        throw new SyncError("VAULT_LOCKED", "The secret vault is locked on this device. Unlock it with your passphrase to continue.")
      }
      if (vaultKey) {
        for (const secret of discovered) {
          const res: { vault: VaultFile; changed: boolean } = setVaultEntry(currentVault, vaultKey, secret.name, secret.value)
          if (res.changed) {
            currentVault = res.vault
            vaultDirty = true
          }
        }
        // Capture referenced secret files: both new files and rotations edited on disk.
        // If a referenced file is missing locally (fresh install before materialization), keep the vault entry.
        // Inline values discovered in this pass always win over the stale materialized file.
        const discoveredNames = new Set(discovered.map((s) => s.name))
        for (const ref of refs) {
          if (discoveredNames.has(ref)) continue
          const file = path.join(this.paths.secretsDir, ref)
          if (!fs.existsSync(file)) continue
          const value = fs.readFileSync(file, "utf8")
          const res: { vault: VaultFile; changed: boolean } = setVaultEntry(currentVault, vaultKey, ref, value)
          if (res.changed) {
            currentVault = res.vault
            vaultDirty = true
          }
        }
      }
      vault = currentVault
      if (options.persistVault && vaultDirty) this.saveLocalVault(currentVault)
      snapshot.set("secrets.enc", Buffer.from(serializeVault(currentVault), "utf8"))
    }

    applyGeneratedFiles(snapshot, manifest, state.repo.name)
    return { snapshot, vault, vaultKey, vaultDirty, discovered, warnings }
  }

  // ---------------------------------------------------------------- plans

  private planChanges(base: Snapshot, next: Snapshot): ChangePlan {
    const files = diffSnapshots(base, next).filter((f) => isDisplayPath(f.path))
    const baseCfg = parseConfigFromSnapshot(base)
    const nextCfg = parseConfigFromSnapshot(next)
    const mcp = mcpDelta(baseCfg, nextCfg)
    const baseServers = getMcpServers(baseCfg)
    const nextServers = getMcpServers(nextCfg)
    const mcpServers: ChangePlan["mcpServers"] = []
    for (const name of mcp.added) mcpServers.push({ name, status: "added", description: describeMcpServer(nextServers[name] ?? {}) })
    for (const name of mcp.changed) mcpServers.push({ name, status: "changed", description: describeMcpServer(nextServers[name] ?? {}) })
    for (const name of mcp.removed) mcpServers.push({ name, status: "removed", description: describeMcpServer(baseServers[name] ?? {}) })

    const plugins = pluginDelta(baseCfg, nextCfg)
    const baseVault = parseVaultSafe(base.get("secrets.enc")?.toString("utf8"))
    const nextVault = parseVaultSafe(next.get("secrets.enc")?.toString("utf8"))
    const secrets = { added: [] as string[], changed: [] as string[], removed: [] as string[] }
    if (nextVault) {
      for (const [name, entry] of Object.entries(nextVault.entries)) {
        const prev = baseVault?.entries[name]
        if (!prev) secrets.added.push(name)
        else if (prev.ct !== entry.ct || prev.nonce !== entry.nonce) secrets.changed.push(name)
      }
    }
    if (baseVault) {
      for (const name of Object.keys(baseVault.entries)) {
        if (!nextVault?.entries[name]) secrets.removed.push(name)
      }
    }
    secrets.added.sort()
    secrets.changed.sort()
    secrets.removed.sort()

    const needsMcpConfirmation = !isEmptyMcpDelta(mcp)
    const needsPluginsConfirmation = plugins.added.length > 0
    return {
      files,
      mcp,
      mcpServers,
      plugins,
      secrets,
      needsMcpConfirmation,
      needsPluginsConfirmation,
      requiresConfirmation: needsMcpConfirmation || needsPluginsConfirmation,
    }
  }

  // ---------------------------------------------------------------- apply incoming (pull / attach)

  private async doApplyIncoming(
    state: DeviceState,
    options: { acceptMcp?: boolean; acceptPlugins?: boolean },
    mode: "auto" | "attach" | "update",
  ): Promise<ApplyResult> {
    const { repoDir, mainRef, mainSha, remoteSnap } = await this.ensureRepoClone(state)
    const attachPending = state.baselineMainSha === null
    const baseline = attachPending ? emptySnapshot() : this.loadBaseline()
    const plan = this.planChanges(baseline, remoteSnap)

    if (plan.needsMcpConfirmation && options.acceptMcp !== true) return { status: "needs_confirmation", plan }
    if (plan.needsPluginsConfirmation && options.acceptPlugins !== true) return { status: "needs_confirmation", plan }

    const vaultEnabled = !!state.vault?.enabled
    if (vaultEnabled && !this.loadVaultKey()) {
      return { status: "needs_confirmation", plan, vaultLocked: true }
    }

    if (attachPending) {
      const overlay = this.loadOverlay()
      const applied = applyLocalSnapshot(remoteSnap, {
        configDir: this.paths.configDir,
        previous: baseline,
        overlay,
        platform: this.platform,
      })
      this.saveOverlay(applied.overlay)
      const vault = this.loadLocalVault()
      const key = this.loadVaultKey()
      if (vault && key) materializeSecrets(decryptAllEntries(vault, key), this.paths.secretsDir)
      this.saveBaseline(remoteSnap)
      state.baselineMainSha = mainSha
      this.saveState(state)
      return {
        status: "attached",
        plan,
        written: applied.written,
        removed: applied.removed,
        needsAttention: applied.needsAttention,
        filesChanged: plan.files,
      }
    }

    const manifest = this.manifestFor(state, remoteSnap, baseline)
    const local = this.collectLocal(state, manifest, { persistVault: true, requireUnlocked: vaultEnabled })
    let mergedVault: VaultFile | undefined
    let vaultMergeErrors: string[] = []

    const mergeResult = mergeSnapshots(baseline, local.snapshot, remoteSnap, {
      ignorePaths: GENERATED_PATHS,
      mergeSecretsFile: (bText, lText, rText) => {
        const bVault = parseVaultSafe(bText)
        const lVault = parseVaultSafe(lText) ?? local.vault
        const rVault = parseVaultSafe(rText)
        if (rText && !rVault) return { text: lText, conflicts: ["remote vault is malformed"] }
        if (lText && !lVault) return { text: lText, conflicts: ["local vault is malformed"] }
        if (!lVault && !rVault) return { text: undefined, conflicts: [] }
        if (!lVault && rVault) {
          mergedVault = rVault
          return { text: serializeVault(rVault), conflicts: [] }
        }
        if (!rVault) return { text: lText, conflicts: [] }
        if (!lVault) return { text: lText, conflicts: [] }
        if (!local.vaultKey) {
          vaultMergeErrors.push("vault is locked")
          return { text: lText, conflicts: ["vault is locked"] }
        }
        const merged = mergeVaults(bVault, lVault, rVault, local.vaultKey)
        mergedVault = merged.vault
        vaultMergeErrors = merged.conflicts
        return { text: serializeVault(merged.vault), conflicts: merged.conflicts }
      },
    })

    if (mergeResult.conflicts.length > 0) {
      throw new SyncError(
        "CONFLICT",
        `Conflicting changes between this device and ${state.repo.owner}/${state.repo.name}:${state.repo.defaultBranch}. Resolve them manually before syncing.`,
        { conflicts: mergeResult.conflicts, vaultConflicts: vaultMergeErrors },
      )
    }

    const target = cloneSnapshot(mergeResult.snapshot)
    applyGeneratedFiles(target, manifest, state.repo.name)

    if (mergedVault) this.saveLocalVault(mergedVault)
    const applied = applyLocalSnapshot(target, {
      configDir: this.paths.configDir,
      previous: baseline,
      overlay: this.loadOverlay(),
      platform: this.platform,
    })
    this.saveOverlay(applied.overlay)

    const vault = mergedVault ?? this.loadLocalVault()
    const key = this.loadVaultKey()
    if (vault && key) materializeSecrets(decryptAllEntries(vault, key), this.paths.secretsDir)

    this.saveBaseline(remoteSnap)
    state.baselineMainSha = mainSha
    this.saveState(state)

    return {
      status: "pulled",
      plan,
      written: applied.written,
      removed: applied.removed,
      needsAttention: applied.needsAttention,
      filesChanged: plan.files,
    }
  }

  async applyIncoming(options: { acceptMcp?: boolean; acceptPlugins?: boolean } = {}): Promise<ApplyResult> {
    return withFileLock(this.lockPath, async () => {
      const state = this.requireState()
      const result = await this.doApplyIncoming(state, options, state.baselineMainSha === null ? "attach" : "update")
      if (result.status === "needs_confirmation" && result.vaultLocked) {
        throw new SyncError("VAULT_LOCKED", "The secret vault is locked on this device. Unlock it with your passphrase first.")
      }
      return result
    })
  }

  // ---------------------------------------------------------------- sync

  private async mergeCurrentPrInternal(state: DeviceState): Promise<MergeCurrentResult> {
    const repoRef = repoRefFromState(state)
    let pr = state.pr
    if (!pr) {
      const open = await this.forge.getOpenPullRequest(repoRef, state.branch)
      if (open) pr = { number: open.number, url: open.url }
    }
    if (!pr) return { merged: false, message: "There is no open sync pull request for this device." }

    const beforeSha = state.baselineMainSha
    const result = await this.forge.mergePullRequest(repoRef, pr.number, "squash")
    if (!result.merged) return { merged: false, pr, message: result.message }

    const repoDir = this.repoDir(state)
    let newSha: string | undefined
    let newSnap: Snapshot | undefined
    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        const sha = await this.git.fetchBranch(repoDir, state.repo.defaultBranch)
        if (sha !== beforeSha) {
          newSha = sha
          newSnap = await this.git.readSnapshotAt(repoDir, `refs/remotes/origin/${state.repo.defaultBranch}`)
          break
        }
      } catch {
        // transient fetch error while GitHub finalizes the merge
      }
      await sleep(500)
    }

    delete state.pr
    if (newSha && newSnap) {
      this.saveBaseline(newSnap)
      state.baselineMainSha = newSha
      this.saveState(state)
      return { merged: true, pr, mainSha: newSha }
    }
    // Main did not update in time; force a pull check on the next sync.
    state.baselineMainSha = beforeSha ?? ""
    this.saveState(state)
    return { merged: true, pr }
  }

  async mergeCurrentPr(): Promise<MergeCurrentResult> {
    return withFileLock(this.lockPath, async () => {
      const state = this.requireState()
      return this.mergeCurrentPrInternal(state)
    })
  }

  private async doSync(state: DeviceState, options: { acceptMcp?: boolean; acceptPlugins?: boolean; merge?: boolean }): Promise<SyncResult> {
    const vaultEnabledAtStart = !!state.vault?.enabled
    if (vaultEnabledAtStart && !this.loadVaultKey()) {
      return { status: "locked", vaultLocked: true }
    }
    const { repoDir, mainRef, mainSha, remoteSnap } = await this.ensureRepoClone(state)

    // Attach pending: first apply the repo's main snapshot (with confirmations), do not push.
    if (state.baselineMainSha === null) {
      const applied = await this.doApplyIncoming(state, options, "attach")
      if (applied.status === "needs_confirmation") return applied
      return {
        status: "attached",
        plan: applied.plan,
        filesChanged: applied.filesChanged,
        written: applied.written,
        removed: applied.removed,
        needsAttention: applied.needsAttention,
      }
    }

    const vaultEnabled = !!state.vault?.enabled
    if (vaultEnabled && !this.loadVaultKey()) {
      return { status: "locked", vaultLocked: true }
    }

    let incomingApplied: ApplyResult | undefined
    if (mainSha !== state.baselineMainSha) {
      const applied = await this.doApplyIncoming(state, options, "update")
      if (applied.status === "needs_confirmation") return applied
      incomingApplied = applied
    }

    const manifest = this.manifestFor(state, remoteSnap, this.loadBaseline())
    const local = this.collectLocal(state, manifest, { persistVault: true, requireUnlocked: vaultEnabled })
    if (local.vault && local.vaultKey) {
      materializeSecrets(decryptAllEntries(local.vault, local.vaultKey), this.paths.secretsDir)
    }

    // Normalize the local config (sanitized placeholders, overlay flags) and collect portability hints.
    const applied = applyLocalSnapshot(local.snapshot, {
      configDir: this.paths.configDir,
      previous: this.loadBaseline(),
      overlay: this.loadOverlay(),
      platform: this.platform,
    })
    this.saveOverlay(applied.overlay)

    // Fail-closed secret scan before anything is staged or pushed.
    const knownValues = local.vault && local.vaultKey ? Object.values(decryptAllEntries(local.vault, local.vaultKey)) : []
    const findings = this.filterFindings(scanSnapshotForSecrets(local.snapshot, knownValues))
    if (findings.length > 0) {
      return { status: "blocked", findings, plan: this.planChanges(remoteSnap, local.snapshot) }
    }

    const pending = diffSnapshots(remoteSnap, local.snapshot)
    if (pending.length === 0) {
      if (state.pr) {
        const open = await this.forge.getOpenPullRequest(repoRefFromState(state), state.branch)
        if (!open) {
          delete state.pr
          this.saveState(state)
        }
      }
      if (incomingApplied) {
        return {
          status: "pulled",
          plan: incomingApplied.plan,
          filesChanged: [],
          written: applied.written,
          removed: applied.removed,
          needsAttention: applied.needsAttention,
          pr: state.pr,
        }
      }
      return { status: "up_to_date", pr: state.pr }
    }

    const prPlan = this.planChanges(remoteSnap, local.snapshot)
    const title = buildPrTitle(state.deviceName, pending)
    const body = buildPrBody(state.deviceName, state.branch, prPlan, pending)
    const visibleCount = pending.filter((f) => isDisplayPath(f.path)).length
    const message = `sync(${state.deviceName}): ${visibleCount} changed file${visibleCount === 1 ? "" : "s"}`

    await this.git.pushSnapshot(repoDir, {
      branch: state.branch,
      baseRef: mainRef,
      snapshot: local.snapshot,
      message,
      author: { name: state.author.name, email: state.author.email },
    })

    let status: "pr_created" | "pr_updated"
    let pr: PullRequestRef
    const existing = await this.forge.getOpenPullRequest(repoRefFromState(state), state.branch)
    if (existing) {
      pr = await this.forge.updatePullRequest(repoRefFromState(state), existing.number, { title, body })
      status = "pr_updated"
    } else {
      pr = await this.forge.createPullRequest(repoRefFromState(state), {
        branch: state.branch,
        base: state.repo.defaultBranch,
        title,
        body,
      })
      status = "pr_created"
    }
    state.pr = { number: pr.number, url: pr.url }
    this.saveState(state)

    if (options.merge) {
      const merged = await this.mergeCurrentPrInternal(state)
      return {
        status: merged.merged ? "merged" : status,
        merged: merged.merged,
        pr: merged.pr ?? state.pr,
        message: merged.message,
        plan: prPlan,
        filesChanged: prPlan.files,
        written: applied.written,
        removed: applied.removed,
        needsAttention: applied.needsAttention,
      }
    }

    return {
      status,
      pr: { number: pr.number, url: pr.url },
      plan: prPlan,
      filesChanged: prPlan.files,
      written: applied.written,
      removed: applied.removed,
      needsAttention: applied.needsAttention,
    }
  }

  async syncNow(options: { acceptMcp?: boolean; acceptPlugins?: boolean; merge?: boolean } = {}): Promise<SyncResult> {
    return withFileLock(this.lockPath, async () => {
      const state = this.requireState()
      return this.doSync(state, options)
    })
  }

  // ---------------------------------------------------------------- status

  async status(): Promise<StatusResult> {
    const state = this.loadState()
    const base = { configDir: this.paths.configDir, dataDir: this.paths.dataDir }
    if (!state) return { configured: false, vaultLocked: false, ...base }

    const vault = state.vault?.enabled ? this.loadLocalVault() : undefined
    const vaultKey = state.vault?.enabled ? this.loadVaultKey() : undefined
    const vaultLocked = !!state.vault?.enabled && (!vault || !vaultKey)
    const overlay = this.loadOverlay()
    const result: StatusResult = {
      configured: true,
      repo: state.repo,
      deviceName: state.deviceName,
      branch: state.branch,
      vault: state.vault?.enabled ? { enabled: true, locked: vaultLocked, entries: vault ? Object.keys(vault.entries).length : 0 } : undefined,
      vaultLocked,
      attached: state.baselineMainSha !== null,
      pr: state.pr ? { ...state.pr, source: "state" } : null,
      needsAttention: overlay.needsAttention,
      warnings: [],
      ...base,
    }

    const baseline = this.loadBaseline()
    const manifest = this.manifestFor(state, baseline)

    try {
      const local = this.collectLocal(state, manifest, { persistVault: false, requireUnlocked: false })
      result.warnings = local.warnings
      if (state.baselineMainSha !== null) {
        result.local = { files: diffSnapshots(baseline, local.snapshot).filter((f) => isDisplayPath(f.path)) }
      }
    } catch (error) {
      result.warnings = [...(result.warnings ?? []), error instanceof Error ? error.message : String(error)]
    }

    try {
      const { mainSha, remoteSnap } = await this.ensureRepoClone(state)
      result.mainSha = mainSha
      result.baselineSha = state.baselineMainSha
      if (state.baselineMainSha === null) {
        result.incoming = this.planChanges(emptySnapshot(), remoteSnap)
      } else if (mainSha !== state.baselineMainSha) {
        result.incoming = this.planChanges(baseline, remoteSnap)
      } else {
        result.incoming = null
      }
      // An open PR is more authoritative than cached state.
      try {
        const open = await this.forge.getOpenPullRequest(repoRefFromState(state), state.branch)
        if (open) result.pr = { number: open.number, url: open.url, source: "github" }
      } catch {
        // PR lookup is best-effort
      }
    } catch (error) {
      result.offline = true
      result.error = error instanceof Error ? error.message : String(error)
    }

    return result
  }
}
