import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { SyncEngine } from "../src/core/engine.js"
import { LocalForge, makeTempDir } from "./helpers.js"

const FAST_KDF = { t: 1, m: 1024, p: 1 }
const PASS = "correct horse battery staple"
const FAKE_SK = ["sk", "ocr", "TESTONLY", "0".repeat(32)].join("-")
const FAKE_GH = ["ghp", "abcdefghijklmnopqrstuvwxyz0123456789"].join("_")
const RAW_SECRET = FAKE_SK
const ROTATED_SECRET = ["sk", "ocr", "RotatedSecretValue1234567890abcdef"].join("-")
const REF = "{file:~/.config/opencode/secrets/opencr-api-key}"

interface Device {
  root: string
  configDir: string
  dataDir: string
  engine: SyncEngine
}

function makeDevice(forge: LocalForge, root: string, hostname: string, extra: { scanAllowlist?: string[] } = {}): Device {
  const configDir = path.join(root, "config")
  const dataDir = path.join(root, "data")
  fs.mkdirSync(configDir, { recursive: true })
  const engine = new SyncEngine({
    paths: { configDir, dataDir },
    forge,
    hostname,
    vaultKdf: FAST_KDF,
    scanAllowlist: extra.scanAllowlist,
  })
  return { root, configDir, dataDir, engine }
}

function writeJson(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(value, null, 2) + "\n")
}

function readJson(file: string): any {
  return JSON.parse(fs.readFileSync(file, "utf8"))
}

function seedDeviceA(device: Device): void {
  writeJson(path.join(device.configDir, "opencode.json"), {
    $schema: "https://opencode.ai/config.json",
    model: "opencr/deepseek-v4.1-flash",
    providers: {
      opencr: {
        name: "OpenCR",
        settings: { baseURL: "https://opencr.addies.ai/v1", apiKey: RAW_SECRET },
        models: { "deepseek-v4.1-flash": { name: "DeepSeek" } },
      },
    },
    mcp: {
      servers: {
        atlassian: { type: "remote", url: "https://mcp.atlassian.com/v2/mcp", disabled: true },
        "windows-mcp": { type: "local", command: ["C:\\Users\\test\\.local\\bin\\windows-mcp.exe", "serve"] },
      },
    },
    plugins: ["opencode-go-usage-meter"],
  })
  writeJson(path.join(device.configDir, "cli.json"), { $schema: "https://opencode.ai/v2/cli.json", plugins: ["opencode-tui-usage"] })
  fs.writeFileSync(path.join(device.configDir, "AGENTS.md"), "# Global preferences\n\n- Be concise.\n")
  fs.mkdirSync(path.join(device.configDir, "skills", "demo"), { recursive: true })
  fs.writeFileSync(path.join(device.configDir, "skills", "demo", "SKILL.md"), "---\nname: Demo\ndescription: Demo skill\n---\n\nDo the demo.\n")
}

async function setupFirstDevice(forge: LocalForge) {
  const a = makeDevice(forge, makeTempDir("opencode-sync-a-"), "desktop-a")
  seedDeviceA(a)
  const setup = await a.engine.setupRepo({ name: "opencode-config", visibility: "private", passphrase: PASS })
  const first = await a.engine.syncNow()
  expect(first.status).toBe("pr_created")
  const merged = await a.engine.mergeCurrentPr()
  expect(merged.merged).toBe(true)
  return { a, setup }
}

