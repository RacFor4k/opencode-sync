import os from "node:os"
import path from "node:path"

export interface EnginePaths {
  /** Global OpenCode config directory, e.g. ~/.config/opencode */
  configDir: string
  /** Local plugin state (never synced), under the OpenCode data directory */
  dataDir: string
  /** Directory with materialized secret files referenced by {file:...} */
  secretsDir: string
}

function xdgConfigHome(): string {
  return process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config")
}

function xdgDataHome(): string {
  return process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share")
}

export function defaultConfigDir(): string {
  return process.env.OPENCODE_SYNC_CONFIG_DIR || path.join(xdgConfigHome(), "opencode")
}

export function defaultDataDir(): string {
  return process.env.OPENCODE_SYNC_DATA_DIR || path.join(xdgDataHome(), "opencode", "opencode-sync")
}

export function resolvePaths(overrides: Partial<EnginePaths> = {}): EnginePaths {
  const configDir = path.resolve(overrides.configDir ?? defaultConfigDir())
  return {
    configDir,
    dataDir: path.resolve(overrides.dataDir ?? defaultDataDir()),
    secretsDir: path.resolve(overrides.secretsDir ?? path.join(configDir, "secrets")),
  }
}

export const DEFAULT_REPO_NAME = "opencode-config"
export const SYNC_TOPIC = "opencode-sync"
export const DEFAULT_BRANCH = "main"

export function secretRef(slug: string): string {
  return `{file:~/.config/opencode/secrets/${slug}}`
}

export function deviceSlug(hostname: string): string {
  const cleaned = hostname
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24)
  return cleaned || "device"
}

export function branchForDevice(hostname: string, deviceId: string): string {
  return `sync/${deviceSlug(hostname)}-${deviceId.slice(0, 4)}`
}
