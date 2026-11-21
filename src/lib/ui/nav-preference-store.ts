/** Local (per-browser) UI preference store for the compact top navigation. Not persisted in the database. */
const STORAGE_KEY = "rc:nav-compact";
const listeners = new Set<() => void>();

export function subscribeNavCompact(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function getNavCompact(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function getNavCompactServer(): boolean {
  return false;
}

export function setNavCompact(value: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    // storage unavailable: preference simply does not persist
  }
  listeners.forEach((listener) => listener());
}
