import { serializeJsonLd, type JsonLd as JsonLdData } from "@/lib/jsonld";

/** Renders one or more JSON-LD objects; null entries (e.g. no store address yet) are skipped. */
export function JsonLd({ data }: { data: JsonLdData | null | (JsonLdData | null)[] }) {
  const items = (Array.isArray(data) ? data : [data]).filter((d): d is JsonLdData => d !== null);
  if (!items.length) return null;
  return (
    <script
      type="application/ld+json"
      // Safe: serializeJsonLd escapes "<" so the payload can never break out of the script tag.
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(items.length === 1 ? items[0]! : items) }}
    />
  );
}
