import React from "react";
import { t } from "../i18n";
import type { AppConfig } from "../types";

interface AppFooterProps {
  config: AppConfig;
  strings: Record<string, string>;
}

export const AppFooter: React.FC<AppFooterProps> = ({ config, strings }) => {
  return (
    <footer className="mt-20 border-t border-hairline/80 bg-surface/45">
      <div className="fs-container flex flex-wrap items-center justify-between gap-4 py-8 text-xs text-ink-muted">
        <div className="space-y-1">
          <p className="font-medium text-ink">
            {t(strings, "story.disclaimer")}
          </p>
          <p className="font-mono-tabular">{t(strings, "footer.license")}</p>
        </div>
        {config.repo_url && (
          <a
            href={`${config.repo_url.replace(/\/+$/, "")}/issues/new?template=correction-or-removal.yml`}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 transition-colors hover:text-ink"
          >
            {t(strings, "footer.report")}
          </a>
        )}
      </div>
    </footer>
  );
};
