import { describe, expect, it } from "vitest"
import { mergeJson3, mergeSnapshots } from "../src/core/merge.js"
import {
  checkMcpPortability,
  collectRawLocalFiles,
  seedOverlayFromLocalConfig,
  applyLocalSnapshot,
  getMcpServers,
  parseConfigFromSnapshot,
  stripLocalConfigFields,
} from "../src/core/layout.js"
import {
  extractSecretRefs,
  findSensitiveConfigFields,
  isSensitiveName,
  sanitizeConfig,
  scanSnapshotForSecrets,
  slugForPath,
  looksLikeSecretValue,
} from "../src/core/secrets.js"
import { snapshotFromMap } from "../src/core/snapshot.js"
import fs from "node:fs"
import path from "node:path"
import { makeTempDir } from "./helpers.js"

const FAKE_SK = ["sk", "ocr", "TESTONLY", "0".repeat(32)].join("-")
const FAKE_PROJ = ["sk", "proj", "abcdefghijklmnop123456"].join("-")
const FAKE_GH = ["ghp", "abcdefghijklmnopqrstuvwxyz0123456789"].join("_")
const FAKE_JWT = ["eyJhbGciOiJIUzI1NiJ9", "eyJzdWIiOiIxMjM0NTY3ODkwIn0", "abcdefghijklmnopqrstuvwxyz"].join(".")

const sampleConfig = () => ({
  $schema: "https://opencode.ai/config.json",
  model: "opencr/deepseek-v4.1-flash",
  providers: {
    opencr: {
      name: "OpenCR",
      settings: {
        baseURL: "https://opencr.addies.ai/v1",
        apiKey: FAKE_SK,
      },
      models: { "deepseek-v4.1-flash": { name: "DeepSeek", limit: { context: 1000000 } } },
    },
    gateway: {
      settings: { apiKey: "{env:GATEWAY_API_KEY}" },
      headers: { Authorization: "Bearer some-inline-token-value-1234567890", "X-Tenant": "engineering" },
    },
  },
  mcp: {
    servers: {
      context7: {
        type: "remote",
        url: "https://mcp.context7.com/mcp",
        headers: { CONTEXT7_API_KEY: "{env:CONTEXT7_API_KEY}" },
      },
      internal: {
        type: "remote",
        url: "https://mcp.internal.example/mcp",
        oauth: false,
        headers: { Authorization: `Bearer ${FAKE_JWT}` },
      },
      local: {
        type: "local",
        command: ["npx", "-y", "example-mcp"],
        environment: { MCP_API_KEY: "literal-secret-in-env-123456", LOG_LEVEL: "info" },
      },
      windows: { type: "local", command: ["C:\\Users\\me\\.local\\bin\\windows-mcp.exe", "serve"], disabled: true },
    },
  },
  compaction: { keep: { tokens: 15000 } },
  plugins: ["opencode-go-usage-meter", { package: "@acme/plugin", options: { strict: true } }],
})

