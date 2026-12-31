export type SyncErrorCode =
  | "NOT_CONFIGURED"
  | "ALREADY_CONFIGURED"
  | "NOT_AUTHORIZED"
  | "REPO_NOT_FOUND"
  | "REPO_EXISTS"
  | "REPO_MISMATCH"
  | "VAULT_LOCKED"
  | "VAULT_BAD_PASSPHRASE"
  | "VAULT_NOT_FOUND"
  | "VAULT_EXISTS"
  | "CONFIG_PARSE_ERROR"
  | "CONFLICT"
  | "SECRET_SCAN_BLOCKED"
  | "CONFIRMATION_REQUIRED"
  | "GIT_ERROR"
  | "GITHUB_ERROR"
  | "LOCKED"
  | "BAD_INPUT"

export class SyncError extends Error {
  readonly code: SyncErrorCode
  readonly details?: unknown

  constructor(code: SyncErrorCode, message: string, details?: unknown) {
    super(message)
    this.name = "SyncError"
    this.code = code
    this.details = details
  }
}

export class VaultError extends SyncError {
  constructor(code: SyncErrorCode, message: string, details?: unknown) {
    super(code, message, details)
    this.name = "VaultError"
  }
}

export function isSyncError(error: unknown): error is SyncError {
  return error instanceof SyncError
}

/** Hide likely secrets from error messages before they reach logs or UI. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(gh[pousr]_[A-Za-z0-9]{10,})\b/g, "[redacted-github-token]")
    .replace(/\b(github_pat_[A-Za-z0-9_]{10,})\b/g, "[redacted-github-token]")
    .replace(/\b(sk-[A-Za-z0-9_-]{8,})\b/g, "[redacted-api-key]")
    .replace(/\b(AKIA[0-9A-Z]{12,})\b/g, "[redacted-aws-key]")
    .replace(/\b(eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,})\b/g, "[redacted-jwt]")
    .replace(/(Authorization:\s*(?:Bearer|token|Basic)\s+)\S+/gi, "$1[redacted]")
}
