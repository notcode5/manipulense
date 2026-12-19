import type { AnalysisResult } from "./analysis";

export const HISTORY_KEY = "manipulens.history.v1";

export type HistoryItem = {
  id: string;
  at: number;
  kind?: "text" | "url";
  source?: string;
  preview: string;
  score: number;
  techniques: string[];
  result: AnalysisResult;
};

function isAnalysisResult(value: unknown): value is AnalysisResult {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Partial<AnalysisResult>;
  return (
    typeof result.score === "number" &&
    Number.isFinite(result.score) &&
    typeof result.summary === "string" &&
    typeof result.text === "string" &&
    Array.isArray(result.findings) &&
    result.findings.every(
      (finding) =>
        typeof finding.technique === "string" &&
        typeof finding.quote === "string" &&
        typeof finding.explanation === "string",
    )
  );
}

export function normalizeHistory(value: unknown): HistoryItem[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (typeof item !== "object" || item === null) return [];
    const record = item as Partial<HistoryItem>;
    if (
      typeof record.id !== "string" ||
      typeof record.at !== "number" ||
      !Number.isFinite(record.at) ||
      !isAnalysisResult(record.result)
    ) {
      return [];
    }
    const result = record.result;
    return [
      {
        id: record.id,
        at: record.at,
        ...(record.kind === "text" || record.kind === "url" ? { kind: record.kind } : {}),
        ...(typeof record.source === "string" ? { source: record.source } : {}),
        preview: result.text.slice(0, 100),
        score: result.score,
        techniques: result.findings.map((finding) => finding.technique),
        result,
      },
    ];
  });
}

export function loadHistory(): HistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? normalizeHistory(JSON.parse(raw) as unknown).sort((a, b) => b.at - a.at) : [];
  } catch {
    return [];
  }
}

export function saveHistory(items: HistoryItem[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    /* storage unavailable */
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* storage unavailable */
  }
}

export function randomId() {
  return Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6);
}

/** Encode a report into a URL-safe payload so any recipient can open it. */
export function encodeReport(result: AnalysisResult): string {
  const json = JSON.stringify(result);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeReport(payload: string): AnalysisResult | null {
  try {
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as AnalysisResult;
  } catch {
    return null;
  }
}

export function levelOf(score: number): "low" | "moderate" | "high" | "extreme" {
  if (score >= 80) return "extreme";
  if (score >= 60) return "high";
  if (score >= 35) return "moderate";
  return "low";
}
