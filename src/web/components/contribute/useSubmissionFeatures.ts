import { useEffect, useState } from "react";
import type { PublicServerFeatures } from "../../../submissions/types";

const DEFAULT_FEATURES: PublicServerFeatures = {
  turnstileSiteKey: null,
  githubConfigured: false,
  submissionMode: "local",
};

/** Reads public server capabilities without coupling them to form state. */
export function useSubmissionFeatures(): PublicServerFeatures {
  const [features, setFeatures] = useState<PublicServerFeatures>(DEFAULT_FEATURES);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/features")
      .then((response) => (response.ok ? (response.json() as Promise<PublicServerFeatures>) : null))
      .then((result) => {
        if (!cancelled && result) setFeatures(result);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  return features;
}
