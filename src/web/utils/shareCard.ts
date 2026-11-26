import { getCountryName, pickLocalizedText } from "../../core/iso";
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

  // Warm archival paper
  ctx.fillStyle = tokens.paper;
  ctx.fillRect(0, 0, width, height);

  // Subtle archival frame
  ctx.strokeStyle = tokens.hairline;
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Header brand + metadata
  ctx.fillStyle = tokens.inkMuted;
  ctx.font = `500 18px ${tokens.fontMono}`;
  const kindLabel = t(strings, `kind.${trend.kind}`, trend.kind).toUpperCase();
  ctx.fillText(`${appName}  ·  ${kindLabel}`, 76, 98);

  // Trend Title
  const title = pickLocalizedText(trend.names, lang, config.default_locale);
  ctx.fillStyle = tokens.ink;
  ctx.font = `600 62px ${tokens.fontDisplay}`;
  ctx.fillText(title.slice(0, 32), 76, 188);

  // Summary wrapped
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  ctx.fillStyle = tokens.inkMuted;
  ctx.font = `400 24px ${tokens.fontSans}`;
  const words = summary.split(/\s+/);
  let line = "";
  let y = 248;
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

  // Hairline divider
  ctx.strokeStyle = tokens.hairline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(76, 360);
  ctx.lineTo(width - 76, 360);
  ctx.stroke();

  // First documented trace details
  const first = trend.first_seen;
  ctx.fillStyle = tokens.lapis;
  ctx.font = `600 18px ${tokens.fontMono}`;
  ctx.fillText(t(strings, "share.title_line").toUpperCase(), 76, 404);

  if (first) {
    const countryLabel = first.country ? getCountryName(first.country, lang) : "—";
    const platformName =
      config.platforms.find((p) => p.id === first.platform)?.name || first.platform;
    ctx.fillStyle = tokens.ink;
    ctx.font = `600 32px ${tokens.fontMono}`;
    ctx.fillText(
      `${first.published}  ·  ${countryLabel}  ·  ${platformName}`,
      76,
      454
    );

    const certaintyLabel = t(strings, `certainty.${first.certainty}`, first.certainty);
    ctx.fillStyle = tokens.forest;
    ctx.font = `500 22px ${tokens.fontSans}`;
    ctx.fillText(`${first.account}  ·  ${certaintyLabel}`, 76, 496);
  }

  // Footer disclaimer
  ctx.fillStyle = tokens.inkMuted;
  ctx.font = `400 18px ${tokens.fontSans}`;
  ctx.fillText(disclaimer, 76, 562);

  const countries = Array.from(
    new Set(trend.journey.map((s) => s.country).filter(Boolean))
  );
  ctx.textAlign = "right";
  ctx.font = `500 18px ${tokens.fontMono}`;
  ctx.fillText(
    `${countries.join(" -> ")}  ·  ${config.license}`,
    width - 76,
    562
  );

  return canvas.toDataURL("image/png");
}
