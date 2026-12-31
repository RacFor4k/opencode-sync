import { SyncError, redactSecrets } from "./errors.js"
import type { CreatePullRequestInput, Forge, MergeResult, PullRequestRef, RepoRef, Viewer, Visibility } from "./forge.js"

const API_BASE = "https://api.github.com"

interface GitHubRepo {
  name: string
  full_name: string
  private: boolean
  default_branch: string
  clone_url: string
  html_url: string
  description?: string | null
  topics?: string[]
  owner: { login: string }
  updated_at?: string
}

interface GitHubPull {
  number: number
  html_url: string
  state: "open" | "closed"
  merged?: boolean
  title?: string
  body?: string | null
  head: { ref: string }
}

interface GitHubUser {
  login: string
  id: number
  name?: string | null
  email?: string | null
}

export class GitHubForge implements Forge {
  readonly gitAuth: { username: string; password: string }

  constructor(private readonly token: string) {
    if (!token) throw new SyncError("NOT_AUTHORIZED", "A GitHub token is required")
    this.gitAuth = { username: "x-access-token", password: token }
  }

  private async request<T>(method: string, endpoint: string, body?: unknown, allow404 = false): Promise<T> {
    let response: Response
    try {
      response = await fetch(`${API_BASE}${endpoint}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.token}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "opencode-sync",
          ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
    } catch (error) {
      throw new SyncError("GITHUB_ERROR", `Could not reach GitHub: ${redactSecrets((error as Error).message)}`)
    }
    if (allow404 && response.status === 404) return undefined as T
    if (!response.ok) {
      let detail = ""
      try {
        const parsed = (await response.json()) as { message?: string; errors?: Array<{ message?: string }> }
        detail = parsed.message ?? ""
        if (parsed.errors?.length) detail += ` (${parsed.errors.map((e) => e.message).join("; ")})`
      } catch {
        detail = await response.text().catch(() => "")
      }
      const hint =
        response.status === 401
          ? "GitHub rejected the token. Set GITHUB_TOKEN, run `gh auth login`, or connect GitHub in OpenCode."
          : response.status === 403
            ? "GitHub denied the request. Check token scopes (repo) and rate limits."
            : ""
      throw new SyncError(
        "GITHUB_ERROR",
        redactSecrets(`GitHub API ${method} ${endpoint} failed (${response.status}): ${detail || response.statusText}${hint ? ` — ${hint}` : ""}`),
      )
    }
    if (response.status === 204) return undefined as T
    return (await response.json()) as T
  }

  private mapRepo(repo: GitHubRepo): RepoRef {
    return {
      owner: repo.owner.login,
      name: repo.name,
      visibility: repo.private ? "private" : "public",
      defaultBranch: repo.default_branch || "main",
      cloneUrl: repo.clone_url,
      htmlUrl: repo.html_url,
      description: repo.description ?? undefined,
      topics: repo.topics ?? [],
      updatedAt: repo.updated_at,
    }
  }

  private mapPull(pull: GitHubPull, branch: string): PullRequestRef {
    return {
      number: pull.number,
      url: pull.html_url,
      state: pull.merged ? "merged" : pull.state === "open" ? "open" : "closed",
      branch: pull.head?.ref ?? branch,
      title: pull.title,
      body: pull.body ?? undefined,
    }
  }

  async getViewer(): Promise<Viewer> {
    const user = await this.request<GitHubUser>("GET", "/user")
    return {
      login: user.login,
      name: user.name ?? undefined,
      // Privacy-friendly noreply address tied to the GitHub account.
      email: user.email || `${user.id}+${user.login}@users.noreply.github.com`,
    }
  }

  async findRepo(owner: string, name: string): Promise<RepoRef | undefined> {
    const repo = await this.request<GitHubRepo>("GET", `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, undefined, true)
    return repo ? this.mapRepo(repo) : undefined
  }

  async listRepos(): Promise<RepoRef[]> {
    const out: RepoRef[] = []
    for (let page = 1; page <= 5; page++) {
      const batch = await this.request<GitHubRepo[]>(
        "GET",
        `/user/repos?per_page=100&page=${page}&affiliation=owner,organization_member&sort=updated`,
      )
      for (const repo of batch) out.push(this.mapRepo(repo))
      if (batch.length < 100) break
    }
    return out
  }

  async createRepo(input: { owner?: string; name: string; visibility: Visibility; description?: string }): Promise<RepoRef> {
    const viewer = await this.getViewer()
    const owner = input.owner || viewer.login
    const payload = {
      name: input.name,
      private: input.visibility === "private",
      description: input.description ?? "My OpenCode configuration, synced with opencode-sync",
      auto_init: true,
      has_wiki: false,
    }
    const endpoint = owner === viewer.login ? "/user/repos" : `/orgs/${encodeURIComponent(owner)}/repos`
    const repo = await this.request<GitHubRepo>("POST", endpoint, payload)
    return this.mapRepo(repo)
  }

  async addTopic(repo: RepoRef, topic: string): Promise<void> {
    try {
      const current = await this.request<{ names?: string[] }>(
        "GET",
        `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/topics`,
        undefined,
        true,
      )
      const names = new Set(current?.names ?? repo.topics ?? [])
      if (names.has(topic)) return
      names.add(topic)
      await this.request("PUT", `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/topics`, {
        names: [...names].slice(0, 20),
      })
      repo.topics = [...names]
    } catch {
      // Topics are a discovery nicety; never fail setup because of them.
    }
  }

  async getOpenPullRequest(repo: RepoRef, branch: string): Promise<PullRequestRef | undefined> {
    const head = `${repo.owner}:${branch}`
    const list = await this.request<GitHubPull[]>(
      "GET",
      `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/pulls?state=open&head=${encodeURIComponent(head)}&base=${encodeURIComponent(repo.defaultBranch)}`,
    )
    return list.length > 0 ? this.mapPull(list[0]!, branch) : undefined
  }

  async createPullRequest(repo: RepoRef, input: CreatePullRequestInput): Promise<PullRequestRef> {
    const pull = await this.request<GitHubPull>(
      "POST",
      `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/pulls`,
      { title: input.title, body: input.body, head: input.branch, base: input.base ?? repo.defaultBranch },
    )
    return this.mapPull(pull, input.branch)
  }

  async updatePullRequest(repo: RepoRef, number: number, input: { title?: string; body?: string }): Promise<PullRequestRef> {
    const pull = await this.request<GitHubPull>(
      "PATCH",
      `/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/pulls/${number}`,
      input,
    )
    return this.mapPull(pull, pull.head?.ref ?? "")
  }

  async mergePullRequest(repo: RepoRef, number: number, method: "squash" | "merge" = "squash"): Promise<MergeResult> {
    let response: Response
    try {
      response = await fetch(
        `${API_BASE}/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.name)}/pulls/${number}/merge`,
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${this.token}`,
            Accept: "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "opencode-sync",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ merge_method: method }),
        },
      )
    } catch (error) {
      throw new SyncError("GITHUB_ERROR", `Could not reach GitHub: ${redactSecrets((error as Error).message)}`)
    }
    if (response.ok) {
      const data = (await response.json()) as { merged?: boolean; sha?: string; message?: string }
      return { merged: data.merged !== false, sha: data.sha, message: data.message }
    }
    if (response.status === 405 || response.status === 409) {
      let message = "Pull request is not mergeable yet"
      try {
        const parsed = (await response.json()) as { message?: string }
        message = parsed.message ?? message
      } catch {
        // ignore
      }
      return { merged: false, message }
    }
    throw new SyncError("GITHUB_ERROR", `GitHub API merge failed (${response.status})`)
  }
}

export async function resolveGithubToken(env: NodeJS.ProcessEnv = process.env): Promise<string | undefined> {
  if (env.GITHUB_TOKEN) return env.GITHUB_TOKEN
  if (env.GH_TOKEN) return env.GH_TOKEN
  // Fall back to an existing gh CLI login when available.
  try {
    const { spawn } = await import("node:child_process")
    const token = await new Promise<string | undefined>((resolve) => {
      const child = spawn("gh", ["auth", "token"], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] })
      let out = ""
      child.stdout.on("data", (d: Buffer) => (out += d.toString("utf8")))
      child.on("error", () => resolve(undefined))
      child.on("close", (code) => resolve(code === 0 ? out.trim() || undefined : undefined))
    })
    return token
  } catch {
    return undefined
  }
}
