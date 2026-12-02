import type { MediaPreviewSuggestion } from "../../../submissions/types";
import type { ContentDraft } from "./draftTypes";

const MANUAL_ONLY_PLATFORMS = new Set([
  "instagram",
  "facebook",
  "threads",
  "x",
  "snapchat",
  "discord",
  "linkedin",
]);

export function isManualOnlyVisualPlatform(
  platformId: string,
  preview?: MediaPreviewSuggestion | null
): boolean {
  if (preview) {
    return preview.support === "manual_only";
  }
  return MANUAL_ONLY_PLATFORMS.has(platformId);
}

/**
 * Extracts a clean account handle token from an oEmbed or API author label.
 * Multi-word display names are left untouched so we do not invent invalid handles.
 */
export function extractHandleFromAuthorName(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }
  const normalized = trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
  return normalized.length > 1 ? normalized : null;
}

/**
 * Non-destructively prefills empty media thumbnail and handle fields from a
 * resolved public preview suggestion. Existing user edits are never overwritten.
 */
export function applyMediaPreviewToStep(
  step: ContentDraft,
  preview: MediaPreviewSuggestion
): ContentDraft {
  if (!preview.thumbnailUrl || preview.support === "manual_only") {
    return step;
  }

  let next = step;
  if (!step.mediaPlatformThumbnailUrl.trim()) {
    next = {
      ...next,
      mediaPlatformThumbnailUrl: preview.thumbnailUrl,
      mediaType: step.mediaType === "none" ? "embed" : step.mediaType,
    };
  }

  if (!step.account.trim()) {
    const handle = extractHandleFromAuthorName(preview.authorName);
    if (handle) {
      next = next === step ? { ...next, account: handle } : { ...next, account: handle };
    }
  }

  return next;
}

/**
 * Clears an auto-filled platform thumbnail when the contributor edits the URL,
 * preserving any manually entered custom thumbnail or illustration URL.
 */
export function clearStaleAutoThumbnail(
  step: ContentDraft,
  previousAutoThumbUrl: string | null | undefined
): ContentDraft {
  const prevThumb = previousAutoThumbUrl?.trim();
  if (!prevThumb) return step;
  if (step.mediaPlatformThumbnailUrl.trim() !== prevThumb) {
    return step;
  }

  const hasOtherMedia = Boolean(
    step.mediaVideoUrl.trim() ||
      step.mediaEmbedUrl.trim() ||
      step.mediaIllustrationUrl.trim() ||
      step.mediaDurationSec.trim()
  );

  return {
    ...step,
    mediaPlatformThumbnailUrl: "",
    mediaType: !hasOtherMedia && step.mediaType === "embed" ? "none" : step.mediaType,
  };
}

/**
 * Updates a step's manual visual URL while keeping mediaType and visual.preferred
 * consistent with MediaSchema and draft serialization.
 */
export function applyManualVisualUrl(
  step: ContentDraft,
  field: "platform_thumbnail" | "illustration",
  rawUrl: string
): ContentDraft {
  const nextPlatformThumb =
    field === "platform_thumbnail" ? rawUrl : step.mediaPlatformThumbnailUrl;
  const nextIllustration =
    field === "illustration" ? rawUrl : step.mediaIllustrationUrl;

  const hasAnyVisual = Boolean(
    nextPlatformThumb.trim() || nextIllustration.trim()
  );
  const hasOtherMedia = Boolean(
    step.mediaVideoUrl.trim() ||
      step.mediaEmbedUrl.trim() ||
      step.mediaDurationSec.trim()
  );

  let nextMediaType = step.mediaType;
  if (hasAnyVisual && step.mediaType === "none") {
    nextMediaType =
      nextIllustration.trim() && !nextPlatformThumb.trim() ? "image" : "embed";
  } else if (
    !hasAnyVisual &&
    !hasOtherMedia &&
    (step.mediaType === "image" || step.mediaType === "embed")
  ) {
    nextMediaType = "none";
  }

  let nextPreferred = step.mediaVisualPreference;
  if (field === "illustration") {
    if (rawUrl.trim() && !nextPlatformThumb.trim()) {
      nextPreferred = "illustration";
    } else if (!rawUrl.trim() && nextPreferred === "illustration") {
      nextPreferred = "platform_thumbnail";
    }
  }

  return {
    ...step,
    mediaPlatformThumbnailUrl: nextPlatformThumb,
    mediaIllustrationUrl: nextIllustration,
    mediaType: nextMediaType,
    mediaVisualPreference: nextPreferred,
  };
}
