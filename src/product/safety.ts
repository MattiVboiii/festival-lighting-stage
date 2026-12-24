import { SAFETY_ACK_STORAGE_KEY } from "@/product/info";

const listeners = new Set<() => void>();

function emitSafetyChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeSafetyNotice(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function hasAcknowledgedSafetyNotice(): boolean {
  if (typeof window === "undefined") {
    return true;
  }

  try {
    return window.localStorage.getItem(SAFETY_ACK_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function acknowledgeSafetyNotice(): void {
  try {
    window.localStorage.setItem(SAFETY_ACK_STORAGE_KEY, "1");
  } catch {
    // Private browsing can block storage; the notice can be shown again later.
  }
  emitSafetyChange();
}
