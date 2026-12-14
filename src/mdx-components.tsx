import type { MDXComponents } from "mdx/types";
import Link from "next/link";

/**
 * Styles for MDX blog bodies. Article <h1> comes from the page, so MDX starts at ## (h2).
 * Internal links use next/link; external links open safely.
 */
const components: MDXComponents = {
  h2: (p) => <h2 className="mt-10 mb-3 scroll-mt-24 text-2xl font-semibold text-primary" {...p} />,
  h3: (p) => <h3 className="mt-6 mb-2 font-sans text-lg font-semibold" {...p} />,
  p: (p) => <p className="my-4 leading-relaxed" {...p} />,
  ul: (p) => <ul className="my-4 list-disc space-y-1.5 pl-6" {...p} />,
  ol: (p) => <ol className="my-4 list-decimal space-y-1.5 pl-6" {...p} />,
  strong: (p) => <strong className="font-semibold text-foreground" {...p} />,
  blockquote: (p) => (
    <blockquote className="my-6 border-l-4 border-gold bg-accent/60 px-4 py-3" {...p} />
  ),
  table: (p) => (
    <div className="my-6 overflow-x-auto rounded-xl border">
      <table className="w-full text-sm" {...p} />
    </div>
  ),
  thead: (p) => <thead className="bg-secondary text-left" {...p} />,
  th: (p) => <th className="px-3 py-2 font-semibold" {...p} />,
  td: (p) => <td className="border-t px-3 py-2 align-top" {...p} />,
  a: ({ href = "", ...p }) =>
    href.startsWith("/") ? (
      <Link href={href} className="text-primary underline underline-offset-4" {...p} />
    ) : (
      <a
        href={href}
        target="_blank"
        rel="noopener"
        className="text-primary underline underline-offset-4"
        {...p}
      />
    ),
};

export function useMDXComponents(): MDXComponents {
  return components;
}
