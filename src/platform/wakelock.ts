// Phones dim and lock mid-round otherwise. The browser drops the lock whenever the page
// is hidden, so "wanted" is tracked separately and the lock is re-requested on return.

export type WakeLockStatus = "off" | "on" | "unsupported" | "blocked";

export function createWakeLock(onChange: (status: WakeLockStatus) => void) {
  let sentinel: WakeLockSentinel | null = null;
  let wanted = false;

  async function acquire(): Promise<void> {
    if (!("wakeLock" in navigator)) {
      wanted = false;
      onChange("unsupported");
      return;
    }
    try {
      sentinel = await navigator.wakeLock.request("screen");
      sentinel.addEventListener("release", () => {
        sentinel = null;
        if (!wanted) onChange("off");
      });
      onChange("on");
    } catch {
      // Embedded frames and battery saver modes refuse the request; the UI tells the coach.
      wanted = false;
      onChange("blocked");
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (wanted && document.visibilityState === "visible" && !sentinel) void acquire();
  });

  return {
    get wanted() {
      return wanted;
    },
    async enable() {
      wanted = true;
      await acquire();
    },
    async disable() {
      wanted = false;
      await sentinel?.release().catch(() => undefined);
      sentinel = null;
      onChange("off");
    },
  };
}
