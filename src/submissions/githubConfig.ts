export interface GitHubRepoConfig {
  token: string;
  owner: string;
  repo: string;
  baseBranch?: string;
}

export function resolveGitHubConfig(options: {
  token?: string;
  repoSlug?: string;
  repoUrl?: string;
  baseBranch?: string;
}): GitHubRepoConfig | null {
  const token = (options.token ?? "").trim();
  if (!token) return null;

  const baseBranch = options.baseBranch?.trim() || undefined;
  const slug = (options.repoSlug ?? "").trim();
  if (slug && slug.includes("/")) {
    const [owner, repo] = slug.split("/").map((part) => part.trim());
    if (owner && repo) return { token, owner, repo, baseBranch };
  }

  const rawUrl = (options.repoUrl ?? "").trim();
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    const [owner, repo] = parsed.pathname.split("/").filter(Boolean);
    if (parsed.hostname.includes("github.com") && owner && repo) {
      return { token, owner, repo: repo.replace(/\.git$/, ""), baseBranch };
    }
  } catch {
    return null;
  }
  return null;
}
