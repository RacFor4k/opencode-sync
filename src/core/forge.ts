import type { GitAuth } from "./git.js"

export type Visibility = "private" | "public"

export interface Viewer {
  login: string
  name?: string
  email: string
}

export interface RepoRef {
  owner: string
  name: string
  visibility: Visibility
  defaultBranch: string
  cloneUrl: string
  htmlUrl: string
  description?: string
  topics?: string[]
  updatedAt?: string
}

export interface PullRequestRef {
  number: number
  url: string
  state: "open" | "merged" | "closed"
  branch: string
  title?: string
  body?: string
}

export interface CreatePullRequestInput {
  branch: string
  base?: string
  title: string
  body: string
}

export interface MergeResult {
  merged: boolean
  sha?: string
  message?: string
}

/** Forge abstraction: the engine only needs repo metadata, PRs and git transport auth. */
export interface Forge {
  /** HTTPS auth for git push/fetch; absent for local test remotes. */
  readonly gitAuth?: GitAuth
  getViewer(): Promise<Viewer>
  findRepo(owner: string, name: string): Promise<RepoRef | undefined>
  /** Repos owned by the viewer (or accessible to them), used for discovery. */
  listRepos(): Promise<RepoRef[]>
  createRepo(input: { owner?: string; name: string; visibility: Visibility; description?: string }): Promise<RepoRef>
  addTopic(repo: RepoRef, topic: string): Promise<void>
  getOpenPullRequest(repo: RepoRef, branch: string): Promise<PullRequestRef | undefined>
  createPullRequest(repo: RepoRef, input: CreatePullRequestInput): Promise<PullRequestRef>
  updatePullRequest(repo: RepoRef, number: number, input: { title?: string; body?: string }): Promise<PullRequestRef>
  mergePullRequest(repo: RepoRef, number: number, method?: "squash" | "merge"): Promise<MergeResult>
}
