"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import Image from "next/image";
import { X, ZoomIn } from "lucide-react";
import type { ProductImage } from "@/lib/schemas/product";
import { cn } from "@/lib/utils";
import { useSelection } from "./selection";

/**
 * Product gallery:
 *  - swipe on touch via CSS scroll-snap (no JS needed to swipe)
 *  - thumbnails jump to an image; arrow-key friendly buttons
 *  - hover magnifier on desktop, tap/"Zoom" opens a full-screen dialog (pinch-zoom works natively)
 *  - colour selection shows the images tagged with that colour
 */
export function Gallery({ images, productName }: { images: ProductImage[]; productName: string }) {
  const { swatch } = useSelection();
  const tagged = swatch ? images.filter((i) => i.color === swatch) : [];
  const untagged = images.filter((i) => !i.color);
  const shown = tagged.length ? [...tagged, ...untagged] : images;

  const trackRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState<{ x: number; y: number } | null>(null);
  const [lastKey, setLastKey] = useState(swatch);
  const current = Math.min(active, shown.length - 1);

  // Reset to the first image when the colour changes (derived state, no effect).
  if (lastKey !== swatch) {
    setLastKey(swatch);
    setActive(0);
  }
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0 });
  }, [swatch]);

  const goTo = (i: number) => {
    setActive(i);
    const track = trackRef.current;
    track?.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
  };

  const onScroll = () => {
    const t = trackRef.current;
    if (t) setActive(Math.round(t.scrollLeft / t.clientWidth));
  };

  const onMove = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoomed({
      x: ((e.clientX - r.left) / r.width) * 100,
      y: ((e.clientY - r.top) / r.height) * 100,
    });
  };

  if (!shown.length) return <div className="aspect-[4/5] rounded-xl bg-muted" />;
  const currentImg = shown[current]!;

  return (
    <div className="flex flex-col gap-3 md:flex-row-reverse">
      <div className="relative min-w-0 flex-1">
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto rounded-xl bg-muted [&::-webkit-scrollbar]:hidden"
          aria-roledescription="carousel"
          aria-label={`${productName} images`}
        >
          {shown.map((img, i) => (
            <div
              key={img.id}
              className="relative aspect-[4/5] w-full shrink-0 snap-center overflow-hidden"
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${shown.length}`}
              onMouseMove={onMove}
              onMouseLeave={() => setZoomed(null)}
            >
              <Image
                src={img.src}
                alt={img.alt}
                width={img.width}
                height={img.height}
                sizes="(min-width: 1024px) 45vw, (min-width: 768px) 55vw, 100vw"
                priority={i === 0}
                className="h-full w-full object-cover transition-transform duration-200"
                style={
                  zoomed && i === current
                    ? { transform: "scale(2)", transformOrigin: `${zoomed.x}% ${zoomed.y}%` }
                    : undefined
                }
              />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.showModal()}
          className="absolute right-3 bottom-3 inline-flex min-h-11 items-center gap-1 rounded-full bg-background/90 px-3 text-sm font-medium shadow"
        >
          <ZoomIn className="size-4" aria-hidden />
          Zoom
        </button>
        {shown.length > 1 && (
          <p
            className="absolute bottom-3 left-3 rounded-full bg-background/90 px-2 py-1 text-xs tabular-nums md:hidden"
            aria-hidden
          >
            {current + 1}/{shown.length}
          </p>
        )}
      </div>

      {shown.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto md:w-20 md:flex-col" aria-label="Choose image">
          {shown.map((img, i) => (
            <li key={img.id} className="shrink-0">
              <button
                type="button"
                onClick={() => goTo(i)}
                aria-current={i === current}
                aria-label={`Show image ${i + 1}: ${img.alt}`}
                className={cn(
                  "relative block h-20 w-16 overflow-hidden rounded-lg border-2",
                  i === current ? "border-primary" : "border-transparent",
                )}
              >
                <Image src={img.thumbSrc} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <dialog
        ref={dialogRef}
        aria-label={`${productName} – enlarged image`}
        className="m-0 h-dvh max-h-none w-dvw max-w-none bg-background p-0 backdrop:bg-foreground/60"
        onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
      >
        <div className="relative flex h-full items-center justify-center overflow-auto">
          <Image
            src={currentImg.src}
            alt={currentImg.alt}
            width={currentImg.width}
            height={currentImg.height}
            sizes="100vw"
            className="h-auto max-h-full w-auto max-w-full object-contain"
          />
          <form method="dialog" className="absolute top-3 right-3">
            <button
              type="submit"
              className="inline-flex size-11 items-center justify-center rounded-full bg-background shadow"
              aria-label="Close enlarged image"
            >
              <X className="size-6" aria-hidden />
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}
