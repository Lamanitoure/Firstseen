import { getCountryName, pickLocalizedText, pickOriginalText } from "../../core/iso";
import { t } from "../i18n";
import type { AppConfig, ExportedTrendPayload } from "../types";
import { getThemeTokens } from "./themeTokens";

export function renderShareCardDataUrl(
  trend: ExportedTrendPayload,
  lang: string,
  config: AppConfig,
  strings: Record<string, string>
): string {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const tokens = getThemeTokens();
  const appName = t(strings, "app.name").toUpperCase();
  const disclaimer = t(strings, "story.disclaimer", config.interpretation);

  // Light archival frame with obsidian bottom trace strip
  ctx.fillStyle = tokens.paper;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = tokens.hairline;
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Obsidian Darkroom origin trace band at bottom
  ctx.fillStyle = tokens.stage;
  ctx.fillRect(32, 376, width - 64, height - 408);
  ctx.strokeStyle = tokens.stageBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(32, 376);
  ctx.lineTo(width - 32, 376);
  ctx.stroke();

  // Header brand + t0 trace signature
  ctx.fillStyle = tokens.lapisInk;
  ctx.beginPath();
  ctx.arc(82, 92, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tokens.lapisInk;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(88, 92);
  ctx.lineTo(116, 92);
  ctx.stroke();

  ctx.fillStyle = tokens.inkMuted;
  ctx.font = `500 18px ${tokens.fontMono}`;
  const kindLabel = t(strings, `kind.${trend.kind}`, trend.kind);
  ctx.fillText(`t0  ·  ${appName}  ·  ${kindLabel}`, 128, 98);

  // Trend Title
  const title = pickOriginalText(trend.names, trend.name_origin_locale);
  ctx.fillStyle = tokens.ink;
  ctx.font = `600 58px ${tokens.fontDisplay}`;
  ctx.fillText(title.slice(0, 34), 76, 184);

  // Summary wrapped
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  ctx.fillStyle = tokens.inkMuted;
  ctx.font = `400 23px ${tokens.fontSans}`;
  const words = summary.split(/\s+/);
  let line = "";
  let y = 246;
  let lineCount = 0;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width - 160) {
      ctx.fillText(line, 76, y);
      line = word;
      y += 34;
      lineCount += 1;
      if (lineCount >= 2) break;
    } else {
      line = next;
    }
  }
  if (line && lineCount < 3) {
    ctx.fillText(line, 76, y);
  }

  // Darkroom t0 provenance readout
  const first = trend.first_seen;
  ctx.fillStyle = tokens.lapisBright;
  ctx.font = `600 17px ${tokens.fontMono}`;
  ctx.fillText(`t0 · ${t(strings, "share.title_line")}`, 76, 424);

  if (first) {
    const countryLabel = first.country ? getCountryName(first.country, lang) : "—";
    const platformName =
      config.platforms.find((p) => p.id === first.platform)?.name || first.platform;
    ctx.fillStyle = tokens.stageInk;
    ctx.font = `600 30px ${tokens.fontMono}`;
    ctx.fillText(
      `${first.published}  ·  ${countryLabel}  ·  ${platformName}`,
      76,
      472
    );

    const certaintyLabel = t(strings, `certainty.${first.certainty}`, first.certainty);
    ctx.fillStyle = tokens.forestBright;
    ctx.font = `500 21px ${tokens.fontSans}`;
    ctx.fillText(`${first.account}  ·  ${certaintyLabel}`, 76, 512);
  }

  // Footer inside darkroom strip
  ctx.fillStyle = tokens.stageMuted;
  ctx.font = `400 17px ${tokens.fontSans}`;
  ctx.fillText(disclaimer, 76, 566);

  const countries = Array.from(
    new Set(trend.journey.map((s) => s.country).filter(Boolean))
  );
  ctx.textAlign = "right";
  ctx.font = `500 17px ${tokens.fontMono}`;
  ctx.fillText(
    `${countries.join(" -> ")}  ·  ${config.license}`,
    width - 76,
    566
  );

  return canvas.toDataURL("image/png");
}
