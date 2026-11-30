import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { pickLocalizedText } from "../../core/iso";
import { t, tf } from "../i18n";
import type { AppConfig, ExportedTrendPayload } from "../types";
import { renderShareCardDataUrl } from "../utils/shareCard";
import { useTheme } from "../utils/themeContext";

interface ShareModalProps {
  open: boolean;
  trend: ExportedTrendPayload;
  lang: string;
  config: AppConfig;
  strings: Record<string, string>;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  open,
  trend,
  lang,
  config,
  strings,
  onClose,
}) => {
  const { theme } = useTheme();
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    if (!open) return;
    setDataUrl(renderShareCardDataUrl(trend, lang, config, strings));
  }, [open, trend, lang, config, strings, theme]);

  if (!open) return null;

  const title = pickLocalizedText(trend.names, lang, config.default_locale);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={t(strings, "story.share")}
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-hairline bg-paper p-6 shadow-lg">
        <div className="flex items-center justify-between border-b border-hairline pb-3">
          <h2 className="font-display text-xl font-semibold text-ink">
            {t(strings, "story.share")}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(strings, "share.close")}
            className="cursor-pointer p-1 text-ink-muted hover:text-ink"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {dataUrl && (
          <img
            src={dataUrl}
            alt={tf(strings, "share.card_alt", { title })}
            className="mt-4 w-full border border-hairline"
          />
        )}

        <div className="mt-5 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer border border-hairline px-4 py-2 text-xs font-medium text-ink hover:border-ink"
          >
            {t(strings, "share.close")}
          </button>
          {dataUrl && (
            <a
              href={dataUrl}
              download={`first-seen-${trend.id}.png`}
              className="inline-flex items-center gap-1.5 border border-ink bg-ink px-4 py-2 text-xs font-semibold text-paper transition-colors hover:border-lapis hover:bg-lapis hover:text-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(strings, "share.download")}</span>
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
