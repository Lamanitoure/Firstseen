export type WizardStep = 1 | 2 | 3;

export interface CreatorDraft {
  id: string;
  display: string;
  ref: string;
  identity_source: string;
}

export interface DerivationDraft {
  id: string;
  type: string;
}

export interface SourceDraft {
  url: string;
  title: string;
  publisher: string;
  kind: string;
  retrieved: string;
}

export interface ContentDraft {
  id: string;
  title: Record<string, string>;
  description: Record<string, string>;
  platform: string;
  account: string;
  creator: string;
  published: string;
  date_precision: string;
  country: string;
  country_meaning: string;
  url: string;
  availability: string;
  archive_url: string;
  mediaType: "none" | "video" | "audio" | "image" | "embed";
  mediaVideoUrl: string;
  mediaEmbedUrl: string;
  mediaPlatformThumbnailUrl: string;
  mediaIllustrationUrl: string;
  mediaVisualPreference: "platform_thumbnail" | "illustration";
  mediaDurationSec: string;
  derives_from: DerivationDraft[];
  certainty: string;
  sources: SourceDraft[];
}

export interface ClaimDraft {
  id: string;
  by: string;
  text: Record<string, string>;
  certainty: string;
  contradicted_by: string[];
  sources: SourceDraft[];
}

export interface HydratedContributeDraft {
  trendId: string;
  kind: string;
  names: Record<string, string>;
  nameOriginLocale: string;
  aliasesRaw: string;
  motifsRaw: string;
  summaries: Record<string, string>;
  creators: CreatorDraft[];
  contents: ContentDraft[];
  claims: ClaimDraft[];
  focusedStepIndex: number | null;
}

export interface HumanDiagnostic {
  step: WizardStep;
  code: string;
  path: string;
  message: string;
}

export interface ArchiveMotifSuggestion {
  id: string;
  count: number;
}
