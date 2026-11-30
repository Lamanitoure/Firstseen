import { z } from "zod";
import { isValidIsoCountry } from "../core/iso";
import { HttpsUrlSchema } from "../schema/trend.schema";

export const APPROX_DATE_REGEX = /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/;

export const SignalInputSchema = z.object({
  mode: z.enum(["new_trend", "earlier_trace"]).default("new_trend"),
  targetTrendId: z.string().trim().max(80).optional(),
  trendTitle: z.string().trim().max(160).optional(),
  evidenceUrl: HttpsUrlSchema,
  publishedApprox: z
    .string()
    .trim()
    .regex(APPROX_DATE_REGEX, "Approximate date must be YYYY, YYYY-MM, or YYYY-MM-DD")
    .optional()
    .or(z.literal("")),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine((val) => val === "" || isValidIsoCountry(val), {
      message: "Country must be a valid ISO 3166-1 alpha-2 code",
    })
    .optional(),
  note: z.string().trim().min(3, "Short explanation is required").max(1200),
  locale: z.string().trim().min(2).max(12).optional(),
  origin: z.enum(["human", "agent"]).optional(),
  agentName: z.string().trim().max(80).optional(),
});

export type ValidatedSignalInput = z.infer<typeof SignalInputSchema>;
