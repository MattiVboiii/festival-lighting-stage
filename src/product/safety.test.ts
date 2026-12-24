import { SAFETY_ACK_STORAGE_KEY } from "@/product/info";
import {
  acknowledgeSafetyNotice,
  hasAcknowledgedSafetyNotice,
} from "@/product/safety";
import { beforeEach, describe, expect, it } from "vitest";

describe("safety notice acknowledgment", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
        },
      },
    });
  });

  it("starts unacknowledged and stores the acknowledgment locally", () => {
    expect(hasAcknowledgedSafetyNotice()).toBe(false);
    acknowledgeSafetyNotice();
    expect(window.localStorage.getItem(SAFETY_ACK_STORAGE_KEY)).toBe("1");
    expect(hasAcknowledgedSafetyNotice()).toBe(true);
  });
});
