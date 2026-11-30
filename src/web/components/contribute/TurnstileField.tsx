import React, { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

interface TurnstileFieldProps {
  honeypot: string;
  turnstileSiteKey: string | null;
  onChangeHoneypot: (value: string) => void;
  onChangeTurnstileToken: (token: string) => void;
}

export const TurnstileField: React.FC<TurnstileFieldProps> = ({
  honeypot,
  turnstileSiteKey,
  onChangeHoneypot,
  onChangeTurnstileToken,
}) => {
  const widgetRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!turnstileSiteKey || !widgetRef.current) return;
    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !widgetRef.current || !window.turnstile) return;
      if (widgetIdRef.current) return;
      widgetIdRef.current = window.turnstile.render(widgetRef.current, {
        sitekey: turnstileSiteKey,
        callback: (token) => onChangeTurnstileToken(token),
        "expired-callback": () => onChangeTurnstileToken(""),
        "error-callback": () => onChangeTurnstileToken(""),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src^="https://challenges.cloudflare.com/turnstile/"]'
      );
      if (existingScript) {
        existingScript.addEventListener("load", mountWidget);
      } else {
        const script = document.createElement("script");
        script.src =
          "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        script.onload = mountWidget;
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, [turnstileSiteKey, onChangeTurnstileToken]);

  return (
    <>
      <div className="sr-only" aria-hidden="true">
        <label>
          Website
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => onChangeHoneypot(e.target.value)}
          />
        </label>
      </div>
      {turnstileSiteKey && <div ref={widgetRef} className="min-h-[65px]" />}
    </>
  );
};
