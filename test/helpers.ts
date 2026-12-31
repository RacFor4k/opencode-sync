import { execFileSync } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { CreatePullRequestInput, Forge, MergeResult, PullRequestRef, RepoRef, Viewer, Visibility } from "../src/core/forge.js"

export function gitSync(cwd: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    stdio: ["ignore", "pipe", "pipe"],
  }).trim()
}

export function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix))
}

interface LocalRepoRecord {
  repo: RepoRef
  bareDir: string
  pulls: Map<number, PullRequestRef & { merged?: boolean }>
  nextPr: number
}

/** In-process GitHub stand-in backed by local bare git repositories. */
export class LocalForge implements Forge {
  readonly viewer: Viewer = { login: "tester", name: "Tester", email: "12345+tester@users.noreply.github.com" }
  readonly repos = new Map<string, LocalRepoRecord>()
  private prCounter = 0

  constructor(private readonly root: string) {
    fs.mkdirSync(root, { recursive: true })
  }

  async getViewer(): Promise<Viewer> {
    return this.viewer
  }

  private key(owner: string, name: string): string {
    return `${owner}/${name}`.toLowerCase()
  }

  async findRepo(owner: string, name: string): Promise<RepoRef | undefined> {
    const record = this.repos.get(this.key(owner, name))
    return record ? { ...record.repo, topics: [...(record.repo.topics ?? [])] } : undefined
  }

  async listRepos(): Promise<RepoRef[]> {
    return [...this.repos.values()].map((r) => ({ ...r.repo, topics: [...(r.repo.topics ?? [])] }))
  }

  async createRepo(input: { owner?: string; name: string; visibility: Visibility; description?: string }): Promise<RepoRef> {
    const owner = input.owner ?? this.viewer.login
    if (this.repos.has(this.key(owner, input.name))) throw new Error(`repo exists: ${owner}/${input.name}`)
    const bareDir = path.join(this.root, `${owner}__${input.name}.git`)
    fs.mkdirSync(bareDir, { recursive: true })
    gitSync(bareDir, ["init", "--bare"])
    gitSync(bareDir, ["symbolic-ref", "HEAD", "refs/heads/main"])

    // auto_init equivalent: a README commit on main
    const work = path.join(this.root, `init-${owner}-${input.name}`)
    gitSync(this.root, ["clone", bareDir, work])
    gitSync(work, ["checkout", "-B", "main"])
    fs.writeFileSync(path.join(work, "README.md"), `# ${input.name}\n`)
    gitSync(work, ["add", "-A"])
    gitSync(work, ["-c", "user.name=GitHub", "-c", "user.email=noreply@github.com", "commit", "-m", "Initial commit"])
    gitSync(work, ["push", "-u", "origin", "main"])

    const repo: RepoRef = {
      owner,
      name: input.name,
      visibility: input.visibility,
      defaultBranch: "main",
      cloneUrl: bareDir,
      htmlUrl: `https://github.com/${owner}/${input.name}`,
      description: input.description,
      topics: [],
    }
    this.repos.set(this.key(owner, input.name), { repo, bareDir, pulls: new Map(), nextPr: 1 })
    return { ...repo, topics: [] }
  }

  async addTopic(repo: RepoRef, topic: string): Promise<void> {
    const record = this.repos.get(this.key(repo.owner, repo.name))!
    record.repo.topics = [...new Set([...(record.repo.topics ?? []), topic])]
  }

  async getOpenPullRequest(repo: RepoRef, branch: string): Promise<PullRequestRef | undefined> {
    const record = this.repos.get(this.key(repo.owner, repo.name))!
    for (const pr of record.pulls.values()) {
      if (pr.state === "open" && pr.branch === branch) return { ...pr }
    }
    return undefined
  }

  async createPullRequest(repo: RepoRef, input: CreatePullRequestInput): Promise<PullRequestRef> {
    const record = this.repos.get(this.key(repo.owner, repo.name))!
    for (const pr of record.pulls.values()) {
      if (pr.state === "open" && pr.branch === input.branch) throw new Error("A pull request already exists for this branch")
    }
    const number = record.nextPr++
    const pr: PullRequestRef = {
      number,
      url: `${repo.htmlUrl}/pull/${number}`,
      state: "open",
      branch: input.branch,
      title: input.title,
      body: input.body,
    }
    record.pulls.set(number, { ...pr })
    return { ...pr }
  }

  async updatePullRequest(repo: RepoRef, number: number, input: { title?: string; body?: string }): Promise<PullRequestRef> {
    const record = this.repos.get(this.key(repo.owner, repo.name))!
    const pr = record.pulls.get(number)
    if (!pr) throw new Error(`PR #${number} not found`)
    if (input.title !== undefined) pr.title = input.title
    if (input.body !== undefined) pr.body = input.body
    return { ...pr }
  }

  async mergePullRequest(repo: RepoRef, number: number): Promise<MergeResult> {
    const record = this.repos.get(this.key(repo.owner, repo.name))!
    const pr = record.pulls.get(number)
    if (!pr || pr.state !== "open") return { merged: false, message: "Pull request is not open" }
    try {
      const sha = gitSync(record.bareDir, ["rev-parse", `refs/heads/${pr.branch}`])
      // Fast-forward main to the device branch (the branch is always one snapshot commit on top of main).
      gitSync(record.bareDir, ["update-ref", "refs/heads/main", sha])
      pr.state = "merged"
      pr.merged = true
      return { merged: true, sha }
    } catch (error) {
      return { merged: false, message: (error as Error).message }
    }
  }

  /** All open and closed PRs for assertions. */
  pulls(owner: string, name: string): Array<PullRequestRef & { merged?: boolean }> {
    const record = this.repos.get(this.key(owner, name))!
    return [...record.pulls.values()].map((p) => ({ ...p }))
  }

  /** Read a file from a branch/ref of the bare repo. */
  readFile(owner: string, name: string, ref: string, relPath: string): Buffer {
    const record = this.repos.get(this.key(owner, name))!
    return execFileSync("git", ["--git-dir", record.bareDir, "show", `${ref}:${relPath}`], {
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      stdio: ["ignore", "pipe", "pipe"],
    })
  }

  branchTree(owner: string, name: string, ref: string): string[] {
    const record = this.repos.get(this.key(owner, name))!
    const out = execFileSync("git", ["--git-dir", record.bareDir, "ls-tree", "-r", "--name-only", ref], {
      encoding: "utf8",
      env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
    })
    return out.split(/\r?\n/).filter(Boolean)
  }
}
