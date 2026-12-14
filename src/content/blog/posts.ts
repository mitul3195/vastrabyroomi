import type { FaqItem } from "@/lib/schemas/common";

/**
 * Blog registry. Metadata, FAQs and dates live here (typed + testable); the article body is the
 * matching MDX file: src/content/blog/<slug>.mdx. To add a post: create the .mdx file and add an
 * entry below. `updatedAt` should change whenever the content meaningfully changes (sitemap lastmod).
 */
export type BlogPost = {
  slug: string;
  title: string;
  /** Meta description, ≤ 155 characters. */
  description: string;
  excerpt: string;
  author: { name: string; role: string };
  publishedAt: string;
  updatedAt: string;
  topic: "Style guides" | "Fabric & care" | "Beauty" | "Shopping help";
  readingMinutes: number;
  faqs: FaqItem[];
  /** Internal links shown under the article. */
  related: { href: string; label: string }[];
};

const team = { name: "Team Vastra By RooMi", role: "Styling & customer care" };

export const blogPosts: BlogPost[] = [
  {
    slug: "how-to-choose-a-kurti-by-body-type",
    title: "How to Choose a Kurti for Your Body Type",
    description:
      "Find the most flattering kurti cut for pear, apple, hourglass, rectangle and petite figures — plus length, neckline and fabric tips.",
    excerpt:
      "Straight, A-line or Anarkali? The right cut depends on where you want to add or balance volume. Here's a simple guide by body shape.",
    author: team,
    publishedAt: "2026-10-04T10:00:00+05:30",
    updatedAt: "2026-11-20T10:00:00+05:30",
    topic: "Style guides",
    readingMinutes: 4,
    faqs: [
      {
        question: "Which kurti style suits every body type?",
        answer:
          "A straight, calf-length kurti with side slits and a V or round neck flatters almost every figure. It creates a long, clean line without clinging, and you can change the look with the bottom you pair it with.",
      },
      {
        question: "What kurti length suits short women?",
        answer:
          "Knee-length or slightly above works best for petite frames, ideally with slim pants or cigarette trousers in a matching colour to create one long line. Very long Anarkalis can overwhelm a petite height.",
      },
    ],
    related: [
      { href: "/shop/kurtis", label: "Shop kurtis" },
      { href: "/size-guide", label: "Size guide" },
    ],
  },
  {
    slug: "how-to-style-a-short-kurta",
    title: "How to Style a Short Kurta: 7 Easy Looks",
    description:
      "Seven ways to wear a short kurta with jeans, trousers and skirts — for college, office and festive brunches — plus footwear and jewellery tips.",
    excerpt:
      "A short kurta with jeans is the easiest Indo-western outfit there is. Here are seven looks for college, work and weekends.",
    author: team,
    publishedAt: "2026-10-12T10:00:00+05:30",
    updatedAt: "2026-11-18T10:00:00+05:30",
    topic: "Style guides",
    readingMinutes: 4,
    faqs: [
      {
        question: "Which jeans go best with a short kurta?",
        answer:
          "Straight-leg and slim jeans in mid or dark blue are the most versatile. Skinny jeans suit flared short kurtis, while wide-leg jeans look best with a fitted, straight short kurta.",
      },
      {
        question: "Can I wear a short kurta to the office?",
        answer:
          "Yes. Choose a solid or small-print cotton or khadi short kurta and pair it with ankle-length trousers and closed flats or loafers for a smart-casual office look.",
      },
    ],
    related: [
      { href: "/shop/short-kurtas", label: "Shop short kurtas" },
      { href: "/fabric-guide", label: "Fabric guide" },
    ],
  },
  {
    slug: "cotton-vs-rayon-vs-georgette-kurtis",
    title: "Cotton vs Rayon vs Georgette Kurtis",
    description:
      "Cotton, rayon or georgette? Compare comfort, look, season, occasion and care for each kurti fabric so you buy the right one.",
    excerpt:
      "Cotton breathes, rayon drapes and georgette flows. Here's how the three most popular kurti fabrics compare — and which to buy when.",
    author: team,
    publishedAt: "2026-10-20T10:00:00+05:30",
    updatedAt: "2026-11-22T10:00:00+05:30",
    topic: "Fabric & care",
    readingMinutes: 5,
    faqs: [
      {
        question: "Which fabric is best for kurtis in summer?",
        answer:
          "Cotton is best for Indian summers: it is breathable, absorbs sweat and stays opaque. Khadi and linen blends are good alternatives. Rayon also feels cool but can cling slightly in high humidity.",
      },
      {
        question: "Does rayon shrink?",
        answer:
          "Rayon can shrink a little in hot water or a hot dryer. Wash it in cold water, by hand or on a gentle cycle, don't wring it, and dry it flat or on a hanger in shade.",
      },
    ],
    related: [
      { href: "/fabric-guide", label: "Full fabric guide" },
      { href: "/shop/kurtis", label: "Shop kurtis by fabric" },
    ],
  },
  {
    slug: "how-to-pick-foundation-shade-for-indian-skin",
    title: "How to Pick the Right Foundation Shade for Indian Skin",
    description:
      "Match your foundation in three steps: find your undertone, swatch on the jawline in daylight, and choose the right finish for your skin type.",
    excerpt:
      "Too grey, too orange or too light? Most foundation mistakes come from the wrong undertone. Here's how to get it right first time.",
    author: team,
    publishedAt: "2026-11-02T10:00:00+05:30",
    updatedAt: "2026-11-25T10:00:00+05:30",
    topic: "Beauty",
    readingMinutes: 4,
    faqs: [
      {
        question: "Why does my foundation look grey on Indian skin?",
        answer:
          "A grey or ashy cast usually means the shade is too light or too cool for your skin. Go one step deeper or choose a warm (W) or neutral (N) undertone shade instead.",
      },
      {
        question: "Should I match foundation to my face or neck?",
        answer:
          "Match it to your jawline, where face and neck meet. If your face is darker than your neck because of sun, choose the shade that blends both, and blend down onto the neck.",
      },
    ],
    related: [
      { href: "/shade-guide", label: "Shade guide" },
      { href: "/shop/cosmetics", label: "Shop cosmetics" },
    ],
  },
  {
    slug: "festive-kurta-set-guide",
    title: "Festive Kurta Set Guide: Fabrics, Colours & Styling",
    description:
      "How to choose a festive 3-piece kurta set for Diwali, weddings and pujas: fabric, work, colours, dupatta draping, jewellery and footwear.",
    excerpt:
      "Chanderi or georgette? Zari or gota? A practical guide to choosing and styling a festive kurta set that looks rich and stays comfortable.",
    author: team,
    publishedAt: "2026-11-10T10:00:00+05:30",
    updatedAt: "2026-11-26T10:00:00+05:30",
    topic: "Style guides",
    readingMinutes: 5,
    faqs: [
      {
        question: "Which colours are best for a Diwali kurta set?",
        answer:
          "Jewel tones such as wine, maroon, emerald and royal blue, and warm metallics like antique gold, look rich under festive lights. Pastels with gold zari are a softer option for day pujas.",
      },
      {
        question: "How should I drape the dupatta with a kurta set?",
        answer:
          "For a classic look, pin the dupatta on one shoulder and let it fall at the back. For dancing or long functions, drape it across both shoulders from the back, or wear it on one arm so it stays out of the way.",
      },
    ],
    related: [
      { href: "/shop/kurta-sets", label: "Shop kurta sets" },
      { href: "/fabric-guide", label: "Fabric guide" },
    ],
  },
  {
    slug: "how-to-pay-via-upi-safely",
    title: "How to Pay via UPI Safely When Shopping Online",
    description:
      "Pay online stores by UPI safely: check the payee, pay the exact amount, find your UTR and avoid common UPI scams like collect requests.",
    excerpt:
      "UPI is fast and secure when you follow a few simple rules. Here's how to pay any online shop safely — and how to spot a scam.",
    author: team,
    publishedAt: "2026-11-15T10:00:00+05:30",
    updatedAt: "2026-11-29T10:00:00+05:30",
    topic: "Shopping help",
    readingMinutes: 4,
    faqs: [
      {
        question: "Do I need my UPI PIN to receive money?",
        answer:
          "No. You never need your UPI PIN to receive money. If anyone asks you to enter your PIN or approve a request to “receive” a refund or prize, it is a scam — decline it.",
      },
      {
        question: "What should I do if I paid the wrong amount?",
        answer:
          "Contact the shop immediately with your UTR and the amount paid. For Vastra By RooMi, message us on WhatsApp with your Order ID — we'll ask you to pay the difference or refund any extra.",
      },
    ],
    related: [
      { href: "/how-to-pay-with-upi", label: "How to pay with UPI" },
      { href: "/how-to-order", label: "How to order" },
    ],
  },
];

export function getPost(slug: string): BlogPost | undefined {
  return blogPosts.find((p) => p.slug === slug);
}

export function sortedPosts(): BlogPost[] {
  return [...blogPosts].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
