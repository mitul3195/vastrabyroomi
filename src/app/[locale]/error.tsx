"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { brandWhatsAppUrl } from "@/lib/whatsapp";

/** Friendly error screen inside the site shell; reports the error (no personal data). */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void fetch("/api/client-errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: error.message.slice(0, 1000),
        digest: error.digest,
        path: window.location.pathname,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <div className="container-page py-16 text-center md:py-24">
      <p className="text-sm font-medium tracking-[0.2em] text-gold-text uppercase">
        Something went wrong
      </p>
      <h1 className="mt-2 text-3xl font-semibold text-primary md:text-5xl">
        Sorry, this page didn&apos;t load
      </h1>
      <p className="mx-auto mt-4 max-w-md text-muted-foreground">
        Please try again. If you were placing an order, nothing has been charged — your cart is
        saved.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Button asChild variant="whatsapp">
          <a
            href={brandWhatsAppUrl(
              "Hi Vastra By RooMi, a page on your website didn't load for me.",
            )}
            rel="noopener"
          >
            <WhatsAppIcon className="size-5" /> Tell us on WhatsApp
          </a>
        </Button>
      </div>
      {error.digest && (
        <p className="mt-6 text-xs text-muted-foreground">Reference: {error.digest}</p>
      )}
    </div>
  );
}
