import { useEffect, useRef, useState } from "react";
import { turnstileSiteKey } from "../lib/config";

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: { sitekey: string; callback: (token: string) => void; theme?: "light" | "dark" | "auto" },
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

/**
 * Cloudflare Turnstile. Without a site key the widget is skipped and the form
 * shows a note: the server-side siteverify call must be enabled in production.
 */
export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!turnstileSiteKey) return;
    const scriptId = "cf-turnstile-script";
    if (!document.getElementById(scriptId)) {
      const script = document.createElement("script");
      script.id = scriptId;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.onload = () => setReady(true);
      document.head.appendChild(script);
    } else if (window.turnstile) {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!turnstileSiteKey || !ready || !window.turnstile || !container.current) return;
    const id = window.turnstile.render(container.current, {
      sitekey: turnstileSiteKey,
      theme: "auto",
      callback: (token) => onToken(token),
    });
    return () => {
      try {
        window.turnstile?.remove(id);
      } catch {
        // widget already removed
      }
    };
  }, [ready, onToken]);

  if (!turnstileSiteKey) {
    return <p className="text-xs text-muted">Verifica anti-bot disattivata in questo ambiente di sviluppo.</p>;
  }

  return <div ref={container} className="min-h-[65px]" aria-label="Verifica di sicurezza" />;
}
