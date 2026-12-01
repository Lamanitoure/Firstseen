import type { SignalRecord } from "./types";

export function buildSignalIssueBody(signal: SignalRecord): string {
  const lines: string[] = [
    `### Express Signal: ${signal.trendTitle}`,
    "",
    `- **Tracking ID**: \`${signal.id}\``,
    `- **Mode**: \`${signal.mode}\``,
    `- **Origin**: \`${signal.origin}\`${signal.agentName ? ` (${signal.agentName})` : ""}`,
    `- **Locale**: \`${signal.locale}\``,
    `- **Evidence URL**: <${signal.evidenceUrl}>`,
    `- **Platform**: \`${signal.platform}\``,
  ];
  if (signal.targetTrendId) {
    lines.push(`- **Target trend**: \`${signal.targetTrendId}\``);
  }
  if (signal.publishedApprox) {
    lines.push(`- **Approximate date**: \`${signal.publishedApprox}\``);
  }
  if (signal.country) {
    lines.push(`- **Country**: \`${signal.country}\``);
  }
  if (signal.matchedTrendIds.length > 0) {
    lines.push(
      `- **Archive matches**: ${signal.matchedTrendIds
        .map((id) => `\`${id}\``)
        .join(", ")}`
    );
  }
  lines.push("", "#### Note", signal.note);
  return lines.join("\n");
}
