/**
 * SAMPLE catalog — 12 products (3 per category) used by the memory adapter, the Appwrite seed
 * script and tests. Prices, stock and copy are realistic placeholders: replace with real data
 * before launch. Images are generated placeholders (scripts/generate-placeholders.ts).
 *
 * This module must stay free of server-only imports so CLI scripts can use it.
 */
import type {
  Category,
  Product,
  ProductColor,
  ProductImage,
  ProductShade,
  ProductVariant,
  Size,
} from "@/lib/schemas/product";
import type { FaqItem } from "@/lib/schemas/common";
import { apparelSku, shadeSku } from "@/lib/catalog/variants";

const APPAREL_SIZES: Size[] = ["S", "M", "L", "XL", "XXL"];

export const PLACEHOLDER_IMAGE = { width: 1200, height: 1500, thumbWidth: 400, thumbHeight: 500 };

export function placeholderImagePath(slug: string, variant: string, thumb = false): string {
  return `/images/products/${thumb ? "thumbs/" : ""}${slug}-${variant}.webp`;
}

const CATEGORY_LABEL: Record<Category, string> = {
  kurtis: "Kurti",
  "kurta-sets": "Kurta Set",
  "short-kurtas": "Short Kurta",
  cosmetics: "Cosmetics",
};

function images(
  slug: string,
  name: string,
  category: Category,
  swatches: { slug: string; name: string }[],
): ProductImage[] {
  return swatches.map((s, i) => ({
    id: `${slug}-${s.slug}`,
    src: placeholderImagePath(slug, s.slug),
    thumbSrc: placeholderImagePath(slug, s.slug, true),
    alt: `${name} in ${s.name} – ${CATEGORY_LABEL[category]}`,
    color: s.slug,
    isMain: i === 0,
    width: PLACEHOLDER_IMAGE.width,
    height: PLACEHOLDER_IMAGE.height,
  }));
}

/** Deterministic pseudo-random stock so the seed is stable across runs. */
function stockFor(seed: string): number {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const n = h % 14; // 0..13 → some sizes sold out, some low stock
  return n === 0 ? 0 : n;
}

function apparelVariants(
  baseSku: string,
  colors: ProductColor[],
  sizes = APPAREL_SIZES,
): ProductVariant[] {
  return colors.flatMap((c) =>
    sizes.map((size) => ({
      sku: apparelSku(baseSku, c.slug, size),
      size,
      color: c.slug,
      stock: stockFor(`${baseSku}${c.slug}${size}`),
    })),
  );
}

function shadeVariants(baseSku: string, shades: ProductShade[]): ProductVariant[] {
  return shades.map((s) => ({
    sku: shadeSku(baseSku, s.slug),
    shade: s.slug,
    stock: stockFor(`${baseSku}${s.slug}`) + 5,
  }));
}

const apparelCare = [
  "Hand wash or gentle machine wash in cold water with similar colours.",
  "Use a mild detergent; do not bleach.",
  "Dry in shade, inside out, to protect the print.",
  "Warm iron on the reverse side.",
];

const commonApparelFaqs: FaqItem[] = [
  {
    question: "How do I choose my size?",
    answer:
      "Measure your bust and compare it with our size chart. If you are between two sizes, choose the larger one for a relaxed fit. Our team can also help you on WhatsApp.",
  },
  {
    question: "Can I exchange the size if it doesn't fit?",
    answer:
      "Yes. Unworn apparel with tags intact can be exchanged for a different size within 7 days of delivery. Message us on WhatsApp with your Order ID to start an exchange.",
  },
];

type Draft = Omit<
  Product,
  | "images"
  | "variants"
  | "careInstructions"
  | "specs"
  | "howToUse"
  | "skinTypes"
  | "sizes"
  | "colors"
  | "shades"
  | "tags"
  | "faqs"
  | "isFeatured"
  | "isNew"
  | "isBestSeller"
  | "isVisible"
> &
  Partial<Product>;

