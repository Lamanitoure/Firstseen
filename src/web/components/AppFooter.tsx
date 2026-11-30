import React from "react";
import { t } from "../i18n";
import type { AppConfig } from "../types";

interface AppFooterProps {
  config: AppConfig;
  strings: Record<string, string>;
}

export const AppFooter: React.FC<AppFooterProps> = ({ config, strings }) => {
  return (
    <footer className="mt-16 border-t border-hairline bg-stone-warm/60">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-ink-muted sm:px-8">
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
