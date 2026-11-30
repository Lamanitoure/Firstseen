export interface ThemeTokens {
  paper: string;
  surface: string;
  stoneWarm: string;
  limestone: string;
  ink: string;
  inkMuted: string;
  hairline: string;
  stage: string;
  stageElevated: string;
  stageBorder: string;
  stageInk: string;
  stageMuted: string;
  lapis: string;
  lapisBright: string;
  lapisInk: string;
  forest: string;
  forestBright: string;
  forestInk: string;
  ochre: string;
  ochreBright: string;
  ochreInk: string;
  fontDisplay: string;
  fontSans: string;
  fontMono: string;
}

const DEFAULT_TOKENS: ThemeTokens = {
  paper: "#fafafa",
  surface: "#ffffff",
  stoneWarm: "#f4f4f5",
  limestone: "#e4e4e7",
  ink: "#111318",
  inkMuted: "#52525b",
  hairline: "#e4e4e7",
  stage: "#111318",
  stageElevated: "#181b22",
  stageBorder: "#27272a",
  stageInk: "#f4f4f5",
  stageMuted: "#a1a1aa",
  lapis: "#1d4ed8",
  lapisBright: "#3b82f6",
  lapisInk: "#1d4ed8",
  forest: "#15803d",
  forestBright: "#22c55e",
  forestInk: "#15803d",
  ochre: "#c2410c",
  ochreBright: "#f97316",
  ochreInk: "#c2410c",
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
    surface: readVar("--color-surface", DEFAULT_TOKENS.surface),
    stoneWarm: readVar("--color-stone-warm", DEFAULT_TOKENS.stoneWarm),
    limestone: readVar("--color-limestone", DEFAULT_TOKENS.limestone),
    ink: readVar("--color-ink", DEFAULT_TOKENS.ink),
    inkMuted: readVar("--color-ink-muted", DEFAULT_TOKENS.inkMuted),
    hairline: readVar("--color-hairline", DEFAULT_TOKENS.hairline),
    stage: readVar("--color-stage", DEFAULT_TOKENS.stage),
    stageElevated: readVar("--color-stage-elevated", DEFAULT_TOKENS.stageElevated),
    stageBorder: readVar("--color-stage-border", DEFAULT_TOKENS.stageBorder),
    stageInk: readVar("--color-stage-ink", DEFAULT_TOKENS.stageInk),
    stageMuted: readVar("--color-stage-muted", DEFAULT_TOKENS.stageMuted),
    lapis: readVar("--color-lapis", DEFAULT_TOKENS.lapis),
    lapisBright: readVar("--color-lapis-bright", DEFAULT_TOKENS.lapisBright),
    lapisInk: readVar("--color-lapis-ink", DEFAULT_TOKENS.lapisInk),
    forest: readVar("--color-forest", DEFAULT_TOKENS.forest),
    forestBright: readVar("--color-forest-bright", DEFAULT_TOKENS.forestBright),
    forestInk: readVar("--color-forest-ink", DEFAULT_TOKENS.forestInk),
    ochre: readVar("--color-ochre", DEFAULT_TOKENS.ochre),
    ochreBright: readVar("--color-ochre-bright", DEFAULT_TOKENS.ochreBright),
    ochreInk: readVar("--color-ochre-ink", DEFAULT_TOKENS.ochreInk),
    fontDisplay: readVar("--font-display", DEFAULT_TOKENS.fontDisplay),
    fontSans: readVar("--font-sans", DEFAULT_TOKENS.fontSans),
    fontMono: readVar("--font-mono", DEFAULT_TOKENS.fontMono),
  };
}
