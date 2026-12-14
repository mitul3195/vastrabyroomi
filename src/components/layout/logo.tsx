import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { siteConfig } from "@/config/site";
import logoBadge from "@/assets/logo-badge.png";

/**
 * Round logo badge + wordmark. The badge's own lettering is too small to read at header size, so the
 * brand name is also set as text (and is what screen readers announce via the link label).
 * Regenerate the image from assets/brand/logo-source.png with `npm run brand-assets`.
 */
export function Logo() {
  return (
    <Link
      href="/"
      className="flex min-h-11 items-center gap-1.5 md:gap-3"
      aria-label={`${siteConfig.name} – home`}
    >
      <Image
        src={logoBadge}
        alt=""
        priority
        sizes="(min-width: 768px) 56px, 40px"
        className="size-10 shrink-0 md:size-14"
      />
      {/* Below 360px wide there's only room for the badge (it carries the name too). */}
      <span className="hidden flex-col leading-none min-[360px]:flex">
        <span className="font-heading text-base font-semibold tracking-wide whitespace-nowrap text-primary min-[400px]:text-lg md:text-2xl">
          Vastra <span className="text-gold-text">By</span> RooMi
        </span>
        <span className="mt-0.5 hidden text-[0.65rem] tracking-[0.2em] text-muted-foreground uppercase sm:block">
          {siteConfig.tagline}
        </span>
      </span>
    </Link>
  );
}

/** The badge alone, for larger placements (footer, press page). */
export function LogoBadge({ size, className }: { size: number; className?: string }) {
  return (
    <Image
      src={logoBadge}
      alt={`${siteConfig.name} logo`}
      width={size}
      height={size}
      sizes={`${size}px`}
      className={className}
    />
  );
}
