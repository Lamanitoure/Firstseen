import { getCountryName, pickLocalizedText } from "../../core/iso";
import type { AppConfig, ExportedTrendPayload } from "../types";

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

  // Warm archival paper
  ctx.fillStyle = "#FBF9F5";
  ctx.fillRect(0, 0, width, height);

  // Subtle archival frame
  ctx.strokeStyle = "#E5E0D5";
  ctx.lineWidth = 2;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Header brand + metadata
  ctx.fillStyle = "#57534E";
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  const kindLabel = strings[`kind.${trend.kind}`] || trend.kind.toUpperCase();
  ctx.fillText(`FIRST SEEN  ·  ${kindLabel.toUpperCase()}`, 76, 98);

  // Trend Title
  const title = pickLocalizedText(trend.names, lang, config.default_locale);
  ctx.fillStyle = "#1C1917";
  ctx.font = '600 62px "Fraunces", Georgia, serif';
  ctx.fillText(title.slice(0, 32), 76, 188);

  // Summary wrapped
  const summary = pickLocalizedText(trend.summary, lang, config.default_locale);
  ctx.fillStyle = "#57534E";
  ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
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
  ctx.strokeStyle = "#E5E0D5";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(76, 360);
  ctx.lineTo(width - 76, 360);
  ctx.stroke();

  // First documented trace details
  const first = trend.first_seen;
  ctx.fillStyle = "#1E3A8A";
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillText(
    (strings["share.title_line"] || "FIRST DOCUMENTED TRACE").toUpperCase(),
    76,
    404
  );

  if (first) {
    const countryLabel = first.country ? getCountryName(first.country, lang) : "—";
    const platformName =
      config.platforms.find((p) => p.id === first.platform)?.name || first.platform;
    ctx.fillStyle = "#1C1917";
    ctx.font = '600 32px "IBM Plex Mono", monospace';
    ctx.fillText(
      `${first.published}  ·  ${countryLabel}  ·  ${platformName}`,
      76,
      454
    );

    const certaintyLabel =
      strings[`certainty.${first.certainty}`] || first.certainty;
    ctx.fillStyle = "#14532D";
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${first.account}  ·  ${certaintyLabel}`, 76, 496);
  }

  // Footer disclaimer
  ctx.fillStyle = "#57534E";
  ctx.font = '400 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    strings["story.disclaimer"] || config.interpretation,
    76,
    562
  );

  const countries = Array.from(
    new Set(trend.journey.map((s) => s.country).filter(Boolean))
  );
  ctx.textAlign = "right";
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(
    `${countries.join(" -> ")}  ·  ${config.license}`,
    width - 76,
    562
  );

  return canvas.toDataURL("image/png");
}
