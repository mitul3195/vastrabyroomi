import { categories, hasPhysicalAddress, siteConfig, type CategorySlug } from "@/config/site";
import { formatINR } from "@/lib/format";
import type { FaqItem } from "@/lib/schemas/common";
import { storeFaqs } from "./faqs";

export type CategoryContent = {
  slug: CategorySlug;
  name: string;
  h1: string;
  metaTitle: string;
  metaDescription: string;
  /** One-sentence answer-first summary shown under the H1. */
  lede: string;
  /** "What is…" definition block (AEO). */
  definition: { question: string; answer: string };
  intro: string[];
  buyingGuide: { heading: string; points: { title: string; text: string }[] };
  keyFacts: { label: string; value: string }[];
  faqs: FaqItem[];
  updatedAt: string;
};

const freeAbove = formatINR(siteConfig.policies.freeShippingThresholdPaise);
const delivery = `${siteConfig.policies.deliveryDays.min}–${siteConfig.policies.deliveryDays.max} business days`;
/** City/state line only when real values are configured (never publish placeholders). */
const shipFrom = hasPhysicalAddress()
  ? ` We ship from ${siteConfig.address.city}, ${siteConfig.address.state} to every pincode in India.`
  : " We ship to every serviceable pincode in India.";

const commonFacts = [
  { label: "Payment", value: "UPI (Google Pay, PhonePe, Paytm, BHIM, any UPI app)" },
  { label: "Order confirmation", value: "On WhatsApp after payment verification" },
  { label: "Delivery", value: `${delivery} across India` },
  { label: "Free shipping", value: `On orders of ${freeAbove} or more` },
];

const name = (slug: CategorySlug) => categories.find((c) => c.slug === slug)!.name;

