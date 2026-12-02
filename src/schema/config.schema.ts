import { z } from "zod";

export const CanonicalRulesSchema = z.object({
  strip_prefixes: z.array(z.string()).default(["www."]),
  alias_hosts: z.record(z.string(), z.string()).default({}),
  keep_query_params: z.array(z.string()).default([]),
  short_host: z.string().optional(),
  short_target_host: z.string().optional(),
  short_target_path: z.string().optional(),
  short_target_param: z.string().optional(),
});

export const PlatformConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  hosts: z.array(z.string().min(1)).default([]),
  canonical_rules: CanonicalRulesSchema.default({
    strip_prefixes: ["www."],
    alias_hosts: {},
    keep_query_params: [],
  }),
  embed_template: z.string().optional(),
  thumbnail_template: z.string().optional(),
});

export const RankedTaxonomyItemSchema = z.object({
  id: z.string().min(1),
  rank: z.number().int().positive(),
});

export const SimpleTaxonomyItemSchema = z.object({
  id: z.string().min(1),
});

export const AppConfigSchema = z.object({
  default_locale: z.string().min(2),
  schema_version: z.string().min(1).default("2.1.0"),
  max_derivation_depth: z.number().int().positive().default(10),
  interpretation: z.string().min(1),
  license: z.string().min(1),
  repo_url: z.string().optional(),
  platforms: z.array(PlatformConfigSchema).min(1),
  taxonomy: z.object({
    kinds: z.array(SimpleTaxonomyItemSchema).min(1),
    certainty_levels: z.array(RankedTaxonomyItemSchema).min(1),
    date_precision: z.array(SimpleTaxonomyItemSchema).min(1),
    derive_types: z.array(SimpleTaxonomyItemSchema).min(1),
    country_meaning: z.array(SimpleTaxonomyItemSchema).min(1),
    availability_statuses: z.array(SimpleTaxonomyItemSchema).min(1),
    source_kinds: z.array(SimpleTaxonomyItemSchema).min(1),
  }),
});

export type CanonicalRules = z.infer<typeof CanonicalRulesSchema>;
export type PlatformConfig = z.infer<typeof PlatformConfigSchema>;
export type AppConfig = z.infer<typeof AppConfigSchema>;
