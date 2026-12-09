/**
 * The landing page keeps the chosen file in memory only.
 * After sign-up and checkout the user continues with the same file, no re-upload.
 */
let pendingFile: File | null = null;
let pendingMeta: { duration: number; width: number; height: number } | null = null;

export function setPendingVideo(file: File, meta: { duration: number; width: number; height: number }): void {
  pendingFile = file;
  pendingMeta = meta;
  try {
    sessionStorage.setItem("pendingVideoName", file.name);
  } catch {
    // private mode: ignore
  }
}

export function getPendingVideo(): { file: File; meta: { duration: number; width: number; height: number } } | null {
  if (!pendingFile || !pendingMeta) return null;
  return { file: pendingFile, meta: pendingMeta };
}

export function clearPendingVideo(): void {
  pendingFile = null;
  pendingMeta = null;
  try {
    sessionStorage.removeItem("pendingVideoName");
  } catch {
    // ignore
  }
}

export function pendingVideoName(): string | null {
  try {
    return sessionStorage.getItem("pendingVideoName");
  } catch {
    return null;
  }
}
