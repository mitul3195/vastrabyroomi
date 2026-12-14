import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { discountPercent } from "@/lib/format";
import { mainImage, totalStock, type Product } from "@/lib/schemas/product";
import { Price } from "./price";

export const PRODUCT_GRID_SIZES =
  "(min-width: 1280px) 300px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw";

export function ProductCard({
  product,
  priority = false,
  headingLevel = "h3",
}: {
  product: Product;
  priority?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const img = mainImage(product);
  const soldOut = totalStock(product) <= 0;
  const off =
    product.salePaise !== undefined ? discountPercent(product.pricePaise, product.salePaise) : 0;
  const Heading = headingLevel;
  const swatches = product.colors.length ? product.colors : product.shades;

  return (
    <article className="group relative flex h-full flex-col">
      <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-muted">
        {img && (
          <Image
            src={img.src}
            alt={img.alt}
            width={img.width}
            height={img.height}
            sizes={PRODUCT_GRID_SIZES}
            priority={priority}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        )}
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {off > 0 && (
            <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
              {off}% off
            </span>
          )}
          {product.isNew && (
            <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium text-foreground">
              New
            </span>
          )}
          {product.isBestSeller && (
            <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-medium text-foreground">
              Bestseller
            </span>
          )}
        </div>
        {soldOut && (
          <span className="absolute inset-x-0 bottom-0 bg-foreground/80 py-1 text-center text-xs font-medium text-background">
            Sold out
          </span>
        )}
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-1">
        <Heading className="font-sans text-sm leading-snug font-medium md:text-base">
          {/* Stretched link: the whole card is clickable, but only one link per card for a11y. */}
          <Link
            href={`/product/${product.slug}`}
            className="after:absolute after:inset-0 hover:text-primary"
          >
            {product.name}
          </Link>
        </Heading>
        <Price pricePaise={product.pricePaise} salePaise={product.salePaise} />
        {swatches.length > 1 && (
          <p className="flex items-center gap-1">
            {/* aria-label isn't allowed on a plain <p>; visually-hidden text is announced instead. */}
            <span className="sr-only">
              {`${swatches.length} ${product.colors.length ? "colours" : "shades"}`}
            </span>
            {swatches.slice(0, 5).map((s) => (
              <span
                key={s.slug}
                aria-hidden
                className="size-3.5 rounded-full border border-foreground/20"
                style={{ backgroundColor: s.hex }}
              />
            ))}
          </p>
        )}
      </div>
    </article>
  );
}

export function ProductGrid({
  products,
  priorityCount = 0,
  headingLevel,
}: {
  products: Product[];
  priorityCount?: number;
  headingLevel?: "h2" | "h3";
}) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < priorityCount} headingLevel={headingLevel} />
        </li>
      ))}
    </ul>
  );
}
