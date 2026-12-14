import { ChevronDown } from "lucide-react";
import type { FaqItem } from "@/lib/schemas/common";

/**
 * Accessible FAQ accordion using native <details> (works without JS, answers stay in the HTML
 * for crawlers). The visible Q&A text is the same data used for FAQPage JSON-LD.
 */
export function FaqList({
  faqs,
  headingLevel = "h3",
}: {
  faqs: FaqItem[];
  headingLevel?: "h2" | "h3";
}) {
  const Q = headingLevel;
  return (
    <div className="divide-y rounded-xl border bg-card">
      {faqs.map((f) => (
        <details key={f.question} className="group px-4 py-1 md:px-5">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden">
            <Q className="font-sans text-base font-medium">{f.question}</Q>
            <ChevronDown
              className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <p className="pb-4 leading-relaxed text-muted-foreground">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
