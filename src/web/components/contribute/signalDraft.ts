import { isValidIsoCountry } from "../../../core/iso";
import { APPROX_DATE_REGEX } from "../../../submissions/signalSchema";
import type {
  SignalMode,
  UrlCheckResult,
} from "../../../submissions/types";
import type { DraftCrossCheckInput } from "../../utils/relateCrossCheckPure";

export interface SignalDraftState {
  mode: SignalMode;
  targetTrendId: string;
  trendTitle: string;
  evidenceUrl: string;
  publishedApprox: string;
  country: string;
  note: string;
}

export interface SignalValidationErrors {
  targetTrendId?: string;
  evidenceUrl?: string;
  publishedApprox?: string;
  country?: string;
  note?: string;
}

export function createInitialSignalDraft(
  prefillUrl?: string,
  targetTrendId?: string
): SignalDraftState {
  return {
    mode: targetTrendId ? "earlier_trace" : "new_trend",
    targetTrendId: targetTrendId ?? "",
    trendTitle: "",
    evidenceUrl: prefillUrl ?? "",
    publishedApprox: "",
    country: "",
    note: "",
  };
}

export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("https://") || trimmed.length <= "https://".length) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateSignalDraft(
  draft: SignalDraftState
): { valid: boolean; errors: SignalValidationErrors } {
  const errors: SignalValidationErrors = {};

  if (draft.mode === "earlier_trace" && !draft.targetTrendId.trim()) {
    errors.targetTrendId = "signal.err_target_trend";
  }

  if (!isValidHttpsUrl(draft.evidenceUrl)) {
    errors.evidenceUrl = "signal.err_url";
  }

  const approx = draft.publishedApprox.trim();
  if (approx && !APPROX_DATE_REGEX.test(approx)) {
    errors.publishedApprox = "signal.err_date";
  }

  const country = draft.country.trim().toUpperCase();
  if (country && !isValidIsoCountry(country)) {
    errors.country = "signal.err_country";
  }

  if (draft.note.trim().length < 3) {
    errors.note = "signal.err_note";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function buildSignalSubmitPayload(input: {
  draft: SignalDraftState;
  lang: string;
  honeypot: string;
  turnstileToken: string;
  urlCheck?: UrlCheckResult | null;
}): Record<string, unknown> {
  const { draft, lang, honeypot, turnstileToken, urlCheck } = input;
  return {
    mode: draft.mode,
    ...(draft.mode === "earlier_trace" && draft.targetTrendId.trim()
      ? { targetTrendId: draft.targetTrendId.trim() }
      : {}),
    ...(draft.mode === "new_trend" && draft.trendTitle.trim()
      ? { trendTitle: draft.trendTitle.trim() }
      : {}),
    evidenceUrl: draft.evidenceUrl.trim(),
    ...(draft.publishedApprox.trim()
      ? { publishedApprox: draft.publishedApprox.trim() }
      : {}),
    ...(draft.country.trim()
      ? { country: draft.country.trim().toUpperCase() }
      : {}),
    note: draft.note.trim(),
    locale: lang,
    origin: "human",
    website: honeypot,
    ...(turnstileToken ? { turnstileToken } : {}),
    ...(urlCheck ? { urlCheck } : {}),
  };
}

export function buildSignalCrossCheckInput(
  draft: SignalDraftState
): DraftCrossCheckInput | null {
  if (!isValidHttpsUrl(draft.evidenceUrl)) {
    return null;
  }
  return {
    trendId: draft.mode === "earlier_trace" ? draft.targetTrendId.trim() : "",
    motifs: [],
    creators: [],
    contents: [
      {
        id: "sig-1",
        platform: "",
        account: "",
        published:
          draft.publishedApprox.trim().length === 10
            ? draft.publishedApprox.trim()
            : "",
        url: draft.evidenceUrl.trim(),
      },
    ],
  };
}