function apparel(
  d: Omit<Draft, "category"> & { category: Exclude<Category, "cosmetics">; colors: ProductColor[] },
): Product {
  return {
    sizes: APPAREL_SIZES,
    shades: [],
    howToUse: [],
    skinTypes: [],
    careInstructions: apparelCare,
    specs: [],
    tags: [],
    faqs: [],
    isFeatured: false,
    isNew: false,
    isBestSeller: false,
    isVisible: true,
    ...d,
    images: images(d.slug, d.name, d.category, d.colors),
    variants: apparelVariants(d.sku, d.colors),
  };
}

function cosmetic(d: Omit<Draft, "category"> & { shades: ProductShade[] }): Product {
  return {
    sizes: [],
    colors: [],
    careInstructions: [],
    specs: [],
    tags: [],
    faqs: [],
    howToUse: [],
    skinTypes: [],
    isFeatured: false,
    isNew: false,
    isBestSeller: false,
    isVisible: true,
    ...d,
    category: "cosmetics",
    images: images(d.slug, d.name, "cosmetics", d.shades),
    variants: shadeVariants(d.sku, d.shades),
  };
}

export const seedProducts: Product[] = [
  // ───────────── Kurtis ─────────────
  apparel({
    id: "prod-kurti-01",
    slug: "cotton-printed-straight-kurti",
    name: "Cotton Printed Straight Kurti",
    category: "kurtis",
    sku: "VBR-KT-001",
    pricePaise: 1299_00,
    salePaise: 899_00,
    fabric: "Cotton",
    fabricComposition: "100% cotton, 60s cambric",
    shortDescription:
      "A breathable straight-cut cotton kurti with an all-over floral print — easy office wear for hot Indian summers.",
    description:
      "Made from soft 100% cotton cambric, this straight kurti keeps you cool through long workdays. The round neck, three-quarter sleeves and side slits give it a clean, office-ready look, while the hand-block-inspired floral print keeps it cheerful.\n\nPair it with white cigarette pants or straight jeans for work, or with a palazzo for a relaxed weekend look.\n\n- Straight fit, calf length (about 44 inches)\n- Round neck with front placket\n- Three-quarter sleeves\n- Side slits for easy movement",
    colors: [
      { name: "Indigo Blue", slug: "indigo-blue", hex: "#2E3A87" },
      { name: "Mustard Yellow", slug: "mustard-yellow", hex: "#D9A21B" },
    ],
    specs: [
      { label: "Fit", value: "Straight" },
      { label: "Length", value: "Calf length, approx. 44 in" },
      { label: "Neck", value: "Round neck with placket" },
      { label: "Sleeves", value: "Three-quarter" },
      { label: "Occasion", value: "Office, daily wear" },
    ],
    tags: ["office wear", "cotton kurti", "printed", "summer"],
    faqs: [
      {
        question: "Is this cotton kurti see-through?",
        answer:
          "No. The 60s cambric cotton is opaque in both colours, so you can wear it to the office without a lining.",
      },
      ...commonApparelFaqs,
    ],
    seoTitle: "Cotton Printed Straight Kurti for Office Wear",
    metaDescription:
      "Breathable 100% cotton straight kurti with floral print, ideal for office wear. Sizes S–XXL. Pay via UPI, confirm on WhatsApp.",
    isFeatured: true,
    isBestSeller: true,
    publishedAt: "2026-09-02T10:00:00+05:30",
    contentUpdatedAt: "2026-11-20T10:00:00+05:30",
  }),
  apparel({
    id: "prod-kurti-02",
    slug: "rayon-a-line-embroidered-kurti",
    name: "Rayon A-Line Embroidered Kurti",
    category: "kurtis",
    sku: "VBR-KT-002",
    pricePaise: 1499_00,
    salePaise: 1149_00,
    fabric: "Rayon",
    fabricComposition: "100% viscose rayon, 140 GSM",
    shortDescription:
      "A fluid A-line rayon kurti with tonal thread embroidery on the yoke — smart enough for work, pretty enough for a dinner out.",
    description:
      "This A-line kurti is cut from soft viscose rayon that drapes beautifully and feels cool on the skin. Tonal thread embroidery on the yoke adds subtle detail without making it look heavy.\n\nWear it with leggings or slim pants for the office, and add jhumkas for an evening look.\n\n- A-line fit, knee to calf length (about 42 inches)\n- V-neck with embroidered yoke\n- Three-quarter sleeves",
    colors: [
      { name: "Maroon", slug: "maroon", hex: "#7A1E34" },
      { name: "Bottle Green", slug: "bottle-green", hex: "#1F5135" },
    ],
    specs: [
      { label: "Fit", value: "A-line" },
      { label: "Length", value: "Approx. 42 in" },
      { label: "Neck", value: "V-neck" },
      { label: "Work", value: "Thread embroidery on yoke" },
      { label: "Occasion", value: "Office, casual evenings" },
    ],
    tags: ["rayon kurti", "embroidered", "a-line"],
    faqs: [
      {
        question: "Does rayon shrink after washing?",
        answer:
          "Rayon can shrink slightly if washed in hot water. Wash it cold, by hand or on a gentle cycle, and dry it in shade to keep the original fit.",
      },
      ...commonApparelFaqs,
    ],
    isNew: true,
    publishedAt: "2026-11-10T10:00:00+05:30",
    contentUpdatedAt: "2026-11-10T10:00:00+05:30",
  }),
  apparel({
    id: "prod-kurti-03",
    slug: "georgette-flared-anarkali-kurti",
    name: "Georgette Flared Anarkali Kurti",
    category: "kurtis",
    sku: "VBR-KT-003",
    pricePaise: 2199_00,
    salePaise: 1699_00,
    fabric: "Georgette",
    fabricComposition: "Poly-georgette with cotton lining",
    shortDescription:
      "A flowing, fully lined Anarkali kurti in lightweight georgette with gota detailing — made for festive days and family functions.",
    description:
      "Twirl-worthy and light, this Anarkali kurti is made from poly-georgette with a soft cotton lining so it feels comfortable all day. Gota-patti detailing at the neckline and hem catches the light beautifully at festive gatherings.\n\nStyle it with churidar leggings and a contrast dupatta.\n\n- Flared Anarkali fit, ankle length (about 50 inches)\n- Fully lined in cotton\n- Gota-patti detailing on neck and hem",
    colors: [
      { name: "Peach", slug: "peach", hex: "#F2A88A" },
      { name: "Navy Blue", slug: "navy-blue", hex: "#1E2A4A" },
    ],
    specs: [
      { label: "Fit", value: "Flared Anarkali" },
      { label: "Length", value: "Ankle length, approx. 50 in" },
      { label: "Lining", value: "Cotton" },
      { label: "Work", value: "Gota-patti" },
      { label: "Occasion", value: "Festive, functions" },
    ],
    tags: ["festive", "anarkali", "georgette"],
    faqs: [
      {
        question: "Is the Anarkali kurti lined?",
        answer:
          "Yes, it is fully lined with soft cotton, so it is not see-through and feels comfortable on the skin.",
      },
      {
        question: "How should I wash a georgette kurti?",
        answer:
          "Dry clean is recommended for the first wash. After that, gentle hand wash in cold water and dry flat in shade to protect the gota work.",
      },
      ...commonApparelFaqs,
    ],
    careInstructions: [
      "Dry clean recommended for the first wash.",
      "Afterwards, hand wash gently in cold water.",
      "Dry flat in shade.",
      "Low iron on the reverse; avoid ironing directly on gota work.",
    ],
    isFeatured: true,
    publishedAt: "2026-10-05T10:00:00+05:30",
    contentUpdatedAt: "2026-11-18T10:00:00+05:30",
  }),

  // ───────────── 3-Piece Kurta Sets ─────────────
  apparel({
    id: "prod-set-01",
    slug: "cotton-floral-3-piece-kurta-set",
    name: "Cotton Floral Kurta, Pant & Dupatta Set",
    category: "kurta-sets",
    sku: "VBR-KS-001",
    pricePaise: 2499_00,
    salePaise: 1899_00,
    fabric: "Cotton",
    fabricComposition: "Kurta & pant: 100% cotton; dupatta: cotton mulmul",
    shortDescription:
      "A ready-to-wear 3-piece set: floral cotton kurta, matching straight pants and a soft mulmul dupatta.",
    description:
      "Everything you need in one box. This 3-piece kurta set pairs a straight floral cotton kurta with matching straight pants (elasticated waist with drawstring) and a feather-light cotton mulmul dupatta with lace edging.\n\nIdeal for daily wear, office days and small family get-togethers.\n\n- Kurta: straight fit, approx. 44 in, round neck\n- Pant: straight, elasticated waist with drawstring, pockets\n- Dupatta: cotton mulmul, approx. 2.25 m",
    colors: [
      { name: "Blush Pink", slug: "blush-pink", hex: "#E58FA8" },
      { name: "Sky Blue", slug: "sky-blue", hex: "#7FB3D5" },
    ],
    specs: [
      { label: "Set contents", value: "Kurta, pant, dupatta" },
      { label: "Kurta length", value: "Approx. 44 in" },
      { label: "Pant", value: "Straight, elasticated waist, pockets" },
      { label: "Dupatta", value: "Cotton mulmul, approx. 2.25 m" },
      { label: "Occasion", value: "Daily, office, family functions" },
    ],
    tags: ["3 piece kurta set", "cotton", "floral", "dupatta set"],
    faqs: [
      {
        question: "What is included in this 3-piece kurta set?",
        answer:
          "You get a kurta, matching straight pants with pockets, and a cotton mulmul dupatta — a complete outfit, ready to wear.",
      },
      ...commonApparelFaqs,
    ],
    isBestSeller: true,
    publishedAt: "2026-08-20T10:00:00+05:30",
    contentUpdatedAt: "2026-11-15T10:00:00+05:30",
  }),
  apparel({
    id: "prod-set-02",
    slug: "chanderi-silk-festive-kurta-set",
    name: "Chanderi Silk Festive 3-Piece Kurta Set",
    category: "kurta-sets",
    sku: "VBR-KS-002",
    pricePaise: 3999_00,
    salePaise: 3199_00,
    fabric: "Chanderi",
    fabricComposition: "Chanderi silk-cotton kurta and dupatta; cotton-silk pant; cotton lining",
    shortDescription:
      "A festive Chanderi silk-cotton kurta set with zari buttis, straight pants and a zari-bordered dupatta — made for Diwali, weddings and pujas.",
    description:
      "Our most-loved festive look. The kurta is woven in lightweight Chanderi silk-cotton with zari buttis and is lined in cotton for comfort. It comes with straight cotton-silk pants and a matching Chanderi dupatta with a woven zari border.\n\n- Kurta: straight fit, approx. 46 in, lined\n- Pant: straight, partially elasticated waist\n- Dupatta: Chanderi with zari border, approx. 2.4 m",
    colors: [
      { name: "Antique Gold", slug: "antique-gold", hex: "#B8923F" },
      { name: "Wine", slug: "wine", hex: "#6A1B2E" },
    ],
    specs: [
      { label: "Set contents", value: "Kurta, pant, dupatta" },
      { label: "Kurta length", value: "Approx. 46 in" },
      { label: "Lining", value: "Cotton" },
      { label: "Work", value: "Woven zari buttis and border" },
      { label: "Occasion", value: "Festive, weddings, pujas" },
    ],
    tags: ["festive kurta set", "chanderi", "wedding", "diwali"],
    faqs: [
      {
        question: "Is Chanderi silk heavy to wear?",
        answer:
          "No. Chanderi is a light, slightly sheer silk-cotton weave, so this set feels much lighter than pure silk. The kurta is lined for comfort and coverage.",
      },
      ...commonApparelFaqs,
    ],
    careInstructions: [
      "Dry clean only.",
      "Store folded in a muslin cloth, away from direct sunlight.",
      "Steam iron on low heat; avoid ironing directly on zari.",
    ],
    isFeatured: true,
    isNew: true,
    publishedAt: "2026-11-15T10:00:00+05:30",
    contentUpdatedAt: "2026-11-15T10:00:00+05:30",
  }),
  apparel({
    id: "prod-set-03",
    slug: "rayon-kurta-palazzo-dupatta-set",
    name: "Rayon Straight Kurta with Palazzo & Dupatta",
    category: "kurta-sets",
    sku: "VBR-KS-003",
    pricePaise: 2299_00,
    fabric: "Rayon",
    fabricComposition: "Kurta & palazzo: viscose rayon; dupatta: chiffon",
    shortDescription:
      "A relaxed rayon kurta with wide palazzo pants and a printed chiffon dupatta — comfortable, flowy and easy to style.",
    description:
      "This 3-piece set is all about comfort. The straight rayon kurta has a mandarin collar and a printed hem, paired with wide-leg palazzos and a printed chiffon dupatta.\n\n- Kurta: straight, approx. 44 in, mandarin collar\n- Palazzo: wide-leg, fully elasticated waist\n- Dupatta: printed chiffon, approx. 2.25 m",
    colors: [
      { name: "Teal", slug: "teal", hex: "#1C6E6E" },
      { name: "Lavender", slug: "lavender", hex: "#A88BC7" },
    ],
    specs: [
      { label: "Set contents", value: "Kurta, palazzo, dupatta" },
      { label: "Kurta length", value: "Approx. 44 in" },
      { label: "Neck", value: "Mandarin collar" },
      { label: "Bottom", value: "Wide-leg palazzo, elasticated waist" },
      { label: "Occasion", value: "Casual, day events" },
    ],
    tags: ["kurta palazzo set", "rayon", "3 piece"],
    faqs: commonApparelFaqs,
    isNew: true,
    publishedAt: "2026-11-01T10:00:00+05:30",
    contentUpdatedAt: "2026-11-01T10:00:00+05:30",
  }),

  // ───────────── Short Kurtas ─────────────
  apparel({
    id: "prod-short-01",
    slug: "cotton-block-print-short-kurta",
    name: "Cotton Block Print Short Kurta",
    category: "short-kurtas",
    sku: "VBR-SK-001",
    pricePaise: 899_00,
    salePaise: 699_00,
    fabric: "Cotton",
    fabricComposition: "100% cotton",
    shortDescription:
      "A hip-length cotton short kurta with a classic block print — the easiest way to dress up your jeans.",
    description:
      "Our best-selling short kurta is cut to hip length so it sits perfectly over jeans, trousers or skirts. The soft cotton and classic block print make it an everyday favourite for college and casual outings.\n\n- Straight fit, hip length (about 30 inches)\n- Notched round neck\n- Three-quarter sleeves with printed cuffs",
    colors: [
      { name: "Ivory White", slug: "ivory-white", hex: "#F5F1E8" },
      { name: "Rust", slug: "rust", hex: "#B5502B" },
    ],
    specs: [
      { label: "Fit", value: "Straight" },
      { label: "Length", value: "Hip length, approx. 30 in" },
      { label: "Neck", value: "Notched round neck" },
      { label: "Pairs with", value: "Jeans, trousers, skirts" },
      { label: "Occasion", value: "College, casual" },
    ],
    tags: ["short kurta with jeans", "cotton", "block print"],
    faqs: [
      {
        question: "What should I wear with a short kurta?",
        answer:
          "Short kurtas pair best with straight or skinny jeans, cigarette pants or a flared skirt. Add kolhapuris or white sneakers for a casual look.",
      },
      ...commonApparelFaqs,
    ],
    isBestSeller: true,
    publishedAt: "2026-07-15T10:00:00+05:30",
    contentUpdatedAt: "2026-11-12T10:00:00+05:30",
  }),
  apparel({
    id: "prod-short-02",
    slug: "khadi-cotton-short-kurta-with-pockets",
    name: "Khadi Cotton Short Kurta with Pockets",
    category: "short-kurtas",
    sku: "VBR-SK-002",
    pricePaise: 1099_00,
    fabric: "Khadi",
    fabricComposition: "Handspun khadi cotton",
    shortDescription:
      "A textured handspun khadi short kurta with side pockets and a band collar — minimal, breathable and practical.",
    description:
      "Handspun khadi cotton has a lovely slubby texture and gets softer with every wash. This short kurta keeps it minimal with a band collar, half-button placket and two deep side pockets.\n\n- Relaxed fit, hip length (about 31 inches)\n- Band collar, half placket\n- Two side pockets",
    colors: [
      { name: "Olive Green", slug: "olive-green", hex: "#6B7A3A" },
      { name: "Natural Beige", slug: "natural-beige", hex: "#D8C3A5" },
    ],
    specs: [
      { label: "Fit", value: "Relaxed" },
      { label: "Length", value: "Approx. 31 in" },
      { label: "Neck", value: "Band collar" },
      { label: "Pockets", value: "Two side pockets" },
      { label: "Occasion", value: "Casual, travel" },
    ],
    tags: ["khadi", "short kurta", "pockets"],
    faqs: [
      {
        question: "Is khadi suitable for summer?",
        answer:
          "Yes. Handspun khadi is very breathable and absorbs sweat, which makes it one of the most comfortable fabrics for Indian summers.",
      },
      ...commonApparelFaqs,
    ],
    isNew: true,
    publishedAt: "2026-11-05T10:00:00+05:30",
    contentUpdatedAt: "2026-11-05T10:00:00+05:30",
  }),
  apparel({
    id: "prod-short-03",
    slug: "georgette-embroidered-short-kurti",
    name: "Georgette Embroidered Short Kurti",
    category: "short-kurtas",
    sku: "VBR-SK-003",
    pricePaise: 1399_00,
    salePaise: 1099_00,
    fabric: "Georgette",
    fabricComposition: "Poly-georgette with cotton-blend lining",
    shortDescription:
      "A dressy georgette short kurti with chikankari-style embroidery — pair with jeans for a smart evening look.",
    description:
      "When you want something a little dressier with jeans, reach for this lined georgette short kurti. Chikankari-style thread embroidery across the front and sleeves gives it an elegant, hand-crafted feel.\n\n- Straight fit, approx. 32 inches\n- Lined with cotton blend\n- Round neck with keyhole and tassel tie",
    colors: [
      { name: "Black", slug: "black", hex: "#1C1C1C" },
      { name: "Mint Green", slug: "mint-green", hex: "#9ED9C0" },
    ],
    specs: [
      { label: "Fit", value: "Straight" },
      { label: "Length", value: "Approx. 32 in" },
      { label: "Lining", value: "Cotton blend" },
      { label: "Work", value: "Chikankari-style embroidery" },
      { label: "Occasion", value: "Evenings, parties" },
    ],
    tags: ["short kurti", "georgette", "chikankari", "party"],
    faqs: commonApparelFaqs,
    careInstructions: [
      "Hand wash gently in cold water.",
      "Do not wring; dry flat in shade.",
      "Low iron on reverse.",
    ],
    isFeatured: true,
    publishedAt: "2026-10-12T10:00:00+05:30",
    contentUpdatedAt: "2026-10-12T10:00:00+05:30",
  }),

  // ───────────── Cosmetics ─────────────
  cosmetic({
    id: "prod-cos-01",
    slug: "long-wear-matte-liquid-lipstick",
    name: "Long-Wear Matte Liquid Lipstick",
    sku: "VBR-CS-001",
    pricePaise: 599_00,
    salePaise: 449_00,
    shortDescription:
      "A lightweight liquid lipstick that sets to a comfortable matte finish, in three shades picked for Indian skin tones.",
    description:
      "One swipe gives full colour that sets to a soft matte finish in about a minute. The formula is lightweight and transfer-resistant, so it stays put through chai and conversations.\n\nShades were chosen to flatter wheatish, dusky and deep Indian skin tones.\n\n- Net quantity: 5 ml\n- Finish: soft matte\n- Doe-foot applicator",
    shades: [
      {
        name: "Rosewood Nude",
        slug: "rosewood-nude",
        hex: "#9E5B57",
        undertone: "neutral",
        skinTones: ["light", "medium", "tan"],
      },
      {
        name: "Brick Red",
        slug: "brick-red",
        hex: "#8E2F25",
        undertone: "warm",
        skinTones: ["medium", "tan", "deep"],
      },
      {
        name: "Berry Wine",
        slug: "berry-wine",
        hex: "#6B1F3A",
        undertone: "cool",
        skinTones: ["fair", "light", "medium", "tan", "deep"],
      },
    ],
    ingredients:
      "Isododecane, Dimethicone, Trimethylsiloxysilicate, Kaolin, Silica, Tocopheryl Acetate (Vitamin E), Fragrance. May contain: CI 15850, CI 77491, CI 77492, CI 77499, CI 77891. (Sample list — replace with the exact ingredient list from the product label.)",
    howToUse: [
      "Start with clean, moisturised lips.",
      "Outline the centre of your upper lip, then follow the natural lip line.",
      "Fill in the rest of the lips and let it set for 60 seconds.",
      "Remove with an oil-based makeup remover.",
    ],
    skinTypes: ["all"],
    specs: [
      { label: "Net quantity", value: "5 ml" },
      { label: "Finish", value: "Soft matte" },
      { label: "Wear time", value: "Up to 8 hours (varies with eating and drinking)" },
    ],
    tags: ["lipstick", "matte", "indian skin tone"],
    faqs: [
      {
        question: "Which lipstick shade suits Indian skin?",
        answer:
          "Rosewood Nude suits most light-to-tan skin as an everyday nude; Brick Red flatters warm medium-to-deep skin; Berry Wine works on almost every skin tone for evenings.",
      },
      {
        question: "Will this matte lipstick dry my lips?",
        answer:
          "The formula is lightweight, but every matte lipstick can feel drying. Apply a lip balm 5 minutes before and blot it off for the most comfortable wear.",
      },
      {
        question: "Should I do a patch test?",
        answer:
          "Yes. If you have sensitive skin or allergies, apply a small amount to your inner wrist and wait 24 hours before using it on your lips. Stop use if irritation occurs.",
      },
    ],
    isFeatured: true,
    isBestSeller: true,
    publishedAt: "2026-09-10T10:00:00+05:30",
    contentUpdatedAt: "2026-11-19T10:00:00+05:30",
  }),
  cosmetic({
    id: "prod-cos-02",
    slug: "smudge-proof-intense-kajal",
    name: "Smudge-Proof Intense Kajal",
    sku: "VBR-CS-002",
    pricePaise: 349_00,
    salePaise: 299_00,
    shortDescription:
      "A creamy, deeply pigmented kajal that glides on in one stroke and stays smudge-free for hours.",
    description:
      "Intense colour in a single stroke. This twist-up kajal glides smoothly along the waterline and sets quickly so it doesn't smudge in heat and humidity. No sharpener needed.\n\n- Net quantity: 0.35 g\n- Twist-up pencil, no sharpener needed",
    shades: [
      { name: "Jet Black", slug: "jet-black", hex: "#111111", skinTones: [] },
      { name: "Deep Brown", slug: "deep-brown", hex: "#3B2418", skinTones: [] },
    ],
    ingredients:
      "Cyclopentasiloxane, Synthetic Wax, Hydrogenated Polyisobutene, Ozokerite, Tocopherol. May contain: CI 77499, CI 77491. (Sample list — replace with the exact ingredient list from the product label.)",
    howToUse: [
      "Twist up a small amount of the pencil.",
      "Gently pull down your lower eyelid and glide the kajal along the waterline.",
      "Repeat for a more intense look; smudge the outer edge for a smoky effect before it sets.",
      "Remove with a gentle eye makeup remover.",
    ],
    skinTypes: ["all", "sensitive"],
    specs: [
      { label: "Net quantity", value: "0.35 g" },
      { label: "Format", value: "Twist-up, no sharpener" },
    ],
    tags: ["kajal", "eye makeup", "smudge proof"],
    faqs: [
      {
        question: "Is this kajal safe for the waterline?",
        answer:
          "It is designed for waterline use. If you wear contact lenses or have sensitive eyes, try it first on the outer lash line and stop use if you feel irritation.",
      },
      {
        question: "How do I stop kajal from smudging?",
        answer:
          "Wipe away excess oil around the eyes before applying, let the kajal set for 30 seconds, and avoid touching your eyes. A light dusting of powder under the lower lash line also helps.",
      },
    ],
    publishedAt: "2026-08-01T10:00:00+05:30",
    contentUpdatedAt: "2026-10-01T10:00:00+05:30",
  }),
  cosmetic({
    id: "prod-cos-03",
    slug: "hydrating-liquid-foundation-indian-skin",
    name: "Hydrating Liquid Foundation for Indian Skin",
    sku: "VBR-CS-003",
    pricePaise: 899_00,
    shortDescription:
      "A lightweight, buildable liquid foundation with a natural satin finish, in four shades for fair to deep Indian skin.",
    description:
      "A breathable foundation that evens out skin tone without looking cakey. Light-to-medium coverage builds easily, and the satin finish looks like skin — not makeup.\n\nOur four shades are named by undertone (W = warm, N = neutral, C = cool) and depth, to make matching easier. See the shade guide for help.\n\n- Net quantity: 30 ml\n- Finish: natural satin\n- Coverage: light to medium, buildable",
    shades: [
      {
        name: "W110 Ivory Warm",
        slug: "w110-ivory-warm",
        hex: "#E9C9A8",
        undertone: "warm",
        skinTones: ["fair", "light"],
      },
      {
        name: "N220 Honey Beige",
        slug: "n220-honey-beige",
        hex: "#C99A6E",
        undertone: "neutral",
        skinTones: ["light", "medium"],
      },
      {
        name: "W330 Caramel Tan",
        slug: "w330-caramel-tan",
        hex: "#9C6B45",
        undertone: "warm",
        skinTones: ["medium", "tan"],
      },
      {
        name: "C440 Deep Cocoa",
        slug: "c440-deep-cocoa",
        hex: "#6A452D",
        undertone: "cool",
        skinTones: ["tan", "deep"],
      },
    ],
    ingredients:
      "Aqua, Cyclopentasiloxane, Glycerin, Titanium Dioxide, Niacinamide, Sodium Hyaluronate, Tocopheryl Acetate, Phenoxyethanol. May contain: CI 77491, CI 77492, CI 77499. (Sample list — replace with the exact ingredient list from the product label.)",
    howToUse: [
      "Shake well. Apply on clean, moisturised skin.",
      "Dot a pea-sized amount on the forehead, cheeks, nose and chin.",
      "Blend outwards with a damp sponge or brush.",
      "Build a second thin layer where you need more coverage.",
    ],
    skinTypes: ["normal", "dry", "combination"],
    specs: [
      { label: "Net quantity", value: "30 ml" },
      { label: "Finish", value: "Natural satin" },
      { label: "Coverage", value: "Light to medium, buildable" },
    ],
    tags: ["foundation", "indian skin tone", "shade matching"],
    faqs: [
      {
        question: "How do I find my foundation shade?",
        answer:
          "Swatch two shades along your jawline in daylight. The one that disappears into your skin is your match. Check your undertone too: greenish veins usually mean warm, bluish veins mean cool.",
      },
      {
        question: "Is this foundation good for oily skin?",
        answer:
          "It is best for normal, dry and combination skin. If your skin is very oily, use a mattifying primer first and set the T-zone with a little powder.",
      },
      {
        question: "Should I patch test before using a new foundation?",
        answer:
          "Yes. Apply a little behind your ear or on your inner arm and wait 24 hours. Do not use it if you see redness, itching or swelling.",
      },
    ],
    isNew: true,
    publishedAt: "2026-11-08T10:00:00+05:30",
    contentUpdatedAt: "2026-11-08T10:00:00+05:30",
  }),
];
