import { spawn } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { SyncError, redactSecrets } from "./errors.js"
import { assertSafeRelPath, type Snapshot } from "./snapshot.js"

export interface GitAuth {
  username: string
  password: string
}

export interface GitRunOptions {
  allowFail?: boolean
  env?: Record<string, string | undefined>
}

export interface GitRunResult {
  stdout: Buffer
  stderr: string
  code: number
}

export interface PushSnapshotInput {
  branch: string
  baseRef: string
  snapshot: Snapshot
  message: string
  author: { name: string; email: string }
}

export interface PushSnapshotResult {
  changed: boolean
  sha: string
}

export class Git {
  private readonly bin: string
  private readonly auth?: GitAuth
  private readonly extraEnv: NodeJS.ProcessEnv

  constructor(options: { bin?: string; auth?: GitAuth; env?: NodeJS.ProcessEnv } = {}) {
    this.bin = options.bin || process.env.OPENCODE_SYNC_GIT_BIN || "git"
    this.auth = options.auth
    this.extraEnv = options.env ?? process.env
  }

  /**
   * Injects HTTPS auth through environment-provided git config so the token never
   * appears in argv, remote URLs, .git/config or error messages.
   */
  private authEnv(): Record<string, string> {
    if (!this.auth) return {}
    const basic = Buffer.from(`${this.auth.username}:${this.auth.password}`, "utf8").toString("base64")
    return {
      GIT_CONFIG_COUNT: "1",
      GIT_CONFIG_KEY_0: "http.https://github.com/.extraheader",
      GIT_CONFIG_VALUE_0: `Authorization: Basic ${basic}`,
    }
  }