describe("sanitizeConfig", () => {
  it("replaces inline secrets with {file:...} refs and keeps safe values", () => {
    const result = sanitizeConfig(sampleConfig())
    const json = JSON.stringify(result.config)
    expect(json).not.toContain("sk-ocr-")
    expect(json).not.toContain("some-inline-token-value")
    expect(json).not.toContain("literal-secret-in-env")
    expect(json).not.toContain(FAKE_JWT.slice(0, 20))

    const cfg = result.config as ReturnType<typeof sampleConfig>
    expect(cfg.providers.opencr.settings.apiKey).toBe("{file:~/.config/opencode/secrets/opencr-api-key}")
    expect(cfg.providers.gateway.settings.apiKey).toBe("{env:GATEWAY_API_KEY}")
    expect(cfg.providers.gateway.headers["X-Tenant"]).toBe("engineering")
    expect(cfg.mcp.servers.context7.headers.CONTEXT7_API_KEY).toBe("{env:CONTEXT7_API_KEY}")
    expect(cfg.mcp.servers.local.environment.LOG_LEVEL).toBe("info")
    expect(cfg.mcp.servers.local.environment.MCP_API_KEY).toBe("{file:~/.config/opencode/secrets/local-mcp-api-key}")
    expect(cfg.mcp.servers.internal.headers.Authorization).toBe("{file:~/.config/opencode/secrets/internal-authorization}")
    expect(cfg.compaction.keep.tokens).toBe(15000)
    expect(cfg.plugins).toEqual(["opencode-go-usage-meter", { package: "@acme/plugin", options: { strict: true } }])

    const names = result.secrets.map((s) => s.name).sort()
    expect(names).toEqual(["gateway-authorization", "internal-authorization", "local-mcp-api-key", "opencr-api-key"])
    expect(result.secrets.find((s) => s.name === "opencr-api-key")?.value).toBe(
      FAKE_SK,
    )
    expect(result.secrets.find((s) => s.name === "opencr-api-key")?.origin).toBe("providers.opencr.settings.apiKey")
  })

  it("does not mutate the input config", () => {
    const input = sampleConfig()
    sanitizeConfig(input)
    expect(input.providers.opencr.settings.apiKey).toMatch(/^sk-ocr-/)
  })

  it("disambiguates colliding slugs with a numeric suffix", () => {
    const cfg = {
      providers: {
        a: { headers: { Authorization: "Bearer aaaaaaaaaaaaaaaaaaaaaa1234" } },
        b: { headers: { Authorization: "Bearer bbbbbbbbbbbbbbbbbbbbbb1234" } },
      },
      mcp: { servers: { a: { type: "remote", headers: { Authorization: "Bearer cccccccccccccccccccc1234" } } } },
    }
    const result = sanitizeConfig(cfg)
    expect(new Set(result.secrets.map((s) => s.name)).size).toBe(3)
    expect(result.secrets.map((s) => s.name)).toEqual(expect.arrayContaining(["a-authorization", "b-authorization"]))
  })

  it("extracts secret file references from sanitized config", () => {
    const result = sanitizeConfig(sampleConfig())
    expect(extractSecretRefs(result.config).sort()).toEqual([
      "gateway-authorization",
      "internal-authorization",
      "local-mcp-api-key",
      "opencr-api-key",
    ])
  })

  it("builds deterministic slugs", () => {
    expect(slugForPath(["providers", "opencr", "settings", "apiKey"])).toBe("opencr-api-key")
    expect(slugForPath(["mcp", "servers", "playwright", "environment", "MCP_API_KEY"])).toBe("playwright-mcp-api-key")
    expect(slugForPath(["mcp", "servers", "atlassian", "headers", "Authorization"])).toBe("atlassian-authorization")
    expect(slugForPath(["identities", "work", "client_secret"])).toBe("work-client-secret")
  })

  it("keeps short non-secret auth mode literals consistent between sanitizer and scanner", () => {
    const res = sanitizeConfig({
      providers: { x: { settings: { auth: "oauth", apiKey: FAKE_SK } } },
    })
    const cfg = res.config as { providers: { x: { settings: { auth: string; apiKey: string } } } }
    expect(cfg.providers.x.settings.auth).toBe("oauth")
    expect(cfg.providers.x.settings.apiKey).toMatch(/^\{file:/)
    expect(findSensitiveConfigFields(res.config)).toEqual([])
  })

  it("detects sensitive names and opaque values", () => {
    expect(isSensitiveName("apiKey")).toBe(true)
    expect(isSensitiveName("MCP_API_KEY")).toBe(true)
    expect(isSensitiveName("Authorization")).toBe(true)
    expect(isSensitiveName("tokens")).toBe(false)
    expect(isSensitiveName("baseURL")).toBe(false)
    expect(looksLikeSecretValue(FAKE_PROJ)).toBe(true)
    expect(looksLikeSecretValue("ghp_" + "a".repeat(36))).toBe(true)
    expect(looksLikeSecretValue("https://example.com/v1")).toBe(false)
    expect(looksLikeSecretValue("{env:MY_KEY}")).toBe(false)
    expect(looksLikeSecretValue("deepseek-v4.1-flash")).toBe(false)
  })
})

describe("secret scanner", () => {
  it("finds known vault values, token patterns and unsanitized fields", () => {
    const clean = sanitizeConfig(sampleConfig())
    const snapshot = snapshotFromMap({
      "global/opencode.json": JSON.stringify(clean.config, null, 2),
      "global/skills/helper/SKILL.md": `Use this API key: ${FAKE_SK}\n`,
      "global/skills/other/SKILL.md": `example: ${FAKE_GH}\n`,
      "global/AGENTS.md": "Nothing secret here, just instructions about tokens plural.\n",
    })
    const findings = scanSnapshotForSecrets(snapshot, [FAKE_SK])
    const rules = findings.map((f) => `${f.path}:${f.rule}`)
    expect(rules).toContain("global/skills/helper/SKILL.md:known-secret")
    expect(rules).toContain("global/skills/helper/SKILL.md:openai-style-key")
    expect(rules).toContain("global/skills/other/SKILL.md:github-token")
    expect(rules.some((r) => r.startsWith("global/opencode.json"))).toBe(false)
    expect(rules.some((r) => r.startsWith("global/AGENTS.md"))).toBe(false)
    // findings must never echo the raw secret
    expect(JSON.stringify(findings)).not.toContain("TESTONLY")
  })

  it("flags an unsanitized config object passed through a snapshot", () => {
    const snapshot = snapshotFromMap({ "global/opencode.json": JSON.stringify(sampleConfig(), null, 2) })
    const findings = scanSnapshotForSecrets(snapshot, [])
    expect(findings.length).toBeGreaterThan(0)
    expect(findings.every((f) => f.path === "global/opencode.json")).toBe(true)
    expect(JSON.stringify(findings)).not.toContain(FAKE_SK.slice(0, 10))
  })

  it("ignores binary and non-global files", () => {
    const binary = Buffer.from([0, 1, 2, 3])
    expect(scanSnapshotForSecrets(new Map([["global/skills/x/logo.png", binary]]), [])).toEqual([])
    expect(scanSnapshotForSecrets(snapshotFromMap({ "README.md": FAKE_GH }), [])).toEqual([])
  })

  it("finds sensitive fields in parsed configs", () => {
    const leaks = findSensitiveConfigFields(sampleConfig())
    expect(leaks.map((l) => l.path)).toEqual(
      expect.arrayContaining([
        "providers.opencr.settings.apiKey",
        "providers.gateway.headers.Authorization",
        "mcp.servers.local.environment.MCP_API_KEY",
      ]),
    )
  })
})

describe("mergeJson3", () => {
  it("merges disjoint edits of nested keys", () => {
    const base = { model: "a/b", providers: { x: { settings: { baseURL: "u" } } }, plugins: ["p1"] }
    const local = { model: "a/b", providers: { x: { settings: { baseURL: "u", apiKey: "{file:~/.config/opencode/secrets/x-api-key}" } } }, plugins: ["p1"] }
    const remote = { model: "c/d", providers: { x: { settings: { baseURL: "u2" } } }, plugins: ["p1"] }
    const merged = mergeJson3(base, local, remote)
    expect(merged.conflicts).toEqual([])
    expect(merged.value).toEqual({
      model: "c/d",
      providers: { x: { settings: { baseURL: "u2", apiKey: "{file:~/.config/opencode/secrets/x-api-key}" } } },
      plugins: ["p1"],
    })
  })

  it("keeps a deletion from one side when the other side did not touch the key", () => {
    const base = { a: 1, b: 2 }
    const merged = mergeJson3(base, { b: 2 }, { a: 1, b: 3 })
    expect(merged.conflicts).toEqual([])
    expect(merged.value).toEqual({ b: 3 })
  })

  it("treats delete-vs-edit as a conflict", () => {
    const merged = mergeJson3({ a: 1 }, {}, { a: 2 })
    expect(merged.conflicts).toEqual(["$.a"])
  })

  it("treats arrays changed on both sides as a conflict", () => {
    const merged = mergeJson3({ plugins: ["a"] }, { plugins: ["a", "b"] }, { plugins: ["a", "c"] })
    expect(merged.conflicts).toEqual(["$.plugins"])
  })

  it("merges two objects added under the same new key when subkeys differ", () => {
    const merged = mergeJson3({}, { mcp: { servers: { a: { url: "a" } } } }, { mcp: { servers: { b: { url: "b" } } } })
    expect(merged.conflicts).toEqual([])
    expect(merged.value).toEqual({ mcp: { servers: { a: { url: "a" }, b: { url: "b" } } } })
  })
})

describe("mergeSnapshots", () => {
  const base = snapshotFromMap({
    "global/opencode.json": JSON.stringify({ model: "a/b", providers: { x: { settings: { baseURL: "u" } } } }),
    "global/AGENTS.md": "base\n",
    "README.md": "base readme",
  })
  const local = snapshotFromMap({
    "global/opencode.json": JSON.stringify({ model: "a/b", providers: { x: { settings: { baseURL: "u", apiKey: "{file:~/x}" } } } }),
    "global/AGENTS.md": "base\n",
    "global/skills/new/SKILL.md": "new skill",
    "README.md": "local readme",
  })
  const remote = snapshotFromMap({
    "global/opencode.json": JSON.stringify({ model: "c/d", providers: { x: { settings: { baseURL: "u" } } } }),
    "global/AGENTS.md": "base\n",
    "README.md": "remote readme",
  })

  it("merges JSON semantically and unions non-conflicting files, ignoring generated paths", () => {
    const result = mergeSnapshots(base, local, remote, { ignorePaths: new Set(["README.md", "sync.json"]) })
    expect(result.conflicts).toEqual([])
    const cfg = JSON.parse(result.snapshot.get("global/opencode.json")!.toString())
    expect(cfg.model).toBe("c/d")
    expect(cfg.providers.x.settings.apiKey).toBe("{file:~/x}")
    expect(result.snapshot.has("global/skills/new/SKILL.md")).toBe(true)
    expect(result.snapshot.has("README.md")).toBe(false)
  })

  it("reports a conflict when both sides edit the same markdown file differently", () => {
    const l = snapshotFromMap({ "global/AGENTS.md": "local\n" })
    const r = snapshotFromMap({ "global/AGENTS.md": "remote\n" })
    const b = snapshotFromMap({ "global/AGENTS.md": "base\n" })
    const result = mergeSnapshots(b, l, r)
    expect(result.conflicts).toEqual(["global/AGENTS.md"])
  })
})

describe("layout helpers", () => {
  it("strips and re-applies per-device MCP disabled flags", () => {
    const cfg = { mcp: { servers: { a: { type: "remote", url: "https://x", disabled: true }, b: { type: "remote", url: "https://y" } } } }
    const stripped = stripLocalConfigFields(cfg) as any
    expect(stripped.mcp.servers.a.disabled).toBeUndefined()
    const overlay = { mcpDisabled: { a: true, b: false }, needsAttention: {} }
    const dir = makeTempDir("opencode-sync-layout-")
    const configDir = path.join(dir, "config")
    fs.mkdirSync(configDir, { recursive: true })
    const snapshot = snapshotFromMap({ "global/opencode.json": JSON.stringify(stripped) })
    const applied = applyLocalSnapshot(snapshot, { configDir, previous: new Map(), overlay })
    const written = JSON.parse(fs.readFileSync(path.join(configDir, "opencode.json"), "utf8"))
    expect(written.mcp.servers.a.disabled).toBe(true)
    expect(written.mcp.servers.b.disabled).toBeUndefined()
    expect(applied.written).toContain("global/opencode.json")
  })

  it("seeds local disabled intent from the existing config", () => {
    const dir = makeTempDir("opencode-sync-layout-")
    fs.writeFileSync(
      path.join(dir, "opencode.json"),
      JSON.stringify({ mcp: { servers: { a: { type: "remote", url: "https://x", disabled: true }, b: { type: "remote", url: "https://y" } } } }),
    )
    const overlay = seedOverlayFromLocalConfig(dir, { mcpDisabled: {}, needsAttention: {} })
    expect(overlay.mcpDisabled).toEqual({ a: true })
  })

  it("auto-disables non-portable MCP servers on apply and records why", () => {
    const dir = makeTempDir("opencode-sync-layout-")
    const configDir = path.join(dir, "config")
    const cfg = {
      mcp: {
        servers: {
          win: { type: "local", command: ["C:\\definitely\\missing\\windows-mcp.exe"], command2: "x" },
          remote: { type: "remote", url: "https://mcp.example.com/mcp" },
        },
      },
    }
    const snapshot = snapshotFromMap({ "global/opencode.json": JSON.stringify(cfg) })
    const applied = applyLocalSnapshot(snapshot, {
      configDir,
      previous: new Map(),
      overlay: { mcpDisabled: {}, needsAttention: {} },
      platform: "linux",
    })
    expect(applied.overlay.mcpDisabled.win).toBe(true)
    expect(applied.overlay.mcpDisabled.remote).toBeUndefined()
    expect(applied.needsAttention.win).toMatch(/not found|Windows/i)
    const written = JSON.parse(fs.readFileSync(path.join(configDir, "opencode.json"), "utf8"))
    expect(written.mcp.servers.win.disabled).toBe(true)
    expect(written.mcp.servers.remote.disabled).toBeUndefined()
  })

  it("checks MCP portability", () => {
    const dir = makeTempDir("opencode-sync-portability-")
    fs.writeFileSync(path.join(dir, "tool.cmd"), "echo hi")
    const env = { PATH: dir, PATHEXT: ".CMD;.EXE" }
    expect(checkMcpPortability({ type: "local", command: ["tool"] }, "win32", env)).toEqual({ portable: true })
    expect(checkMcpPortability({ type: "local", command: ["missing-tool"] }, "win32", env).portable).toBe(false)
    expect(checkMcpPortability({ type: "local", command: ["C:\\tools\\tool.exe"] }, "linux", env).portable).toBe(false)
    expect(checkMcpPortability({ type: "remote", url: "https://mcp.example.com/mcp" }, "linux", env)).toEqual({ portable: true })
    expect(checkMcpPortability({ type: "remote", url: "not-a-url" }, "linux", env).portable).toBe(false)
  })

  it("collects raw local files into a repo-shaped snapshot and ignores secrets dir", () => {
    const dir = makeTempDir("opencode-sync-collect-")
    fs.mkdirSync(path.join(dir, "skills", "alpha"), { recursive: true })
    fs.mkdirSync(path.join(dir, "secrets"), { recursive: true })
    fs.writeFileSync(path.join(dir, "opencode.json"), JSON.stringify({ model: "a/b" }))
    fs.writeFileSync(path.join(dir, "cli.json"), JSON.stringify({ theme: "dark" }))
    fs.writeFileSync(path.join(dir, "AGENTS.md"), "# Instructions\n")
    fs.writeFileSync(path.join(dir, "skills", "alpha", "SKILL.md"), "---\nname: Alpha\n---\nDo things\n")
    fs.writeFileSync(path.join(dir, "skills", "alpha", ".DS_Store"), "x")
    fs.writeFileSync(path.join(dir, "secrets", "opencr-api-key"), "test-secret-value")
    const collected = collectRawLocalFiles(dir)
    expect([...collected.snapshot.keys()].sort()).toEqual([
      "global/AGENTS.md",
      "global/cli.json",
      "global/opencode.json",
      "global/skills/alpha/SKILL.md",
    ])
    const parsed = parseConfigFromSnapshot(collected.snapshot)
    expect(getMcpServers(parsed)).toEqual({})
    expect(collected.mainConfig?.fileName).toBe("opencode.json")
  })

  it("applies deletions relative to the previous snapshot and leaves unrelated files alone", () => {
    const dir = makeTempDir("opencode-sync-apply-")
    const configDir = path.join(dir, "config")
    fs.mkdirSync(configDir, { recursive: true })
    fs.writeFileSync(path.join(configDir, "unrelated.txt"), "keep")
    const prev = snapshotFromMap({
      "global/skills/a/SKILL.md": "a",
      "global/skills/b/SKILL.md": "b",
    })
    applyLocalSnapshot(prev, { configDir, previous: new Map(), overlay: { mcpDisabled: {}, needsAttention: {} } })
    const next = snapshotFromMap({ "global/skills/b/SKILL.md": "b2" })
    const applied = applyLocalSnapshot(next, { configDir, previous: prev, overlay: { mcpDisabled: {}, needsAttention: {} } })
    expect(fs.existsSync(path.join(configDir, "skills", "a", "SKILL.md"))).toBe(false)
    expect(fs.readFileSync(path.join(configDir, "skills", "b", "SKILL.md"), "utf8")).toBe("b2")
    expect(fs.readFileSync(path.join(configDir, "unrelated.txt"), "utf8")).toBe("keep")
    expect(applied.removed).toContain("global/skills/a/SKILL.md")
  })
})
