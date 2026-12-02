import { z } from "zod";

export const ID_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const HttpsUrlSchema = z
  .string()
  .refine((val) => val.startsWith("https://") && val.length > "https://".length, {
    message: "URL must start with https://",
  });

export const IsoDateSchema = z
  .string()
  .regex(DATE_REGEX, "Date must be quoted YYYY-MM-DD")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
      dt.getUTCFullYear() === y &&
      dt.getUTCMonth() === m - 1 &&
      dt.getUTCDate() === d
    );
  }, "Date must be a valid calendar date");

export const LocalizedTextSchema = z.record(z.string(), z.string());

export const SourceSchema = z.object({
  url: HttpsUrlSchema,
  title: z.string().optional(),
  publisher: z.string().optional(),
  kind: z.string().min(1).optional(),
  retrieved: IsoDateSchema,
});

export const MediaVisualSchema = z
  .object({
    preferred: z.enum(["platform_thumbnail", "illustration"]).default("platform_thumbnail"),
    platform_thumbnail_url: HttpsUrlSchema.optional(),
    illustration_url: HttpsUrlSchema.optional(),
  })
  .superRefine((visual, context) => {
    if (visual.preferred === "illustration" && !visual.illustration_url) {
      context.addIssue({
        code: "custom",
        path: ["illustration_url"],
        message: "illustration_url is required when an illustration is preferred",
      });
    }
  });

export const MediaSchema = z.object({
  type: z.enum(["video", "audio", "image", "embed"]),
  video_url: HttpsUrlSchema.optional(),
  embed_url: HttpsUrlSchema.optional(),
  /** @deprecated Use visual.platform_thumbnail_url for newly curated records. */
  thumbnail_url: HttpsUrlSchema.optional(),
  visual: MediaVisualSchema.optional(),
  duration_sec: z.number().int().positive().optional(),
});

export const DerivationEdgeSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  note: LocalizedTextSchema.optional(),
});

export const CreatorSchema = z.object({
  id: z.string().min(1),
  ref: z.string().min(1).optional(),
  display: z.string().min(1),
  identity_source: HttpsUrlSchema.optional(),
});

export const ContentSchema = z.object({
  id: z.string().min(1),
  title: LocalizedTextSchema,
  description: LocalizedTextSchema.optional(),
  platform: z.string().min(1),
  account: z.string().min(1),
  creator: z.string().min(1),
  published: IsoDateSchema,
  date_precision: z.string().min(1),
  country: z.string().length(2).nullable().optional().default(null),
  country_meaning: z.string().min(1).nullable().optional().default(null),
  url: HttpsUrlSchema,
  availability: z.string().min(1).default("available"),
  archive_url: HttpsUrlSchema.optional(),
  media: MediaSchema.optional(),
  derives_from: z.array(DerivationEdgeSchema).default([]),
  certainty: z.string().min(1),
  sources: z.array(SourceSchema).min(1),
});

export const ClaimSchema = z.object({
  id: z.string().min(1),
  by: z.string().min(1),
  text: LocalizedTextSchema,
  sources: z.array(SourceSchema).min(1),
  contradicted_by: z.array(z.string()).default([]),
  certainty: z.string().min(1),
});

export const TrendSchema = z
  .object({
    fixture: z.boolean().optional(),
    id: z.string().regex(ID_REGEX, "Trend id must be lowercase kebab-case"),
    kind: z.string().min(1),
    names: LocalizedTextSchema,
    name_origin_locale: z.string().trim().min(1),
    aliases: z.array(z.string()).default([]),
    motifs: z.array(z.string()).default([]),
    summary: LocalizedTextSchema,
    creators: z.array(CreatorSchema).min(1),
    contents: z.array(ContentSchema).min(1),
    claims: z.array(ClaimSchema).default([]),
  })
  .superRefine((trend, context) => {
    if (!trend.names[trend.name_origin_locale]?.trim()) {
      context.addIssue({
        code: "custom",
        path: ["name_origin_locale"],
        message: "name_origin_locale must reference a non-empty names entry",
      });
    }
  });

export type Source = z.infer<typeof SourceSchema>;
export type MediaVisual = z.infer<typeof MediaVisualSchema>;
export type Media = z.infer<typeof MediaSchema>;
export type DerivationEdge = z.infer<typeof DerivationEdgeSchema>;
export type Creator = z.infer<typeof CreatorSchema>;
export type Content = z.infer<typeof ContentSchema>;
export type Claim = z.infer<typeof ClaimSchema>;
export type Trend = z.infer<typeof TrendSchema>;
