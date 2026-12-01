import type { IndexEntry } from "../../../core/export";
import type { ArchiveMotifSuggestion } from "./draftTypes";

export function collectArchiveMotifs(trends: IndexEntry[]): ArchiveMotifSuggestion[] {
  const counts = new Map<string, number>();
  for (const trend of trends) {
    if (trend.fixture) continue;
    for (const raw of trend.motifs) {
      const id = raw.trim();
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return Array.from(counts.entries())
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.id.localeCompare(b.id)));
}

export function parseMotifsCsv(motifsRaw: string): string[] {
  return motifsRaw.split(",").map((item) => item.trim()).filter(Boolean);
}

export function toggleMotifInCsv(motifsRaw: string, motifId: string): string {
  const target = motifId.trim();
  if (!target) return motifsRaw;
  const current = parseMotifsCsv(motifsRaw);
  return (current.includes(target)
    ? current.filter((item) => item !== target)
    : [...current, target]
  ).join(", ");
}
