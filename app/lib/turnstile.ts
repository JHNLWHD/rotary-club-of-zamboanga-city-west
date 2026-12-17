// Cloudflare Turnstile widget lifecycle, kept free of React so it is testable without a DOM.
export const TURNSTILE_SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js";
const SCRIPT_ID = "cf-turnstile-script";

interface TurnstileApi {
  render(container: HTMLElement, options: { sitekey: string }): string;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export const hasTurnstileToken = (payload: Record<string, unknown>) =>
  typeof payload["cf-turnstile-response"] === "string" && payload["cf-turnstile-response"] !== "";

// Explicit render (not the implicit scan) so the widget also appears when the form mounts
// after client-side navigation. unmount() cancels a pending render and removes the widget.
export function mountTurnstile(
  container: HTMLElement,
  sitekey: string | undefined,
  { win = window, doc = document }: { win?: Window; doc?: Document } = {}
) {
  let widgetId: string | undefined;
  let cancelled = false;
  let script: HTMLScriptElement | null = null;
  const render = () => {
    if (cancelled || widgetId !== undefined) return;
    widgetId = win.turnstile!.render(container, { sitekey: sitekey! });
  };

  if (!sitekey) {
    if (!["localhost", "127.0.0.1"].includes(win.location.hostname))
      console.error("Contact form: VITE_TURNSTILE_SITE_KEY is empty, so the verification check cannot load.");
  } else if (win.turnstile) {
    render();
  } else {
    script = doc.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (!script) {
      script = doc.createElement("script");
      script.id = SCRIPT_ID;
      script.src = `${TURNSTILE_SCRIPT}?render=explicit`;
      script.async = true;
      doc.head.appendChild(script);
    }
    script.addEventListener("load", render);
  }

  return {
    unmount() {
      cancelled = true;
      script?.removeEventListener("load", render);
      if (widgetId !== undefined) win.turnstile?.remove(widgetId);
      widgetId = undefined;
    },
  };
}
