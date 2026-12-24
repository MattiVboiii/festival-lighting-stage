export class StorageError extends Error {
  readonly code: "not-found" | "corrupt" | "unsupported" | "unavailable" | "write-failed";

  constructor(
    code: StorageError["code"],
    message: string,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "StorageError";
    this.code = code;
  }
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return "An unexpected storage error occurred.";
}
