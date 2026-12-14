/**
 * SEO smoke test against a running site. Crawls every URL in /sitemap.xml and checks:
 *  - 200 status, exactly one <h1>, <title> ≤ 60 chars, meta description 50–160 chars
 *  - self-referencing canonical, hreflang x-default, og:image present
 *  - every JSON-LD block parses; no "[placeholder]" text leaks into HTML
 *  - every <img> has an alt attribute
 * Also checks robots.txt, llms.txt, llms-full.txt and the Merchant feed respond.
 *
 *   npm run seo:check -- http://localhost:3000
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
const attr = (html: string, re: RegExp) => {
  const m = re.exec(html);
  return m ? decode(m[1]!) : undefined;
};

async function main() {
  const problems: string[] = [];
  const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
  const siteOrigin = /<loc>(https?:\/\/[^/<]+)/.exec(sitemap)?.[1] ?? base;
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) =>
    m[1]!.replace(siteOrigin, base),
  );
  const imageCount = (sitemap.match(/<image:loc>/g) ?? []).length;
  console.log(`sitemap: ${urls.length} URLs, ${imageCount} images`);

  for (const url of urls) {
    const res = await fetch(url);
    const html = await res.text();
    const path = url.replace(base, "") || "/";
    const p = (msg: string) => problems.push(`${path}: ${msg}`);
    if (res.status !== 200) p(`status ${res.status}`);
    const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
    if (h1 !== 1) p(`${h1} <h1> elements`);
    const title = attr(html, /<title>([^<]*)<\/title>/);
    if (!title) p("missing <title>");
    else if (title.length > 60) p(`title ${title.length} chars: "${title}"`);
    const desc = attr(html, /<meta name="description" content="([^"]*)"/);
    if (!desc) p("missing meta description");
    else if (desc.length < 50 || desc.length > 160) p(`description ${desc.length} chars`);
    const canonical = attr(html, /<link rel="canonical" href="([^"]*)"/);
    if (!canonical) p("missing canonical");
    else if (canonical.replace(siteOrigin, base).replace(/\/$/, "") !== url.replace(/\/$/, ""))
      p(`canonical ${canonical} ≠ URL`);
    if (!/hrefLang="x-default"|hreflang="x-default"/i.test(html)) p("missing hreflang x-default");
    if (!/<meta property="og:image"/.test(html)) p("missing og:image");
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        JSON.parse(m[1]!);
      } catch {
        p("invalid JSON-LD");
      }
    }
    const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
    const leak =
      /\[(founder|founding|city|address|email|instagram|facebook|yourupi|pincode|state|91X)[^\]]*\]/.exec(
        text,
      );
    if (leak) p(`placeholder leak "${leak[0]}"`);
    const noAlt = (html.match(/<img(?![^>]*\balt=)[^>]*>/g) ?? []).length;
    if (noAlt) p(`${noAlt} <img> without alt`);
  }

  for (const path of ["/robots.txt", "/llms.txt", "/llms-full.txt", "/feeds/google-merchant.xml"]) {
    const res = await fetch(`${base}${path}`);
    if (res.status !== 200) problems.push(`${path}: status ${res.status}`);
  }

  if (problems.length) {
    console.error(`\n${problems.length} problem(s):\n- ${problems.join("\n- ")}`);
    process.exit(1);
  }
  console.log(`All ${urls.length} pages passed.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
