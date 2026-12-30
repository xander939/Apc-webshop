const KEY = "apc-preview-inbox-v1";

export type PreviewRecord = {
  kind: string;
  at: string;
  payload: unknown;
};

/** Local preview inbox. A real provider replaces this write, not the form UI. */
export function recordPreview(kind: string, payload: unknown) {
  const next: PreviewRecord = { kind, at: new Date().toISOString(), payload };
  try {
    const current = JSON.parse(localStorage.getItem(KEY) || "[]") as PreviewRecord[];
    const list = Array.isArray(current) ? current : [];
    list.push(next);
    localStorage.setItem(KEY, JSON.stringify(list.slice(-50)));
  } catch {
    localStorage.setItem(KEY, JSON.stringify([next]));
  }
}
