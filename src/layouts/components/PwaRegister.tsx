"use client";

import { useEffect } from "react";

/**
 * Registers the service worker (production only) so the site can be installed as a phone app and its pages open without a connection.
 * Once per visit, while online and inside the signed-in app, it asks the worker to keep the main pages for offline use.
 */
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").then(async () => {
      try {
        const inApp = /^\/(dashboard|workouts?|history|exercises|food|stock|body|programs|plan|gyms|community|more|settings)(\/|$)/.test(location.pathname);
        if (!inApp || !navigator.onLine || sessionStorage.getItem("charge-warm") === "1") return;
        const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
        if (nav.connection?.saveData) return;
        const reg = await navigator.serviceWorker.ready;
        // the flag is set only when the request is really sent (a page left or reloaded before that tries again)
        window.setTimeout(() => {
          if (!navigator.onLine || sessionStorage.getItem("charge-warm") === "1") return;
          sessionStorage.setItem("charge-warm", "1");
          reg.active?.postMessage({ type: "warm", paths: [location.pathname] });
        }, 3000);
      } catch { /* not critical */ }
    }).catch(() => { /* not critical */ });
  }, []);
  return null;
}
