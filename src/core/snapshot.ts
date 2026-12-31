import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { SyncError } from "./errors.js"

/** In-memory repo snapshot: POSIX relative path -> raw bytes. */
export type Snapshot = Map<string, Buffer>

export interface FileDiff {
  path: string
  kind: "added" | "removed" | "changed"
}

const SKIP_NAMES = new Set([".git", "node_modules", ".DS_Store", "Thumbs.db"])
const MAX_FILE_BYTES = 5 * 1024 * 1024

export function normalizeRelPath(rel: string): string {
  const posix = rel.replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+/g, "/")
  return posix
}

/** Reject absolute paths, traversal and empty segments coming from a repo. */
export function assertSafeRelPath(rel: string): string {
  const normalized = normalizeRelPath(rel)
  if (!normalized || normalized.startsWith("/") || /^[A-Za-z]:/.test(normalized)) {
    throw new SyncError("BAD_INPUT", `Unsafe path in sync repository: ${rel}`)
  }
  const parts = normalized.split("/")
  if (parts.some((p) => p === "" || p === "." || p === "..")) {
    throw new SyncError("BAD_INPUT", `Unsafe path in sync repository: ${rel}`)
  }
  return normalized
}

export function snapshotFromMap(files: Record<string, string | Buffer>): Snapshot {
  const out: Snapshot = new Map()
  for (const [rel, content] of Object.entries(files)) {
    const safe = assertSafeRelPath(rel)
    out.set(safe, Buffer.isBuffer(content) ? Buffer.from(content) : Buffer.from(content, "utf8"))
  }
  return out
}

export function snapshotToMap(snapshot: Snapshot): Record<string, Buffer> {
  const out: Record<string, Buffer> = {}
  for (const [rel, content] of [...snapshot.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    out[rel] = content
  }
  return out
}

export function getText(snapshot: Snapshot, rel: string): string | undefined {
  const buf = snapshot.get(rel)
  return buf ? buf.toString("utf8") : undefined
}

export function setText(snapshot: Snapshot, rel: string, text: string): void {
  snapshot.set(assertSafeRelPath(rel), Buffer.from(text, "utf8"))
}

export function cloneSnapshot(snapshot: Snapshot): Snapshot {
  const out: Snapshot = new Map()
  for (const [rel, buf] of snapshot) out.set(rel, Buffer.from(buf))
  return out
}

export function snapshotsEqual(a: Snapshot, b: Snapshot): boolean {
  if (a.size !== b.size) return false
  for (const [rel, buf] of a) {
    const other = b.get(rel)
    if (!other || !buf.equals(other)) return false
  }
  return true
}

export function diffSnapshots(base: Snapshot, next: Snapshot): FileDiff[] {
  const paths = new Set<string>([...base.keys(), ...next.keys()])
  const out: FileDiff[] = []
  for (const rel of [...paths].sort()) {
    const b = base.get(rel)
    const n = next.get(rel)
    if (!b && n) out.push({ path: rel, kind: "added" })
    else if (b && !n) out.push({ path: rel, kind: "removed" })
    else if (b && n && !b.equals(n)) out.push({ path: rel, kind: "changed" })
  }
  return out
}

export function snapshotHash(snapshot: Snapshot): string {
  const hash = createHash("sha256")
  for (const [rel, buf] of [...snapshot.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    hash.update(rel)
    hash.update("\0")
    hash.update(buf)
    hash.update("\0")
  }
  return hash.digest("hex")
}

export interface WalkOptions {
  skipNames?: ReadonlySet<string>
  maxFileBytes?: number
  onSkip?: (rel: string, reason: string) => void
}

/** Read every regular file under root into a snapshot using POSIX relative paths. */
export function readDirectorySnapshot(root: string, options: WalkOptions = {}): Snapshot {
  const out: Snapshot = new Map()
  if (!fs.existsSync(root)) return out
  const skip = options.skipNames ?? SKIP_NAMES
  const maxBytes = options.maxFileBytes ?? MAX_FILE_BYTES

  const walk = (dir: string, relDir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (skip.has(entry.name)) continue
      if (entry.name.startsWith(".") && entry.name !== ".gitignore") continue
      const abs = path.join(dir, entry.name)
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name
      if (entry.isSymbolicLink()) {
        options.onSkip?.(rel, "symlink")
        continue
      }
      if (entry.isDirectory()) {
        walk(abs, rel)
        continue
      }
      if (!entry.isFile()) continue
      const stat = fs.statSync(abs)
      if (stat.size > maxBytes) {
        options.onSkip?.(rel, `larger than ${maxBytes} bytes`)
        continue
      }
      out.set(normalizeRelPath(rel), fs.readFileSync(abs))
    }
  }
  walk(root, "")
  return out
}

/** Write a snapshot into a directory, replacing only the files listed in `previous` when removing. */
export function writeSnapshotToDirectory(snapshot: Snapshot, root: string): void {
  fs.mkdirSync(root, { recursive: true })
  for (const entry of fs.readdirSync(root)) {
    if (entry === ".git") continue
    fs.rmSync(path.join(root, entry), { recursive: true, force: true })
  }
  for (const [rel, buf] of snapshot) {
    const safe = assertSafeRelPath(rel)
    const abs = path.join(root, ...safe.split("/"))
    fs.mkdirSync(path.dirname(abs), { recursive: true })
    fs.writeFileSync(abs, buf)
  }
}

export function atomicWriteFile(absPath: string, data: string | Buffer, mode?: number): void {
  fs.mkdirSync(path.dirname(absPath), { recursive: true })
  const tmp = `${absPath}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, data, mode === undefined ? undefined : { mode })
  fs.renameSync(tmp, absPath)
  if (mode !== undefined) {
    try {
      fs.chmodSync(absPath, mode)
    } catch {
      // best effort on platforms without POSIX permissions
    }
  }
}

export function removeEmptyDirs(root: string, startDir: string): void {
  let dir = startDir
  while (dir.startsWith(root) && dir !== root) {
    try {
      if (fs.readdirSync(dir).length === 0) fs.rmdirSync(dir)
      else break
    } catch {
      break
    }
    dir = path.dirname(dir)
  }
}
