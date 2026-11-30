import MiniSearch from "minisearch";
import type { IndexEntry } from "../../../core/export";
import { normalizeUrl } from "../../../core/normalize";
import type { PlatformConfig } from "../../../schema/config.schema";

export interface ArchiveFilterCriteria {
  query: string;
  kind: string;
  platform: string;
  country: string;
  certainty: string;
  conflictsOnly: boolean;
}

export function getPublicTrends(trends: IndexEntry[]): IndexEntry[] {
  return trends.filter((entry) => !entry.fixture);
}

export function collectAvailableCountries(trends: IndexEntry[]): string[] {
  const codes = new Set<string>();
  for (const item of trends) {
    for (const c of item.countries) {
      codes.add(c);
    }
  }
  return Array.from(codes).sort();
}

export function collectAvailablePlatforms(trends: IndexEntry[]): string[] {
  const ids = new Set<string>();
  for (const item of trends) {
    for (const p of item.platforms) {
      if (p) ids.add(p);
    }
  }
  return Array.from(ids).sort();
}

export function buildArchiveSearchEngine(trends: IndexEntry[]): MiniSearch<{
  id: string;
  namesText: string;
  aliasesText: string;
  creatorsText: string;
  summaryText: string;
  motifsText: string;
}> {
  const ms = new MiniSearch<{
    id: string;
    namesText: string;
    aliasesText: string;
    creatorsText: string;
    summaryText: string;
    motifsText: string;
  }>({
    fields: ["namesText", "aliasesText", "creatorsText", "summaryText", "motifsText"],
    storeFields: ["id"],
    searchOptions: {
      prefix: true,
      fuzzy: 0.2,
      boost: { namesText: 3, aliasesText: 2, creatorsText: 1.5 },
    },
  });

  ms.addAll(
    trends.map((item) => ({
      id: item.id,
      namesText: Object.values(item.names).join(" "),
      aliasesText: item.aliases.join(" "),
      creatorsText: item.creators.map((c) => c.display).join(" "),
      summaryText: Object.values(item.summary).join(" "),
      motifsText: item.motifs.join(" "),
    }))
  );

  return ms;
}

export function filterArchiveTrends(
  trends: IndexEntry[],
  urlLookup: Record<string, string>,
  platforms: PlatformConfig[],
  searchEngine: MiniSearch,
  criteria: ArchiveFilterCriteria
): IndexEntry[] {
  const trimmed = criteria.query.trim();
  let matchingIds: Set<string> | null = null;

  if (trimmed) {
    const canonical = normalizeUrl(trimmed, platforms);
    const looksLikeUrl =
      /^https?:\/\//i.test(trimmed) ||
      (canonical !== null && trimmed.includes("/") && !/\s/.test(trimmed));

    if (canonical && urlLookup[canonical]) {
      matchingIds = new Set([urlLookup[canonical]]);
    } else if (looksLikeUrl) {
      matchingIds = new Set<string>();
    } else {
      const lower = trimmed.toLowerCase();
      const directMatches = trends
        .filter(
          (tr) =>
            tr.id.toLowerCase().includes(lower) ||
            Object.values(tr.names).some((n) => n.toLowerCase().includes(lower)) ||
            tr.aliases.some((a) => a.toLowerCase().includes(lower)) ||
            tr.creators.some((c) => c.display.toLowerCase().includes(lower))
        )
        .map((tr) => tr.id);
      const fuzzyHits = searchEngine.search(trimmed).map((hit) => String(hit.id));
      matchingIds = new Set([...directMatches, ...fuzzyHits]);
    }
  }

  return trends.filter((item) => {
    if (matchingIds && !matchingIds.has(item.id)) return false;
    if (criteria.kind !== "all" && item.kind !== criteria.kind) return false;
    if (criteria.platform !== "all" && !item.platforms.includes(criteria.platform)) {
      return false;
    }
    if (criteria.country !== "all" && !item.countries.includes(criteria.country)) {
      return false;
    }
    if (criteria.certainty !== "all" && !item.certainties.includes(criteria.certainty)) {
      return false;
    }
    if (criteria.conflictsOnly && !item.has_conflict) return false;
    return true;
  });
}
