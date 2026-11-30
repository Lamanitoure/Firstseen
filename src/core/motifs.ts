export function stripMotifPrefix(motifId: string): string {
  const trimmed = motifId.trim();
  const colonIdx = trimmed.indexOf(":");
  if (colonIdx > 0 && colonIdx < trimmed.length - 1) {
    return trimmed.slice(colonIdx + 1);
  }
  return trimmed;
}

export function formatMotifLabel(
  motifId: string,
  strings?: Record<string, string>
): string {
  const trimmed = motifId.trim();
  if (!trimmed) return "";

  if (strings) {
    const exactKey = `motif.${trimmed}`;
    if (strings[exactKey]?.trim()) {
      return strings[exactKey].trim();
    }
    const slug = stripMotifPrefix(trimmed);
    const slugKey = `motif_label.${slug}`;
    if (strings[slugKey]?.trim()) {
      return strings[slugKey].trim();
    }
  }

  const slug = stripMotifPrefix(trimmed);
  const words = slug.replace(/[-_]+/g, " ").trim();
  if (!words) return trimmed;
  return words.charAt(0).toUpperCase() + words.slice(1);
}
