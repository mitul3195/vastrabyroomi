import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { siteConfig } from "@/config/site";
import { getRepositories } from "./repositories";
import { productImageFileId } from "./files";

/**
 * Shared Open Graph card renderer (1200×630). Fonts are embedded from @fontsource (.woff — the
 * renderer can't read woff2); Poppins' Devanagari subset is added because ₹ lives there.
 */
export const OG_SIZE = { width: 1200, height: 630 };
const MAROON = "#7a1e34";
const CREAM = "#fbf7f0";
const GOLD = "#c8a24c";

const nm = (...p: string[]) => path.join(process.cwd(), "node_modules", "@fontsource", ...p);
let fontsPromise: Promise<
  { name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" }[]
> | null = null;

function loadFonts() {
  fontsPromise ??= Promise.all([
    readFile(nm("playfair-display", "files", "playfair-display-latin-700-normal.woff")).then(
      (data) => ({ name: "Playfair", data, weight: 700 as const, style: "normal" as const }),
    ),
    readFile(nm("poppins", "files", "poppins-latin-400-normal.woff")).then((data) => ({
      name: "Poppins",
      data,
      weight: 400 as const,
      style: "normal" as const,
    })),
    readFile(nm("poppins", "files", "poppins-latin-600-normal.woff")).then((data) => ({
      name: "Poppins",
      data,
      weight: 600 as const,
      style: "normal" as const,
    })),
    // Separate family: the OG renderer only falls back across DIFFERENT family names (₹ lives here).
    readFile(nm("poppins", "files", "poppins-devanagari-400-normal.woff")).then((data) => ({
      name: "PoppinsDeva",
      data,
      weight: 400 as const,
      style: "normal" as const,
    })),
    readFile(nm("poppins", "files", "poppins-devanagari-600-normal.woff")).then((data) => ({
      name: "PoppinsDeva",
      data,
      weight: 600 as const,
      style: "normal" as const,
    })),
  ]);
  return fontsPromise;
}

/** Load a product image (static file, uploaded file, or remote URL) as a PNG data URI. */
export async function imageAsPngDataUri(
  src: string,
  width: number,
  height: number,
): Promise<string | null> {
  try {
    let input: Buffer | undefined;
    const fileId = productImageFileId(src);
    if (/^https?:\/\//.test(src)) {
      const res = await fetch(src, { signal: AbortSignal.timeout(5000) });
      if (res.ok) input = Buffer.from(await res.arrayBuffer());
    } else if (fileId) {
      const f = await getRepositories().files.get("product-images", fileId);
      if (f) input = Buffer.from(f.data);
    } else if (src.startsWith("/")) {
      input = await readFile(path.join(process.cwd(), "public", src));
    }
    if (!input) return null;
    const png = await sharp(input).resize(width, height, { fit: "cover" }).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function renderOgCard(opts: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  price?: string;
  mrp?: string;
  imageDataUri?: string | null;
}): Promise<ImageResponse> {
  const fonts = await loadFonts();
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: CREAM,
        fontFamily: "Poppins, PoppinsDeva",
      }}
    >
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 56px 56px 64px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontFamily: "Playfair", fontSize: 34, color: MAROON, display: "flex" }}>
            Vastra&nbsp;<span style={{ color: "#7d5f1a" }}>By</span>&nbsp;RooMi
          </div>
          <div style={{ marginTop: 6, fontSize: 16, letterSpacing: 5, color: "#66545a" }}>
            {siteConfig.tagline.toUpperCase()}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 22, fontWeight: 600, color: "#7d5f1a", letterSpacing: 3 }}>
            {opts.eyebrow.toUpperCase()}
          </div>
          <div
            style={{
              marginTop: 12,
              fontFamily: "Playfair",
              fontSize: opts.title.length > 40 ? 52 : 62,
              lineHeight: 1.1,
              color: MAROON,
            }}
          >
            {opts.title}
          </div>
          {opts.subtitle && (
            <div style={{ marginTop: 18, fontSize: 26, color: "#4a3a40", lineHeight: 1.35 }}>
              {opts.subtitle}
            </div>
          )}
          {opts.price && (
            <div style={{ marginTop: 26, display: "flex", alignItems: "baseline", gap: 18 }}>
              <div style={{ fontSize: 54, fontWeight: 600, color: "#2b1b20" }}>{opts.price}</div>
              {opts.mrp && (
                <div style={{ fontSize: 30, color: "#8a7a80", textDecoration: "line-through" }}>
                  {opts.mrp}
                </div>
              )}
            </div>
          )}
        </div>
        <div style={{ display: "flex", fontSize: 20, color: "#4a3a40" }}>
          Pay with UPI · Confirm on WhatsApp · Ships across India
        </div>
      </div>
      {opts.imageDataUri ? (
        // eslint-disable-next-line @next/next/no-img-element -- rendered by the OG image renderer, not the browser
        <img
          src={opts.imageDataUri}
          width={460}
          height={630}
          alt=""
          style={{ objectFit: "cover" }}
        />
      ) : (
        <div style={{ width: 24, background: GOLD, display: "flex" }} />
      )}
    </div>,
    { ...OG_SIZE, fonts },
  );
}