  run(cwd: string | undefined, args: string[], options: GitRunOptions = {}): Promise<GitRunResult> {
    const env: NodeJS.ProcessEnv = {
      ...this.extraEnv,
      ...options.env,
      ...this.authEnv(),
      GIT_TERMINAL_PROMPT: "0",
      GIT_OPTIONAL_LOCKS: "0",
    }
    // Never leak a parent GIT_CONFIG_* set when auth is injected without our count.
    if (this.auth && !env.GIT_CONFIG_COUNT) {
      env.GIT_CONFIG_COUNT = "1"
      env.GIT_CONFIG_KEY_0 = "http.https://github.com/.extraheader"
      env.GIT_CONFIG_VALUE_0 = `Authorization: Basic ${Buffer.from(`${this.auth.username}:${this.auth.password}`, "utf8").toString("base64")}`
    }
    return new Promise((resolve, reject) => {
      const child = spawn(this.bin, args, { cwd, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] })
      const out: Buffer[] = []
      const err: Buffer[] = []
      child.stdout.on("data", (chunk: Buffer) => out.push(chunk))
      child.stderr.on("data", (chunk: Buffer) => err.push(chunk))
      child.on("error", (error) => reject(new SyncError("GIT_ERROR", `Failed to run git: ${error.message}`)))
      child.on("close", (code) => {
        const result: GitRunResult = {
          stdout: Buffer.concat(out),
          stderr: redactSecrets(Buffer.concat(err).toString("utf8")),
          code: code ?? 1,
        }
        if (result.code !== 0 && !options.allowFail) {
          const detail = result.stderr.trim().split("\n").slice(-3).join(" | ")
          reject(new SyncError("GIT_ERROR", `git ${args[0] ?? ""} failed (${result.code}): ${detail || "no output"}`))
          return
        }
        resolve(result)
      })
    })
  }

  async text(cwd: string | undefined, args: string[], options: GitRunOptions = {}): Promise<string> {
    const result = await this.run(cwd, args, options)
    return result.stdout.toString("utf8").trim()
  }

  async cloneIfMissing(repoDir: string, remoteUrl: string): Promise<void> {
    if (fs.existsSync(path.join(repoDir, ".git"))) {
      const current = await this.text(repoDir, ["remote", "get-url", "origin"], { allowFail: true })
      if (current !== remoteUrl) {
        if (current === "") await this.run(repoDir, ["remote", "add", "origin", remoteUrl])
        else await this.run(repoDir, ["remote", "set-url", "origin", remoteUrl])
      }
      return
    }
    if (fs.existsSync(repoDir)) fs.rmSync(repoDir, { recursive: true, force: true })
    fs.mkdirSync(path.dirname(repoDir), { recursive: true })
    await this.run(undefined, ["clone", "--no-tags", remoteUrl, repoDir])
  }

  async fetchBranch(repoDir: string, branch: string): Promise<string> {
    await this.run(repoDir, ["fetch", "--no-tags", "origin", `+refs/heads/${branch}:refs/remotes/origin/${branch}`])
    return this.revParse(repoDir, `refs/remotes/origin/${branch}`)
  }

  async revParse(repoDir: string, ref: string): Promise<string> {
    return this.text(repoDir, ["rev-parse", "--verify", ref])
  }

  async hasRef(repoDir: string, ref: string): Promise<boolean> {
    const result = await this.run(repoDir, ["rev-parse", "--verify", "--quiet", ref], { allowFail: true })
    return result.code === 0
  }

  /** Reads every blob of a commit/ref into a snapshot. */
  async readSnapshotAt(repoDir: string, ref: string): Promise<Snapshot> {
    const listing = await this.run(repoDir, ["ls-tree", "-r", "-z", ref])
    const entries = listing.stdout.toString("utf8").split("\0").filter(Boolean)
    const snapshot: Snapshot = new Map()
    for (const entry of entries) {
      const tab = entry.indexOf("\t")
      if (tab < 0) continue
      const meta = entry.slice(0, tab).split(" ")
      const type = meta[1]
      const rel = entry.slice(tab + 1)
      if (type !== "blob") continue
      const safe = assertSafeRelPath(rel)
      const blob = await this.run(repoDir, ["show", `${ref}:${safe}`])
      snapshot.set(safe, blob.stdout)
    }
    return snapshot
  }

  async readBlobAt(repoDir: string, ref: string, relPath: string): Promise<Buffer | undefined> {
    const safe = assertSafeRelPath(relPath)
    const result = await this.run(repoDir, ["show", `${ref}:${safe}`], { allowFail: true })
    return result.code === 0 ? result.stdout : undefined
  }

  /**
   * Resets the working tree to `baseRef`, replaces all tracked content with the snapshot,
   * commits it on `branch` and force-pushes the device branch.
   */
  async pushSnapshot(repoDir: string, input: PushSnapshotInput): Promise<PushSnapshotResult> {
    const { branch, baseRef, snapshot, message, author } = input
    await this.run(repoDir, ["checkout", "--force", "-B", branch, baseRef])
    await this.run(repoDir, ["clean", "-fd"])

    // The sync repo is fully managed by this tool: mirror the snapshot exactly.
    for (const entry of fs.readdirSync(repoDir)) {
      if (entry === ".git") continue
      fs.rmSync(path.join(repoDir, entry), { recursive: true, force: true })
    }
    for (const [rel, content] of snapshot) {
      const safe = assertSafeRelPath(rel)
      const abs = path.join(repoDir, ...safe.split("/"))
      fs.mkdirSync(path.dirname(abs), { recursive: true })
      fs.writeFileSync(abs, content)
    }

    await this.run(repoDir, ["add", "-A"])
    const diff = await this.run(repoDir, ["diff", "--cached", "--quiet"], { allowFail: true })
    if (diff.code === 0) {
      const sha = await this.revParse(repoDir, "HEAD")
      return { changed: false, sha }
    }
    if (diff.code !== 1) {
      throw new SyncError("GIT_ERROR", `git diff failed: ${diff.stderr.trim()}`)
    }
    await this.run(repoDir, [
      "-c",
      `user.name=${author.name}`,
      "-c",
      `user.email=${author.email}`,
      "commit",
      "--no-verify",
      "-m",
      message,
    ])
    const sha = await this.revParse(repoDir, "HEAD")
    await this.run(repoDir, ["push", "--force", "origin", `refs/heads/${branch}:refs/heads/${branch}`])
    return { changed: true, sha }
  }
}
