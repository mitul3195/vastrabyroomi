"use client";

import { useEffect, useSyncExternalStore } from "react";
import Script from "next/script";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import {
  GA4_ID,
  readConsent,
  track,
  writeConsent,
  type AnalyticsEvent,
  type Consent,
} from "@/lib/analytics";

function subscribe(cb: () => void) {
  window.addEventListener("vbr-consent", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("vbr-consent", cb);
    window.removeEventListener("storage", cb);
  };
}

/**
 * Cookie notice + GA4 loader. Renders nothing at all unless NEXT_PUBLIC_GA4_ID is set.
 * gtag.js is loaded ONLY after the visitor clicks "Accept"; advertising storage stays denied.
 * Elements with data-track="<event>" (and optional data-track-params='{"k":"v"}') are tracked
 * on click, so server components can be instrumented without client code.
 */
export function Analytics() {
  const consent = useSyncExternalStore<Consent | null | "pending">(
    subscribe,
    readConsent,
    () => "pending",
  );

  useEffect(() => {
    if (!GA4_ID) return;
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-track]");
      if (!el) return;
      let params: Record<string, unknown> = {};
      try {
        params = el.dataset.trackParams ? JSON.parse(el.dataset.trackParams) : {};
      } catch {
        params = {};
      }
      track(el.dataset.track as AnalyticsEvent, params);
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);

  if (!GA4_ID || consent === "pending") return null;

  return (
    <>
      {consent === "granted" && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`}
            strategy="afterInteractive"
          />
          <Script id="ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;
gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'granted'});
gtag('js',new Date());gtag('config','${GA4_ID}');`}
          </Script>
        </>
      )}
      {consent === null && (
        <div
          role="region"
          aria-label="Cookie preferences"
          className="fixed inset-x-3 bottom-[calc(var(--bottom-bar-height)+env(safe-area-inset-bottom)+0.75rem)] z-50 rounded-xl border bg-background p-4 shadow-xl md:right-auto md:bottom-4 md:left-4 md:max-w-md"
        >
          <p className="text-sm">
            We&apos;d like to use analytics cookies to understand how the site is used and improve
            it. No advertising cookies. See our{" "}
            <Link href="/privacy-policy" className="text-primary underline">
              privacy policy
            </Link>
            .
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => writeConsent("granted")}>
              Accept analytics
            </Button>
            <Button size="sm" variant="outline" onClick={() => writeConsent("denied")}>
              Decline
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/** Fire an event once when a page/section mounts (e.g. view_item, begin_checkout). */
export function TrackOnMount({
  event,
  params,
}: {
  event: AnalyticsEvent;
  params?: Record<string, unknown>;
}) {
  const consent = useSyncExternalStore<Consent | null | "pending">(
    subscribe,
    readConsent,
    () => "pending",
  );
  const key = JSON.stringify(params ?? {});
  useEffect(() => {
    if (consent !== "granted") return;
    // gtag may still be loading right after consent; retry briefly.
    let tries = 0;
    const id = setInterval(() => {
      if (window.gtag || ++tries > 20) {
        clearInterval(id);
        track(event, JSON.parse(key));
      }
    }, 250);
    return () => clearInterval(id);
  }, [consent, event, key]);
  return null;
}
