import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export function SectionHeading({
  id,
  title,
  eyebrow,
  action,
}: {
  id: string;
  title: string;
  eyebrow?: string;
  action?: { href: string; label: ReactNode };
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="text-xs font-medium tracking-[0.2em] text-gold-text uppercase">{eyebrow}</p>
        )}
        <h2 id={id} className="mt-1 text-2xl font-semibold md:text-3xl">
          {title}
        </h2>
      </div>
      {action && (
        <Link
          href={action.href}
          className="inline-flex min-h-11 shrink-0 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
