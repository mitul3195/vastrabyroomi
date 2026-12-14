import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/common/breadcrumbs";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Page header for content pages: breadcrumbs, single H1, answer-first lede, last-updated date. */
export function ContentHeader({
  title,
  lede,
  crumbs,
  updated,
  eyebrow,
}: {
  title: string;
  lede?: ReactNode;
  crumbs: Crumb[];
  updated?: string;
  eyebrow?: string;
}) {
  return (
    <header className="max-w-3xl">
      <Breadcrumbs items={crumbs} />
      {eyebrow && (
        <p className="mt-6 text-xs font-medium tracking-[0.2em] text-gold-text uppercase">
          {eyebrow}
        </p>
      )}
      <h1
        className={cn("text-3xl font-semibold text-primary md:text-5xl", eyebrow ? "mt-2" : "mt-6")}
      >
        {title}
      </h1>
      {lede && <div className="mt-4 text-lg leading-relaxed text-muted-foreground">{lede}</div>}
      {updated && (
        <p className="mt-3 text-sm text-muted-foreground">
          Last updated <time dateTime={updated}>{formatDate(updated)}</time>
        </p>
      )}
    </header>
  );
}

/**
 * Answer-first section (AEO): a question heading, a concise 40–60-word direct answer, then detail.
 * Answer engines and featured snippets extract the first paragraph under a question heading.
 */
export function Answer({
  id,
  question,
  answer,
  children,
  level = 2,
}: {
  id: string;
  question: string;
  answer: ReactNode;
  children?: ReactNode;
  level?: 2 | 3;
}) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <section aria-labelledby={id} className="scroll-mt-24">
      <H
        id={id}
        className={level === 2 ? "text-2xl font-semibold" : "font-sans text-lg font-semibold"}
      >
        {question}
      </H>
      <p className="mt-3 text-lg leading-relaxed">{answer}</p>
      {children && (
        <div className="mt-3 space-y-3 leading-relaxed text-muted-foreground">{children}</div>
      )}
    </section>
  );
}

export type Step = { title: string; text: ReactNode };

/** Numbered how-to steps (an <ol>, matches HowTo structured data added in Phase 8). */
export function Steps({ steps, className }: { steps: Step[]; className?: string }) {
  return (
    <ol className={cn("space-y-4", className)}>
      {steps.map((s, i) => (
        <li key={s.title} className="flex gap-4">
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground"
          >
            {i + 1}
          </span>
          <div>
            <p className="font-semibold">
              <span className="sr-only">Step {i + 1}: </span>
              {s.title}
            </p>
            <div className="mt-1 leading-relaxed text-muted-foreground">{s.text}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Two-column content layout with an optional sidebar (key facts, help). */
export function ContentLayout({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem]">
      <div className="max-w-3xl min-w-0 space-y-10">{children}</div>
      {aside && <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">{aside}</aside>}
    </div>
  );
}

export function DataTable({
  caption,
  head,
  rows,
  rowHeader = true,
}: {
  caption: string;
  head: string[];
  rows: ReactNode[][];
  rowHeader?: boolean;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-secondary text-left">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((cell, j) =>
                j === 0 && rowHeader ? (
                  <th key={j} scope="row" className="px-3 py-2 text-left align-top font-semibold">
                    {cell}
                  </th>
                ) : (
                  <td key={j} className="px-3 py-2 align-top">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const CONTENT_UPDATED = "2026-11-29";
