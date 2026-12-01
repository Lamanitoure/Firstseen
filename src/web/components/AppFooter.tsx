import React from "react";
import { t } from "../i18n";

interface AppFooterProps {
  strings: Record<string, string>;
}

export const AppFooter: React.FC<AppFooterProps> = ({ strings }) => {
  return (
    <footer className="mt-20 border-t border-hairline/80 bg-surface/45">
      <div className="fs-container flex flex-wrap items-center justify-between gap-4 py-8 text-xs text-ink-muted">
        <p className="font-mono-tabular">{t(strings, "footer.license")}</p>
      </div>
    </footer>
  );
};
