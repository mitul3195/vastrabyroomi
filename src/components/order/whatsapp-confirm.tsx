"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";

/** "Confirm on WhatsApp" button + the exact pre-filled message (viewable and copyable). */
export function WhatsAppConfirm({
  url,
  message,
  label = "Confirm on WhatsApp",
}: {
  url: string | null;
  message: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      {url ? (
        <Button asChild variant="whatsapp" size="lg" className="w-full">
          <a href={url} data-track="whatsapp_confirm_click">
            <WhatsAppIcon className="size-5" /> {label}
          </a>
        </Button>
      ) : (
        <p className="text-sm font-medium text-destructive">
          The store&apos;s WhatsApp number isn&apos;t configured yet — copy the message below and
          send it to us.
        </p>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer py-2 font-medium">See or copy the message</summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-background p-3 text-xs whitespace-pre-wrap">
          {message}
        </pre>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="mt-2"
          onClick={() =>
            navigator.clipboard.writeText(message).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? (
            <Check className="size-4" aria-hidden />
          ) : (
            <Copy className="size-4" aria-hidden />
          )}
          {copied ? "Copied" : "Copy message"}
        </Button>
        <span className="sr-only" aria-live="polite">
          {copied ? "Message copied" : ""}
        </span>
      </details>
    </div>
  );
}
