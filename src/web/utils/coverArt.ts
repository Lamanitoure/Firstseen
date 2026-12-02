import archiveDossierBackdrop from "../../assets/images/archive_dossier_backdrop_1796034049297.jpg";
import coverJerusalema from "../../assets/images/cover_jerusalema_1796034048375.jpg";
import coverRenegade from "../../assets/images/cover_renegade_1796034049147.jpg";
import coverSirenBeat from "../../assets/images/cover_siren_beat_1796034048160.jpg";

const TREND_COVER_MAP: Record<string, string> = {
  "jerusalema-dance-challenge": coverJerusalema,
  "laxed-siren-beat": coverSirenBeat,
  "renegade-dance": coverRenegade,
};

export function getHeroArchiveBackdrop(): string {
  return archiveDossierBackdrop;
}

export function resolveTrendCoverUrl(
  trendId: string,
  fallbackThumbnailUrl?: string | null
): string {
  return fallbackThumbnailUrl ?? TREND_COVER_MAP[trendId] ?? archiveDossierBackdrop;
}