export const categoryContent: Record<CategorySlug, CategoryContent> = {
  kurtis: {
    slug: "kurtis",
    name: name("kurtis"),
    h1: "Kurtis for Women",
    metaTitle: "Buy Kurtis Online in India – Cotton, Rayon & Georgette",
    metaDescription:
      "Shop cotton, rayon and georgette kurtis for office, daily and festive wear. Sizes S–6XL, easy UPI payment and order confirmation on WhatsApp.",
    lede: "Comfortable, well-cut kurtis for office, college and festive days — in breathable cotton, fluid rayon and flowy georgette, sizes S to 6XL.",
    definition: {
      question: "What is a kurti?",
      answer:
        "A kurti is a tunic-style top worn by women in India, usually reaching between the hip and the calf. It is paired with leggings, palazzos, pants or jeans, and comes in straight, A-line and Anarkali cuts. Kurtis are lighter and more casual than full kurta sets.",
    },
    intro: [
      "When you buy kurtis online in India, fabric and fit matter more than anything else. Our collection focuses on everyday comfort: cotton kurtis that stay breathable through long, humid workdays, rayon kurtis that drape softly and feel cool on the skin, and georgette Anarkalis for weddings, pujas and family functions.",
      "Looking for a cotton kurti for office wear? Choose a straight or A-line cut in a calm print, with three-quarter sleeves and a calf length — it looks polished with cigarette pants or straight jeans and is easy to wash at home. For evenings and festivals, a lined georgette or embroidered rayon kurti adds a little sparkle without feeling heavy.",
      `Every kurti lists its exact fabric composition, length, neck and sleeve style, and care instructions, so you know what you're getting before you pay. Ordering is simple: add to cart, pay with any UPI app and confirm your order on WhatsApp — no account or card details needed.${shipFrom}`,
    ],
    buyingGuide: {
      heading: "How to choose the right kurti",
      points: [
        {
          title: "Pick the fabric for the season",
          text: "Cotton and khadi for hot, humid days; rayon for a soft drape; georgette and chanderi for festive occasions.",
        },
        {
          title: "Choose a cut for your body type",
          text: "Straight cuts elongate, A-line kurtis balance fuller hips, and Anarkalis flatter most shapes for special occasions.",
        },
        {
          title: "Check the length",
          text: "Calf-length kurtis suit leggings and pants; knee-length works well with palazzos; hip-length styles pair with jeans.",
        },
        {
          title: "Use the size chart",
          text: "Measure your bust and compare it with our chart. Between sizes? Pick the larger one for a relaxed fit.",
        },
      ],
    },
    keyFacts: [
      { label: "Fabrics", value: "Cotton, rayon, georgette" },
      { label: "Sizes", value: 'S (34") to 6XL (50") bust' },
      { label: "Price range", value: "About ₹899–₹2,199" },
      ...commonFacts,
    ],
    faqs: [
      {
        question: "Which kurti fabric is best for office wear?",
        answer:
          "Cotton is the best everyday office fabric in India: it is breathable, opaque and easy to wash. Rayon is a good alternative if you prefer a softer drape. Choose a straight or A-line cut in a subtle print with three-quarter sleeves for a polished look.",
      },
      storeFaqs.sizing,
      storeFaqs.fabricCare,
      storeFaqs.returns,
    ],
    updatedAt: "2026-11-29",
  },

  "kurta-sets": {
    slug: "kurta-sets",
    name: name("kurta-sets"),
    h1: "3-Piece Kurta Sets for Women",
    metaTitle: "3 Piece Kurta Sets for Women – Festive & Everyday",
    metaDescription:
      "Shop 3-piece kurta sets with kurta, pant or palazzo and dupatta. Cotton, rayon and chanderi festive sets in sizes S–6XL. Pay by UPI.",
    lede: "Complete, ready-to-wear outfits — a kurta, matching bottoms and a dupatta in one set — for daily wear, office days and festive celebrations.",
    definition: {
      question: "What is a 3-piece kurta set?",
      answer:
        "A 3-piece kurta set is a complete Indian outfit made of three coordinated pieces: a kurta (long tunic), a bottom such as straight pants or palazzos, and a dupatta (stole). Because everything is designed to match, it's the easiest way to look put-together for work or a festive occasion.",
    },
    intro: [
      "A 3 piece kurta set for women takes the guesswork out of dressing up. Instead of hunting for a matching bottom and dupatta, you get a coordinated outfit that is ready to wear straight out of the box — ideal for busy mornings, family functions and festive season.",
      "For everyday wear, choose a cotton or rayon set with an elasticated-waist pant or palazzo; they're comfortable all day and easy to wash. For Diwali, weddings, Navratri and pujas, a festive kurta set in chanderi silk-cotton with zari details gives you a rich look without the weight of pure silk.",
      `Each set lists what's included, the length of the kurta, the bottom style and the dupatta fabric and length, along with care instructions. Pay securely with UPI, confirm on WhatsApp and get delivery in ${delivery}.${shipFrom}`,
    ],
    buyingGuide: {
      heading: "How to choose a kurta set",
      points: [
        {
          title: "Match the occasion",
          text: "Cotton and rayon for daily and office wear; chanderi, silk blends and zari work for festivals and weddings.",
        },
        {
          title: "Pick your bottom style",
          text: "Straight pants look sharp and modern; palazzos are breezy and forgiving; churidars suit Anarkali kurtas.",
        },
        {
          title: "Check the dupatta",
          text: "Mulmul and cotton dupattas are light and soft; chiffon drapes well; chanderi with zari borders adds festive shine.",
        },
        {
          title: "Size for the kurta",
          text: "Sets are sized by the kurta's bust measurement; bottoms usually have elasticated or drawstring waists.",
        },
      ],
    },
    keyFacts: [
      { label: "Includes", value: "Kurta + pant or palazzo + dupatta" },
      { label: "Fabrics", value: "Cotton, rayon, chanderi silk-cotton" },
      { label: "Sizes", value: "S to 6XL" },
      { label: "Price range", value: "About ₹1,899–₹3,199" },
      ...commonFacts,
    ],
    faqs: [
      {
        question: "Which kurta set is best for festive occasions?",
        answer:
          "For festivals and weddings, choose a festive kurta set in chanderi silk-cotton, silk blends or georgette with zari, gota or embroidery details. These look rich in photos and stay comfortable through long functions. Pair with juttis and statement earrings to finish the look.",
      },
      {
        question: "Are the pants and dupatta the same size as the kurta?",
        answer:
          "Sets are sized by the kurta. The pants or palazzos have elasticated or drawstring waists that fit a range of waist sizes, and dupattas are free size, usually about 2.25–2.4 metres long.",
      },
      storeFaqs.sizing,
      storeFaqs.delivery,
    ],
    updatedAt: "2026-11-29",
  },

  "short-kurtas": {
    slug: "short-kurtas",
    name: name("short-kurtas"),
    h1: "Short Kurtas & Short Kurtis",
    metaTitle: "Short Kurtas for Women – Pair with Jeans | Buy Online",
    metaDescription:
      "Shop hip-length short kurtas and short kurtis in cotton, khadi and georgette — made to pair with jeans. Sizes S–6XL. Pay by UPI.",
    lede: "Hip-length short kurtas designed to pair with jeans, trousers and skirts — easy Indo-western style for college, work and weekends.",
    definition: {
      question: "What is a short kurta?",
      answer:
        "A short kurta (or short kurti) is a hip-length tunic, usually 28 to 32 inches long, that sits over jeans, trousers or skirts. It combines Indian prints and details with a western silhouette, making it a versatile Indo-western top for casual and smart-casual wear.",
    },
    intro: [
      "A short kurta with jeans is one of the easiest outfits you can own: comfortable, a little traditional and a little modern. Our short kurtas are cut to hip length so they sit neatly over straight, skinny or wide-leg jeans without bunching.",
      "Choose cotton block prints for college and everyday errands, textured khadi with pockets for travel and relaxed workdays, and lined georgette short kurtis with chikankari-style embroidery when you want something dressier for evenings.",
      `Every product lists the exact length, fit and fabric, so you can picture how it will sit. Order with UPI, confirm on WhatsApp, and enjoy free shipping on orders of ${freeAbove} or more.${shipFrom}`,
    ],
    buyingGuide: {
      heading: "How to style a short kurta",
      points: [
        {
          title: "With jeans",
          text: "Straight or skinny jeans plus kolhapuris or white sneakers — the classic campus look.",
        },
        {
          title: "With trousers",
          text: "Pair a solid khadi or cotton short kurta with ankle-length trousers for a smart office look.",
        },
        {
          title: "With skirts",
          text: "A short kurti over a flared or tiered skirt works beautifully for festive brunches.",
        },
        {
          title: "Layer it",
          text: "Add a denim jacket or a light stole in winter to keep the Indo-western vibe.",
        },
      ],
    },
    keyFacts: [
      { label: "Length", value: "Hip length, about 30–32 inches" },
      { label: "Fabrics", value: "Cotton, khadi, georgette" },
      { label: "Pairs with", value: "Jeans, trousers, skirts" },
      { label: "Price range", value: "About ₹699–₹1,099" },
      ...commonFacts,
    ],
    faqs: [
      {
        question: "What should I wear with a short kurta?",
        answer:
          "Short kurtas pair best with straight or skinny jeans, cigarette trousers or a flared skirt. For footwear, choose kolhapuris, juttis or white sneakers for a casual look, or block heels for evenings. Add oxidised silver jewellery to complete the Indo-western style.",
      },
      {
        question: "What is the difference between a short kurta and a kurti?",
        answer:
          "A short kurta is hip length (about 28–32 inches) and is designed to be worn with jeans or trousers. A regular kurti is longer — knee to calf length — and is usually paired with leggings, palazzos or churidars.",
      },
      storeFaqs.sizing,
      storeFaqs.returns,
    ],
    updatedAt: "2026-11-29",
  },

  cosmetics: {
    slug: "cosmetics",
    name: name("cosmetics"),
    h1: "Cosmetics for Indian Skin Tones",
    metaTitle: "Lipstick, Kajal & Foundation for Indian Skin Tones",
    metaDescription:
      "Shop matte lipsticks, smudge-proof kajal and foundation shades chosen for Indian skin tones. Full ingredient lists and shade help. Pay by UPI.",
    lede: "Everyday makeup in shades picked for Indian skin — long-wear matte lipsticks, smudge-proof kajal and foundations named by undertone.",
    definition: {
      question: "How do I choose makeup shades for Indian skin tones?",
      answer:
        "Start with your undertone: warm skin suits brick, terracotta and golden shades; cool skin suits berry and rose; neutral skin can wear both. For foundation, match on your jawline in daylight. Our shade names use W (warm), N (neutral) and C (cool) to make choosing easier.",
    },
    intro: [
      "Finding the right lipstick, kajal and foundation shades for Indian skin tones can be tricky when most ranges are designed elsewhere. Our cosmetics are chosen to flatter wheatish, dusky and deep skin, with shade descriptions that tell you the undertone and which skin depths each shade suits.",
      "Every product page lists the complete ingredient list, how to use it step by step, and which skin types it's best for. We also recommend a patch test before using any new product, especially if you have sensitive skin.",
      `Not sure about your shade? Read our shade guide or send us a daylight photo on WhatsApp and we'll suggest a match. Opened cosmetics cannot be returned for hygiene reasons, so we're happy to help you choose before you buy.${shipFrom}`,
    ],
    buyingGuide: {
      heading: "How to choose your shade",
      points: [
        {
          title: "Find your undertone",
          text: "Greenish veins and gold jewellery that glows on you → warm. Bluish veins and silver → cool. Both → neutral.",
        },
        {
          title: "Swatch on the jawline",
          text: "Test two shades on your jaw in daylight; the one that disappears is your foundation match.",
        },
        {
          title: "Choose lip colours by undertone",
          text: "Warm: brick red, terracotta. Cool: berry, wine, rose. Neutral: rosewood nudes and most reds.",
        },
        {
          title: "Patch test first",
          text: "Apply behind the ear and wait 24 hours before regular use.",
        },
      ],
    },
    keyFacts: [
      { label: "Products", value: "Matte liquid lipstick, kajal, liquid foundation" },
      { label: "Foundation shades", value: "4 shades, fair to deep, labelled W/N/C by undertone" },
      { label: "Returns", value: "Opened cosmetics are non-returnable (hygiene)" },
      { label: "Price range", value: "About ₹299–₹899" },
      ...commonFacts,
    ],
    faqs: [
      {
        question: "Which lipstick shade suits Indian skin?",
        answer:
          "Rosewood and mauve nudes suit most light-to-tan Indian skin as everyday shades. Brick reds and terracottas flatter warm undertones, while berry and wine shades suit cool undertones and look striking on deep skin. Almost everyone can wear a classic blue-red for occasions.",
      },
      storeFaqs.shadeMatch,
      storeFaqs.patchTest,
      {
        question: "Can I return cosmetics?",
        answer:
          "For hygiene reasons, opened or used cosmetics cannot be returned. If a product arrives damaged or the seal is broken, message us on WhatsApp within 48 hours of delivery with photos and your Order ID, and we'll arrange a replacement.",
      },
    ],
    updatedAt: "2026-11-29",
  },
};
