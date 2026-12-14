"use client";

import { useId, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, X } from "lucide-react";
import { WhatsAppConfirm } from "./whatsapp-confirm";
import { track } from "@/lib/analytics";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Honeypot, inputClass } from "@/components/forms/field";
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from "@/lib/image-validation";

type Done = { whatsappUrl: string | null; message: string };

/** Compress big screenshots in the browser (keeps uploads well under serverless body limits). */
async function compress(file: File): Promise<File> {
  if (file.size <= 600 * 1024) return file;
  const { default: imageCompression } = await import("browser-image-compression");
  return imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: 1600,
    useWebWorker: true,
    fileType: "image/jpeg",
  });
}

/**
 * Step 3: "I've paid". Customer enters the 12-digit UTR (+ optional screenshot); the order is
 * saved as "payment submitted" FIRST, then WhatsApp opens with the pre-filled confirmation.
 */
export function PaymentConfirmForm({
  orderId,
  initialUtr,
  mode = "submit",
}: {
  orderId: string;
  initialUtr?: string;
  mode?: "submit" | "update";
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const ids = { utr: useId(), file: useId() };
  const [utr, setUtr] = useState(initialUtr ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const utrValid = /^\d{12}$/.test(utr);

  function pickFile(f: File | undefined) {
    setError(null);
    if (!f) return setFile(null);
    if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(f.type)) {
      setError("Screenshot must be a JPG, PNG or WEBP image.");
      return setFile(null);
    }
    if (f.size > MAX_UPLOAD_BYTES) {
      setError("Screenshot must be 5 MB or smaller.");
      return setFile(null);
    }
    setFile(f);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!utrValid) {
      setError("Enter the 12-digit UTR / UPI reference number from your payment receipt.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("utr", utr);
      const hp = (formRef.current?.elements.namedItem("website") as HTMLInputElement | null)?.value;
      if (hp) body.set("website", hp);
      if (file) body.set("screenshot", await compress(file), file.name.replace(/\.\w+$/, ".jpg"));
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/payment`, {
        method: "POST",
        body,
      });
      const data = (await res.json()) as {
        ok: boolean;
        message: string;
        whatsappUrl?: string | null;
      };
      if (!data.ok) {
        setError(data.message);
        return;
      }
      setDone({ whatsappUrl: data.whatsappUrl ?? null, message: data.message });
      router.refresh();
      // Saved first — now hand over to WhatsApp (navigation, so popup blockers don't interfere).
      if (data.whatsappUrl) {
        track("whatsapp_confirm_click", { transaction_id: orderId, method: "auto" });
        window.location.assign(data.whatsappUrl);
      }
    } catch {
      setError("Network error — please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4 rounded-xl border border-success/40 bg-success/5 p-5" role="status">
        <p className="flex items-center gap-2 font-semibold text-success">
          <Check className="size-5" aria-hidden /> Payment details saved.
        </p>
        <p className="text-sm">
          Last step: send us the pre-filled WhatsApp message so we can verify your payment. Your
          order is confirmed once we verify it.
        </p>
        <WhatsAppConfirm url={done.whatsappUrl} message={done.message} />
      </div>
    );
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="relative space-y-4">
      <div className="flex flex-col gap-1">
        <label htmlFor={ids.utr} className="text-sm font-medium">
          UPI transaction ID (UTR)
        </label>
        <input
          id={ids.utr}
          value={utr}
          onChange={(e) => setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))}
          inputMode="numeric"
          autoComplete="off"
          maxLength={12}
          placeholder="12-digit number"
          aria-invalid={utr.length > 0 && !utrValid}
          aria-describedby={`${ids.utr}-hint`}
          className={`${inputClass} h-12 font-mono tracking-widest`}
        />
        <p id={`${ids.utr}-hint`} className="text-xs text-muted-foreground">
          Find it in your UPI app under the payment details — called UTR, UPI Ref No. or Transaction
          ID ({utr.length}/12).
        </p>
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium" id={`${ids.file}-label`}>
          Payment screenshot{" "}
          <span className="font-normal text-muted-foreground">
            (optional, JPG/PNG/WEBP, max 5 MB)
          </span>
        </span>
        {file ? (
          <div className="flex items-center justify-between gap-2 rounded-lg border bg-background p-3 text-sm">
            <span className="truncate">{file.name}</span>
            <button
              type="button"
              onClick={() => setFile(null)}
              className="inline-flex size-9 items-center justify-center rounded-full hover:bg-secondary"
              aria-label="Remove screenshot"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ) : (
          <label
            htmlFor={ids.file}
            className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-sm hover:border-primary has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring"
          >
            <ImagePlus className="size-5" aria-hidden />
            Choose screenshot
            <input
              id={ids.file}
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              className="sr-only"
              aria-labelledby={`${ids.file}-label`}
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
          </label>
        )}
      </div>

      <Honeypot />

      <div aria-live="assertive">
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
      </div>

      <Button type="submit" variant="whatsapp" size="lg" className="w-full" disabled={busy}>
        {busy ? (
          <Loader2 className="animate-spin" aria-hidden />
        ) : (
          <WhatsAppIcon className="size-5" />
        )}
        {busy
          ? "Saving…"
          : mode === "update"
            ? "Update UTR & re-send on WhatsApp"
            : "I've Paid – Confirm on WhatsApp"}
      </Button>
    </form>
  );
}
