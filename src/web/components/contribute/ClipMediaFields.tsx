import React from "react";
import { t } from "../../i18n";
import type { ContentDraft } from "./draftTypes";

interface ClipMediaFieldsProps {
  step: ContentDraft;
  strings: Record<string, string>;
  onUpdate: (patch: Partial<ContentDraft>) => void;
}

export const ClipMediaFields: React.FC<ClipMediaFieldsProps> = ({
  step,
  strings,
  onUpdate,
}) => {
  return (
    <div className="space-y-3 border-t border-hairline pt-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-ink">
          {t(strings, "contribute.media_type")}
          <select
            value={step.mediaType}
            onChange={(e) =>
              onUpdate({
                mediaType: e.target.value as ContentDraft["mediaType"],
              })
            }
            className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
          >
            <option value="none">{t(strings, "contribute.media_none")}</option>
            <option value="video">{t(strings, "media.type.video")}</option>
            <option value="audio">{t(strings, "media.type.audio")}</option>
            <option value="image">{t(strings, "media.type.image")}</option>
            <option value="embed">{t(strings, "media.type.embed")}</option>
          </select>
        </label>

        {step.mediaType !== "none" && (
          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.media_duration")}
            <input
              type="number"
              min={1}
              value={step.mediaDurationSec}
              onChange={(e) => onUpdate({ mediaDurationSec: e.target.value })}
              className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>
        )}
      </div>

      {step.mediaType !== "none" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.media_video_url")}
            <input
              type="url"
              value={step.mediaVideoUrl}
              onChange={(e) => onUpdate({ mediaVideoUrl: e.target.value })}
              placeholder="https://"
              className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>
          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.media_embed_url")}
            <input
              type="url"
              value={step.mediaEmbedUrl}
              onChange={(e) => onUpdate({ mediaEmbedUrl: e.target.value })}
              placeholder="https://"
              className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>
          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.media_platform_thumbnail_url")}
            <input
              type="url"
              value={step.mediaPlatformThumbnailUrl}
              onChange={(e) => onUpdate({ mediaPlatformThumbnailUrl: e.target.value })}
              placeholder="https://"
              className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>
          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.media_illustration_url")}
            <input
              type="url"
              value={step.mediaIllustrationUrl}
              onChange={(e) => onUpdate({ mediaIllustrationUrl: e.target.value })}
              placeholder="https://"
              className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 font-mono-tabular text-sm text-ink focus:border-lapis focus:outline-none"
            />
          </label>
          <label className="block text-xs font-medium text-ink">
            {t(strings, "contribute.media_visual_choice")}
            <select
              value={step.mediaVisualPreference}
              onChange={(e) =>
                onUpdate({
                  mediaVisualPreference: e.target.value as ContentDraft["mediaVisualPreference"],
                })
              }
              className="mt-1 w-full border border-hairline bg-surface px-3 py-1.5 text-sm text-ink focus:border-lapis focus:outline-none"
            >
              <option value="platform_thumbnail">
                {t(strings, "contribute.media_visual_platform")}
              </option>
              <option value="illustration">
                {t(strings, "contribute.media_visual_illustration")}
              </option>
            </select>
          </label>
        </div>
      )}
    </div>
  );
};
