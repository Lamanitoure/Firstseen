import React from "react";
import { Moon, Sun } from "lucide-react";
import { t } from "../i18n";
import { useTheme } from "../utils/themeContext";

interface ThemeToggleProps {
  strings: Record<string, string>;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({ strings }) => {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const label = isDark
    ? t(strings, "theme.switch_to_light")
    : t(strings, "theme.switch_to_dark");

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-pressed={isDark}
      aria-label={label}
      title={label}
      className="inline-flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center border border-hairline bg-surface text-ink-muted transition-colors hover:border-ink-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-lapis sm:h-[34px] sm:w-[34px]"
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
      )}
    </button>
  );
};
