import type { IndexEntry, IndexPreviewSlide } from "../../core/export";

export function wrapSlideIndex(
  current: number,
  delta: number,
  total: number
): number {
  if (total <= 0) return 0;
  return (((current + delta) % total) + total) % total;
}

export function isYouTubeLetterboxedThumb(
  url: string | null | undefined
): boolean {
  return Boolean(
    url && url.includes("i.ytimg.com/") && url.includes("hqdefault")
  );
}

export function selectCarouselSlideUrl(
  slideIndex: number,
  thumbnailUrl: string | null | undefined,
  coverArtUrl: string,
  failed: boolean
): string {
  if (failed || slideIndex === 0 || !thumbnailUrl) {
    return coverArtUrl;
  }
  return thumbnailUrl;
}

export function findSlideIndexForCountry(
  slides: ReadonlyArray<{ country: string | null }>,
  countryCode: string
): number {
  const target = countryCode.trim().toUpperCase();
  if (!target) return -1;
  return slides.findIndex(
    (s) => s.country?.trim().toUpperCase() === target
  );
}

export function normalizeTrendPreviewSlides(
  trend: Pick<
    IndexEntry,
    | "first_date"
    | "first_country"
    | "platforms"
    | "names"
    | "thumbnail_url"
    | "preview_slides"
  >
): IndexPreviewSlide[] {
  if (trend.preview_slides && trend.preview_slides.length > 0) {
    return trend.preview_slides;
  }
  return [
    {
      step_id: "c1",
      published: trend.first_date ?? "",
      country: trend.first_country,
      platform: trend.platforms[0] ?? "",
      title: trend.names,
      thumbnail_url: trend.thumbnail_url,
    },
  ];
}
