export function t(
  strings: Record<string, string>,
  key: string,
  fallback?: string
): string {
  return strings[key] || fallback || key;
}

export function tf(
  strings: Record<string, string>,
  key: string,
  params?: Record<string, string | number>,
  fallback?: string
): string {
  let template = t(strings, key, fallback);
  if (!params) return template;
  for (const [paramKey, paramValue] of Object.entries(params)) {
    template = template.replaceAll(`{${paramKey}}`, String(paramValue));
  }
  return template;
}
