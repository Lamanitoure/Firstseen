export interface HumanCheckInput {
  token?: string;
  honeypot?: string;
  remoteIp?: string;
  secretKey?: string;
  fetchFn?: typeof fetch;
}

export interface HumanCheckResult {
  ok: boolean;
  reason?: "honeypot_triggered" | "missing_turnstile" | "turnstile_failed";
}

export async function verifyHumanSubmission(
  input: HumanCheckInput
): Promise<HumanCheckResult> {
  if (typeof input.honeypot === "string" && input.honeypot.trim().length > 0) {
    return { ok: false, reason: "honeypot_triggered" };
  }

  const secret = input.secretKey?.trim() ?? "";
  if (!secret) {
    // Turnstile not configured: honeypot + server rate limit guard submission
    return { ok: true };
  }

  const token = input.token?.trim() ?? "";
  if (!token) {
    return { ok: false, reason: "missing_turnstile" };
  }

  const fetchFn = input.fetchFn ?? fetch;
  try {
    const form = new URLSearchParams();
    form.set("secret", secret);
    form.set("response", token);
    if (input.remoteIp) {
      form.set("remoteip", input.remoteIp);
    }

    const res = await fetchFn(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: form.toString(),
      }
    );
    if (!res.ok) {
      return { ok: false, reason: "turnstile_failed" };
    }
    const payload = (await res.json()) as { success?: boolean };
    return payload.success
      ? { ok: true }
      : { ok: false, reason: "turnstile_failed" };
  } catch {
    return { ok: false, reason: "turnstile_failed" };
  }
}
