/**
 * Renders admin-entered "markdown-lite" text safely: blank-line separated paragraphs and
 * "- " bullet lists. Output is React text nodes only — no HTML is ever injected.
 */
export function PlainText({ text, className }: { text: string; className?: string }) {
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  return (
    <div className={className}>
      {blocks.map((block, i) => {
        const lines = block.split("\n");
        if (lines.every((l) => l.trim().startsWith("- "))) {
          return (
            <ul key={i} className="my-3 list-disc space-y-1 pl-5">
              {lines.map((l, j) => (
                <li key={j}>{l.trim().slice(2)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="my-3 leading-relaxed">
            {block}
          </p>
        );
      })}
    </div>
  );
}
