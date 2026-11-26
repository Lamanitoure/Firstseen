export interface ThemeTokens {
  paper: string;
  stoneWarm: string;
  limestone: string;
  ink: string;
  inkMuted: string;
  hairline: string;
  lapis: string;
  forest: string;
  ochre: string;
  fontDisplay: string;
  fontSans: string;
  fontMono: string;
}

const DEFAULT_TOKENS: ThemeTokens = {
  paper: "#fbf9f5",
  stoneWarm: "#f4f0e8",
  limestone: "#ebe6df",
  ink: "#1c1917",
  inkMuted: "#57534e",
  hairline: "#e5e0d5",
  lapis: "#1e3a8a",
  forest: "#14532d",
  ochre: "#92400e",
  fontDisplay: '"Fraunces", Georgia, serif',
  fontSans: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
  fontMono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
};

export function getThemeTokens(): ThemeTokens {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return DEFAULT_TOKENS;
  }

  const styles = getComputedStyle(document.documentElement);
  const readVar = (name: string, fallback: string): string => {
    const val = styles.getPropertyValue(name).trim();
    return val || fallback;
  };

  return {
    paper: readVar("--color-paper", DEFAULT_TOKENS.paper),
    stoneWarm: readVar("--color-stone-warm", DEFAULT_TOKENS.stoneWarm),
    limestone: readVar("--color-limestone", DEFAULT_TOKENS.limestone),
    ink: readVar("--color-ink", DEFAULT_TOKENS.ink),
    inkMuted: readVar("--color-ink-muted", DEFAULT_TOKENS.inkMuted),
    hairline: readVar("--color-hairline", DEFAULT_TOKENS.hairline),
    lapis: readVar("--color-lapis", DEFAULT_TOKENS.lapis),
    forest: readVar("--color-forest", DEFAULT_TOKENS.forest),
    ochre: readVar("--color-ochre", DEFAULT_TOKENS.ochre),
    fontDisplay: readVar("--font-display", DEFAULT_TOKENS.fontDisplay),
    fontSans: readVar("--font-sans", DEFAULT_TOKENS.fontSans),
    fontMono: readVar("--font-mono", DEFAULT_TOKENS.fontMono),
  };
}
