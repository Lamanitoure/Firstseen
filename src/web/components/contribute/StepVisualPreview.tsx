import React, { useState } from "react";
import { Image as ImageIcon, Info, Sparkles, X } from "lucide-react";
import { resolvePlatformThumbnailUrl } from "../../../core/normalize";
import type { PlatformConfig } from "../../../schema/config.schema";
import { t } from "../../i18n";
import {
  applyManualVisualUrl,
  isManualOnlyVisualPlatform,
} from "./draftMediaPreview";
import type { ContentDraft } from "./draftTypes";
import type { UrlCheckEntry } from "./useUrlChecker";

interface StepVisualPreviewProps {
  step: ContentDraft;
  platforms: PlatformConfig[];
  urlEntry: UrlCheckEntry | null;
  strings: Record<string, string>;
  onUpdateStep: (patch: Partial<ContentDraft>) => void;
}

export const StepVisualPreview: React.FC<StepVisualPreviewProps> = ({
  step,
  platforms,
  urlEntry,
  strings,
  onUpdateStep,
}) => {
  const [editorOpen, setEditorOpen] = useState(false);
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);

  const trimmedUrl = step.url.trim();
  const hasCandidateUrl = trimmedUrl.startsWith("https://");
  const templateThumb = resolvePlatformThumbnailUrl(
    trimmedUrl,
    step.platform,
    platforms
  );
  const preview =
    urlEntry?.state === "done" ? urlEntry.result.mediaPreview : undefined;

  const customIllustration = step.mediaIllustrationUrl.trim();
  const storedPlatformThumb = step.mediaPlatformThumbnailUrl.trim();
  const autoThumb = templateThumb ?? preview?.thumbnailUrl ?? null;

  const activeThumbUrl =
    step.mediaVisualPreference === "illustration" && customIllustration
      ? customIllustration
      : storedPlatformThumb || autoThumb || customIllustration || null;

  const hasVisibleSection =
    hasCandidateUrl || Boolean(storedPlatformThumb || customIllustration);
  if (!hasVisibleSection) {
    return null;
  }

  const isCustomActive = Boolean(
    customIllustration && activeThumbUrl === customIllustration
  );
  const isManualPlatform = isManualOnlyVisualPlatform(step.platform, preview);
  const imageBroken = Boolean(activeThumbUrl && failedImageUrl === activeThumbUrl);

  let sourceLabelKey = "contribute.visual_custom_label";
  if (!isCustomActive && templateThumb) {
    sourceLabelKey = "contribute.visual_auto_template";
  } else if (
    !isCustomActive &&
    (preview?.support === "oembed" || preview?.support === "api")
  ) {
    sourceLabelKey = "contribute.visual_auto_oembed";
  }

  const toggleLabelKey =
    activeThumbUrl || editorOpen
      ? editorOpen
        ? "contribute.visual_hide_cta"
        : "contribute.visual_edit_cta"
      : "contribute.visual_add_cta";

  return (
    <div className="mt-2.5 border border-hairline bg-surface px-3 py-2.5">
      {activeThumbUrl ? (
        <div className="flex flex-wrap items-start gap-3">
          {!imageBroken ? (
            <img
              src={activeThumbUrl}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailedImageUrl(activeThumbUrl)}
              className="h-16 w-28 shrink-0 border border-hairline bg-stage object-cover"
            />
          ) : (
            <div className="flex h-16 w-28 shrink-0 items-center justify-center border border-hairline bg-stage/10 px-2 text-center text-[11px] text-ink-muted">
              <span>{t(strings, "contribute.visual_preview_failed")}</span>
            </div>
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                <Sparkles className="h-3.5 w-3.5 text-lapis-ink" aria-hidden="true" />
                <span>{t(strings, sourceLabelKey)}</span>
              </span>
              <button
                type="button"
                aria-expanded={editorOpen}
                onClick={() => setEditorOpen((prev) => !prev)}
                className="cursor-pointer text-xs font-medium text-lapis-ink hover:underline"
              >
                {t(strings, toggleLabelKey)}
              </button>
            </div>

            {step.platform === "tiktok" && !isCustomActive && (
              <p className="text-xs leading-relaxed text-ink-muted">
                {t(strings, "contribute.visual_tiktok_expiry_hint")}
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs leading-relaxed text-ink-muted">
            {isManualPlatform ? (
              <Info className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            ) : (
              <ImageIcon className="h-3.5 w-3.5 shrink-0 text-ink-muted" aria-hidden="true" />
            )}
            <span>{t(strings, "contribute.visual_manual_only_hint")}</span>
          </p>
          <button
            type="button"
            aria-expanded={editorOpen}
            onClick={() => setEditorOpen((prev) => !prev)}
            className="cursor-pointer text-xs font-medium text-lapis-ink hover:underline"
          >
            {t(strings, toggleLabelKey)}
          </button>
        </div>
      )}

      {editorOpen && (
        <div className="mt-2.5 border-t border-hairline pt-2.5">
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 text-xs font-medium text-ink">
              {t(strings, "contribute.media_illustration_url")}
              <input
                type="url"
                value={step.mediaIllustrationUrl}
                onChange={(e) => {
                  const patched = applyManualVisualUrl(
                    step,
                    "illustration",
                    e.target.value
                  );
                  onUpdateStep({
                    mediaIllustrationUrl: patched.mediaIllustrationUrl,
                    mediaType: patched.mediaType,
                    mediaVisualPreference: patched.mediaVisualPreference,
                  });
                }}
                placeholder="https://"
                className="mt-1 w-full border border-hairline bg-paper px-3 py-1.5 font-mono-tabular text-sm text-ink"
              />
            </label>
            {customIllustration && (
              <button
                type="button"
                onClick={() => {
                  const patched = applyManualVisualUrl(step, "illustration", "");
                  onUpdateStep({
                    mediaIllustrationUrl: patched.mediaIllustrationUrl,
                    mediaType: patched.mediaType,
                    mediaVisualPreference: patched.mediaVisualPreference,
                  });
                }}
                aria-label={t(strings, "contribute.remove")}
                className="inline-flex cursor-pointer items-center gap-1 border border-hairline bg-paper px-2.5 py-1.5 text-xs text-ochre-ink hover:border-ochre-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(strings, "contribute.remove")}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
