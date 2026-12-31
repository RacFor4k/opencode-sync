import fs from "node:fs"
import path from "node:path"
import { SyncError } from "./errors.js"

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export interface LockOptions {
  timeoutMs?: number
  staleMs?: number
  pollMs?: number
}

/** Cross-process file lock used to serialize sync operations per data directory. */
export async function withFileLock<T>(lockPath: string, fn: () => Promise<T>, options: LockOptions = {}): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 300_000
  const staleMs = options.staleMs ?? 10 * 60_000
  const pollMs = options.pollMs ?? 100
  fs.mkdirSync(path.dirname(lockPath), { recursive: true })
  const started = Date.now()
  let acquired = false

  while (!acquired) {
    try {
      const handle = fs.openSync(lockPath, "wx")
      fs.writeFileSync(handle, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }))
      fs.closeSync(handle)
      acquired = true
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code !== "EEXIST") throw error
      try {
        const stat = fs.statSync(lockPath)
        if (Date.now() - stat.mtimeMs > staleMs) {
          fs.rmSync(lockPath, { force: true })
          continue
        }
      } catch {
        continue
      }
      if (Date.now() - started > timeoutMs) {
        throw new SyncError("LOCKED", "Another opencode-sync operation is already running. Wait for it to finish and try again.")
      }
      await sleep(pollMs)
    }
  }

  try {
    return await fn()
  } finally {
    try {
      fs.rmSync(lockPath, { force: true })
    } catch {
      // ignore cleanup failure
    }
  }
}