describe("opencode-sync engine (end-to-end with a local forge)", () => {
  it("first device: creates repo, sanitizes secrets, opens a PR and merges it", async () => {
    const forge = new LocalForge(makeTempDir("opencode-sync-forge-"))
    const a = makeDevice(forge, makeTempDir("opencode-sync-a-"), "desktop-a")
    seedDeviceA(a)

    const setup = await a.engine.setupRepo({ name: "opencode-config", visibility: "private", passphrase: PASS })
    expect(setup.recoveryCode).toMatch(/^[A-Z2-7]{4}(-[A-Z2-7]{4}){5}$/)
    expect(setup.branch).toMatch(/^sync\/desktop-a-[0-9a-f]{4}$/)
    expect((await forge.findRepo("tester", "opencode-config"))?.topics).toContain("opencode-sync")
    expect(a.engine.isConfigured()).toBe(true)

    const first = await a.engine.syncNow()
    expect(first.status).toBe("pr_created")
    expect(first.pr?.number).toBe(1)
    expect(first.needsAttention?.["windows-mcp"]).toMatch(/not found/i)

    const branch = `refs/heads/${setup.branch}`
    const tree = forge.branchTree("tester", "opencode-config", branch)
    expect(tree).toEqual(
      expect.arrayContaining([
        "README.md",
        "sync.json",
        "secrets.enc",
        "global/opencode.json",
        "global/cli.json",
        "global/AGENTS.md",
        "global/skills/demo/SKILL.md",
      ]),
    )
    expect(tree.some((p) => p.includes("opencr-api-key"))).toBe(false)

    // Shared config has references and no device-local disabled flags.
    const sharedConfig = JSON.parse(forge.readFile("tester", "opencode-config", branch, "global/opencode.json").toString())
    expect(sharedConfig.providers.opencr.settings.apiKey).toBe(REF)
    expect(sharedConfig.mcp.servers.atlassian.disabled).toBeUndefined()
    expect(sharedConfig.mcp.servers["windows-mcp"].disabled).toBeUndefined()
    expect(sharedConfig.mcp.servers["windows-mcp"].command[0]).toContain("windows-mcp.exe")

    // No plaintext secret in any readable file of the branch or in the PR body.
    for (const file of tree) {
      if (file === "secrets.enc") continue
      expect(forge.readFile("tester", "opencode-config", branch, file).toString("utf8")).not.toContain(RAW_SECRET)
    }
    const pr = forge.pulls("tester", "opencode-config")[0]!
    expect(pr.body).toContain("opencr-api-key")
    expect(pr.body).not.toContain(RAW_SECRET)
    expect(pr.title).toMatch(/^sync\(desktop-a\):/)

    // Local config is normalized: inline secret replaced by {file:...}, secret materialized.
    const localConfig = readJson(path.join(a.configDir, "opencode.json"))
    expect(localConfig.providers.opencr.settings.apiKey).toBe(REF)
    expect(localConfig.mcp.servers.atlassian.disabled).toBe(true) // seeded per-device intent
    expect(localConfig.mcp.servers["windows-mcp"].disabled).toBe(true) // auto-disabled as non-portable
    expect(fs.readFileSync(path.join(a.configDir, "secrets", "opencr-api-key"), "utf8")).toBe(RAW_SECRET)
    expect(fs.readFileSync(path.join(a.configDir, "opencode.json"), "utf8")).not.toContain(RAW_SECRET)

    // Idle sync while the PR is open updates the same PR instead of opening a new one.
    const again = await a.engine.syncNow()
    expect(again.status).toBe("pr_updated")
    expect(forge.pulls("tester", "opencode-config").length).toBe(1)

    const merged = await a.engine.mergeCurrentPr()
    expect(merged.merged).toBe(true)
    expect(forge.pulls("tester", "opencode-config")[0]!.state).toBe("merged")

    const status = await a.engine.status()
    expect(status.configured).toBe(true)
    expect(status.local?.files).toEqual([])
    expect(status.incoming).toBeNull()
    expect((await a.engine.syncNow()).status).toBe("up_to_date")
  })

  it("second device: discovers the repo, confirms MCP, unlocks the vault and attaches", async () => {
    const forge = new LocalForge(makeTempDir("opencode-sync-forge-"))
    const { a } = await setupFirstDevice(forge)

    const b = makeDevice(forge, makeTempDir("opencode-sync-b-"), "laptop-b")
    writeJson(path.join(b.configDir, "opencode.json"), { model: "other/model" })
    fs.mkdirSync(path.join(b.configDir, "skills", "local-only"), { recursive: true })
    fs.writeFileSync(path.join(b.configDir, "skills", "local-only", "SKILL.md"), "---\nname: Local only\n---\n\nLocal skill.\n")

    const repos = await b.engine.findSyncRepos()
    expect(repos.map((r) => r.name)).toContain("opencode-config")

    const attach = await b.engine.attachRepo({ owner: "tester", name: "opencode-config" })
    expect(attach.vaultLocked).toBe(true)
    expect(attach.plan.requiresConfirmation).toBe(true)
    expect(attach.plan.mcp.added.sort()).toEqual(["atlassian", "windows-mcp"])
    expect(attach.plan.secrets.added).toEqual(["opencr-api-key"])

    // Nothing is applied before MCP confirmation.
    const unconfirmed = await b.engine.applyIncoming({})
    expect(unconfirmed.status).toBe("needs_confirmation")
    expect(readJson(path.join(b.configDir, "opencode.json")).model).toBe("other/model")

    // With MCP confirmed but the vault still locked, apply refuses to continue.
    await expect(b.engine.applyIncoming({ acceptMcp: true, acceptPlugins: true })).rejects.toMatchObject({ code: "VAULT_LOCKED" })
    await expect(b.engine.unlockVault("wrong passphrase")).rejects.toMatchObject({ code: "VAULT_BAD_PASSPHRASE" })

    const unlocked = await b.engine.unlockVault(PASS)
    expect(unlocked.entries).toBe(1)
    expect(fs.readFileSync(path.join(b.configDir, "secrets", "opencr-api-key"), "utf8")).toBe(RAW_SECRET)

    const applied = await b.engine.applyIncoming({ acceptMcp: true, acceptPlugins: true })
    expect(applied.status).toBe("attached")
    expect(applied.needsAttention?.["windows-mcp"]).toMatch(/not found/i)

    const bConfig = readJson(path.join(b.configDir, "opencode.json"))
    expect(bConfig.providers.opencr.settings.apiKey).toBe(REF)
    expect(bConfig.mcp.servers.atlassian.disabled).toBeUndefined()
    expect(bConfig.mcp.servers["windows-mcp"].disabled).toBe(true)
    expect(bConfig.mcp.servers["windows-mcp"].command[0]).toContain("windows-mcp.exe")
    expect(fs.readFileSync(path.join(b.configDir, "AGENTS.md"), "utf8")).toContain("Be concise")
    expect(fs.existsSync(path.join(b.configDir, "skills", "demo", "SKILL.md"))).toBe(true)
    expect(fs.existsSync(path.join(b.configDir, "skills", "local-only", "SKILL.md"))).toBe(true)
    expect(readJson(path.join(b.configDir, "cli.json")).plugins).toEqual(["opencode-tui-usage"])

    const statusB = await b.engine.status()
    expect(statusB.attached).toBe(true)
    expect(statusB.vaultLocked).toBe(false)
    expect(statusB.local?.files.map((f) => f.path)).toEqual(["global/skills/local-only/SKILL.md"])

    // The new device proposes its own extra skill through a PR; after merging it, A pulls it.
    const pushed = await b.engine.syncNow()
    expect(pushed.status).toBe("pr_created")
    expect(pushed.plan?.files.map((f) => f.path)).toEqual(["global/skills/local-only/SKILL.md"])
    const mergedB = await b.engine.mergeCurrentPr()
    expect(mergedB.merged).toBe(true)

    const pulledA = await a.engine.syncNow()
    expect(pulledA.status).toBe("pulled")
    expect(fs.existsSync(path.join(a.configDir, "skills", "local-only", "SKILL.md"))).toBe(true)
    expect((await a.engine.status()).local?.files).toEqual([])
  }, 120_000)

  it("confirms incoming MCP changes, rotates secrets, keeps overlay local and merges JSON edits", async () => {
    const forge = new LocalForge(makeTempDir("opencode-sync-forge-"))
    const { a } = await setupFirstDevice(forge)
    const b = makeDevice(forge, makeTempDir("opencode-sync-b-"), "laptop-b")
    writeJson(path.join(b.configDir, "opencode.json"), { model: "other/model" })
    await b.engine.attachRepo({ owner: "tester", name: "opencode-config", passphrase: PASS })
    expect((await b.engine.applyIncoming({ acceptMcp: true, acceptPlugins: true })).status).toBe("attached")

    // A adds a new MCP server and rotates the API key by pasting a new inline value.
    const configA = readJson(path.join(a.configDir, "opencode.json"))
    configA.providers.opencr.settings.apiKey = ROTATED_SECRET
    configA.mcp.servers["new-mcp"] = { type: "remote", url: "https://mcp.example.com/mcp" }
    writeJson(path.join(a.configDir, "opencode.json"), configA)
    const pushedA = await a.engine.syncNow()
    expect(pushedA.status).toBe("pr_created")
    expect(pushedA.plan?.secrets.changed).toEqual(["opencr-api-key"])
    expect(pushedA.plan?.mcp.added).toEqual(["new-mcp"])
    expect(pushedA.plan?.mcpServers.find((s) => s.name === "new-mcp")?.description).toContain("https://mcp.example.com/mcp")
    expect(pushedA.plan?.needsMcpConfirmation).toBe(true)
    await a.engine.mergeCurrentPr()
    expect(readJson(path.join(a.configDir, "opencode.json")).providers.opencr.settings.apiKey).toBe(REF)

    // B must confirm incoming MCP before anything is applied.
    const needsConfirm = await b.engine.syncNow()
    expect(needsConfirm.status).toBe("needs_confirmation")
    expect(needsConfirm.plan?.mcp.added).toEqual(["new-mcp"])
    expect(readJson(path.join(b.configDir, "opencode.json")).mcp.servers["new-mcp"]).toBeUndefined()
    expect(fs.readFileSync(path.join(b.configDir, "secrets", "opencr-api-key"), "utf8")).toBe(RAW_SECRET)

    const confirmed = await b.engine.syncNow({ acceptMcp: true })
    expect(confirmed.status).toBe("pulled")
    const bConfig = readJson(path.join(b.configDir, "opencode.json"))
    expect(bConfig.mcp.servers["new-mcp"].url).toBe("https://mcp.example.com/mcp")
    expect(bConfig.mcp.servers.atlassian.disabled).toBeUndefined()
    expect(bConfig.mcp.servers["windows-mcp"].disabled).toBe(true)
    expect(bConfig.providers.opencr.settings.apiKey).toBe(REF)
    expect(fs.readFileSync(path.join(b.configDir, "secrets", "opencr-api-key"), "utf8")).toBe(ROTATED_SECRET)

    // Per-device MCP disabled flag never reaches main.
    await b.engine.setMcpDisabled("atlassian", true)
    expect(readJson(path.join(b.configDir, "opencode.json")).mcp.servers.atlassian.disabled).toBe(true)
    const idle = await b.engine.syncNow()
    expect(idle.status).toBe("up_to_date")
    const mainConfig = JSON.parse(forge.readFile("tester", "opencode-config", "refs/heads/main", "global/opencode.json").toString())
    expect(mainConfig.mcp.servers.atlassian.disabled).toBeUndefined()

    // Semantic JSON merge: A edits username, B (after pulling) edits default_agent.
    const aCfg2 = readJson(path.join(a.configDir, "opencode.json"))
    aCfg2.username = "alice"
    writeJson(path.join(a.configDir, "opencode.json"), aCfg2)
    expect((await a.engine.syncNow()).status).toBe("pr_created")
    await a.engine.mergeCurrentPr()

    const pulledB = await b.engine.syncNow()
    expect(pulledB.status).toBe("pulled")
    const bCfg2 = readJson(path.join(b.configDir, "opencode.json"))
    expect(bCfg2.username).toBe("alice")
    expect(bCfg2.mcp.servers.atlassian.disabled).toBe(true) // overlay survives incoming updates

    bCfg2.default_agent = "plan"
    writeJson(path.join(b.configDir, "opencode.json"), bCfg2)
    expect((await b.engine.syncNow()).status).toBe("pr_created")
    await b.engine.mergeCurrentPr()

    const pulledA = await a.engine.syncNow()
    expect(pulledA.status).toBe("pulled")
    const mergedA = readJson(path.join(a.configDir, "opencode.json"))
    expect(mergedA.username).toBe("alice")
    expect(mergedA.default_agent).toBe("plan")
    expect(mergedA.providers.opencr.settings.apiKey).toBe(REF)
    expect(mergedA.mcp.servers.atlassian.disabled).toBe(true)

    // Conflicting edits of the same key are reported, not silently overwritten.
    const aCfg3 = readJson(path.join(a.configDir, "opencode.json"))
    aCfg3.username = "alice2"
    writeJson(path.join(a.configDir, "opencode.json"), aCfg3)
    expect((await a.engine.syncNow()).status).toBe("pr_created")
    await a.engine.mergeCurrentPr()

    const bCfg3 = readJson(path.join(b.configDir, "opencode.json"))
    bCfg3.username = "bob"
    writeJson(path.join(b.configDir, "opencode.json"), bCfg3)
    const prCountBefore = forge.pulls("tester", "opencode-config").length
    await expect(b.engine.syncNow()).rejects.toMatchObject({ code: "CONFLICT" })
    expect(forge.pulls("tester", "opencode-config").length).toBe(prCountBefore)
    expect(readJson(path.join(b.configDir, "opencode.json")).username).toBe("bob")
  }, 120_000)

  it("blocks a push when the secret scanner finds a key and allows it after cleanup", async () => {
    const forge = new LocalForge(makeTempDir("opencode-sync-forge-"))
    const { a } = await setupFirstDevice(forge)
    const prCount = forge.pulls("tester", "opencode-config").length

    fs.mkdirSync(path.join(a.configDir, "skills", "leak"), { recursive: true })
    fs.writeFileSync(path.join(a.configDir, "skills", "leak", "SKILL.md"), `Example token: ${FAKE_GH}\n`)
    fs.mkdirSync(path.join(a.configDir, "skills", "benign"), { recursive: true })
    fs.writeFileSync(path.join(a.configDir, "skills", "benign", "SKILL.md"), "---\nname: Benign\n---\n\nSafe content.\n")

    const blocked = await a.engine.syncNow()
    expect(blocked.status).toBe("blocked")
    expect(blocked.findings?.some((f) => f.rule === "github-token" && f.path.includes("skills/leak"))).toBe(true)
    expect(JSON.stringify(blocked.findings)).not.toContain(FAKE_GH.slice(0, 20))
    expect(forge.pulls("tester", "opencode-config").length).toBe(prCount)

    fs.rmSync(path.join(a.configDir, "skills", "leak"), { recursive: true, force: true })
    const clean = await a.engine.syncNow()
    expect(clean.status).toBe("pr_created")
    expect(clean.plan?.files.map((f) => f.path)).toEqual(["global/skills/benign/SKILL.md"])
  }, 120_000)

  it("blocks secrets referenced through vault values hidden in AGENTS.md", async () => {
    const forge = new LocalForge(makeTempDir("opencode-sync-forge-"))
    const { a } = await setupFirstDevice(forge)
    fs.appendFileSync(path.join(a.configDir, "AGENTS.md"), `\nNote: ${RAW_SECRET}\n`)
    const blocked = await a.engine.syncNow()
    expect(blocked.status).toBe("blocked")
    expect(blocked.findings?.some((f) => f.rule === "known-secret" && f.path === "global/AGENTS.md")).toBe(true)
    expect(JSON.stringify(blocked)).not.toContain(RAW_SECRET)
  }, 120_000)

  it("allows token patterns only on allowlisted documentation paths", async () => {
    const forge = new LocalForge(makeTempDir("opencode-sync-forge-"))
    const a = makeDevice(forge, makeTempDir("opencode-sync-a-"), "desktop-a", { scanAllowlist: ["global/skills/docs/*"] })
    seedDeviceA(a)
    fs.mkdirSync(path.join(a.configDir, "skills", "docs"), { recursive: true })
    fs.writeFileSync(
      path.join(a.configDir, "skills", "docs", "SKILL.md"),
      `Example token for documentation: ${FAKE_GH}\n`,
    )
    await a.engine.setupRepo({ name: "opencode-config", visibility: "private", passphrase: PASS })
    const allowed = await a.engine.syncNow()
    expect(allowed.status).toBe("pr_created")
    await a.engine.mergeCurrentPr()

    fs.mkdirSync(path.join(a.configDir, "skills", "other"), { recursive: true })
    fs.writeFileSync(
      path.join(a.configDir, "skills", "other", "SKILL.md"),
      `Example token outside allowlist: ${FAKE_GH}\n`,
    )
    const blocked = await a.engine.syncNow()
    expect(blocked.status).toBe("blocked")
    expect(blocked.findings?.some((f) => f.path === "global/skills/other/SKILL.md" && f.rule === "github-token")).toBe(true)
    expect(blocked.findings?.some((f) => f.path === "global/skills/docs/SKILL.md")).toBe(false)
  }, 120_000)

  it("attaches to an existing repo only when the marker file is present", async () => {
    const forge = new LocalForge(makeTempDir("opencode-sync-forge-"))
    await forge.createRepo({ name: "random-repo", visibility: "private" })
    const c = makeDevice(forge, makeTempDir("opencode-sync-c-"), "pc-c")
    await expect(c.engine.attachRepo({ owner: "tester", name: "random-repo" })).rejects.toMatchObject({ code: "REPO_MISMATCH" })
    expect(c.engine.isConfigured()).toBe(false)
  })
})
