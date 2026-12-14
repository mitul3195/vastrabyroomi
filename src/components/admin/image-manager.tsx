"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { Camera, ChevronLeft, ChevronRight, ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/forms/field";
import { defaultAltText } from "@/lib/admin/product-form";
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from "@/lib/image-validation";
import type { ProductImage } from "@/lib/schemas/product";
import { cn } from "@/lib/utils";

export const MAX_IMAGES = 6;
const MAIN_PX = 1200;
const THUMB_PX = 400;

type Pending = { key: string; name: string; progress: number; error?: string };
type SwatchOption = { slug: string; name: string };

function uploadWithProgress(
  blob: Blob,
  name: string,
  onProgress: (p: number) => void,
): Promise<{ fileId: string; url: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/uploads");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as {
          ok: boolean;
          message?: string;
          fileId: string;
          url: string;
        };
        if (xhr.status < 300 && data.ok) resolve(data);
        else reject(new Error(data.message ?? `Upload failed (${xhr.status})`));
      } catch {
        reject(new Error(`Upload failed (${xhr.status})`));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    const fd = new FormData();
    fd.set("file", blob, `${name}.webp`);
    fd.set("name", name);
    xhr.send(fd);
  });
}

/** Resize + convert to WEBP in the browser; returns the blob and its real dimensions. */
async function resize(file: File, maxPx: number, maxMB: number) {
  const { default: compress } = await import("browser-image-compression");
  const blob = await compress(file, {
    maxWidthOrHeight: maxPx,
    maxSizeMB: maxMB,
    fileType: "image/webp",
    initialQuality: 0.82,
    useWebWorker: true,
  });
  const bmp = await createImageBitmap(blob);
  const size = { width: bmp.width, height: bmp.height };
  bmp.close();
  return { blob, ...size };
}

export function ImageManager({
  images,
  onChange,
  swatches,
  productName,
  categoryLabel,
  slug,
  onBusyChange,
  error,
}: {
  images: ProductImage[];
  onChange: (next: ProductImage[]) => void;
  swatches: SwatchOption[];
  productName: string;
  categoryLabel: string;
  slug: string;
  onBusyChange?: (busy: boolean) => void;
  error?: string;
}) {
  const uid = useId();
  const [pending, setPending] = useState<Pending[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [announce, setAnnounce] = useState("");
  const dragIndex = useRef<number | null>(null);
  const latest = useRef(images);
  useEffect(() => {
    latest.current = images;
  }, [images]);

  const slots = MAX_IMAGES - images.length - pending.filter((p) => !p.error).length;

  async function addFiles(list: FileList | File[]) {
    const files = [...list].slice(0, Math.max(0, slots));
    if (!files.length) return;
    onBusyChange?.(true);
    const jobs = files.map((file, i) => ({ file, key: `${Date.now()}-${i}-${file.name}` }));
    setPending((p) => [...p, ...jobs.map((j) => ({ key: j.key, name: j.file.name, progress: 0 }))]);
    const update = (key: string, patch: Partial<Pending>) =>
      setPending((p) => p.map((x) => (x.key === key ? { ...x, ...patch } : x)));

    for (const { file, key } of jobs) {
      try {
        if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type))
          throw new Error("Only JPG, PNG or WEBP images.");
        if (file.size > MAX_UPLOAD_BYTES) throw new Error("Image must be 5 MB or smaller.");
        const swatch = swatches.length === 1 ? swatches[0] : undefined;
        const baseName = [slug || "product", swatch?.slug, String(latest.current.length + 1)]
          .filter(Boolean)
          .join("-");
        const [main, thumb] = await Promise.all([
          resize(file, MAIN_PX, 1),
          resize(file, THUMB_PX, 0.15),
        ]);
        let mainP = 0;
        let thumbP = 0;
        const [m, t] = await Promise.all([
          uploadWithProgress(main.blob, baseName, (p) =>
            update(key, { progress: (mainP = p) * 0.85 + thumbP * 0.15 }),
          ),
          uploadWithProgress(thumb.blob, `${baseName}-thumb`, (p) =>
            update(key, { progress: mainP * 0.85 + (thumbP = p) * 0.15 }),
          ),
        ]);
        const next = [...latest.current];
        next.push({
          id: m.fileId,
          src: m.url,
          thumbSrc: t.url,
          alt: defaultAltText(productName, swatch?.name, categoryLabel),
          color: swatch?.slug,
          isMain: next.length === 0,
          width: main.width,
          height: main.height,
        });
        latest.current = next;
        onChange(next);
        setPending((p) => p.filter((x) => x.key !== key));
        setAnnounce(`${file.name} uploaded.`);
      } catch (e) {
        update(key, { error: e instanceof Error ? e.message : "Upload failed" });
      }
    }
    onBusyChange?.(false);
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= images.length || from === to) return;
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
    setAnnounce(`Image moved to position ${to + 1} of ${images.length}.`);
  }

  function patch(i: number, p: Partial<ProductImage>) {
    onChange(
      images.map((img, j) =>
        j === i ? { ...img, ...p } : p.isMain ? { ...img, isMain: false } : img,
      ),
    );
  }

  function remove(i: number) {
    if (!window.confirm("Remove this image from the product? (It is deleted when you save.)"))
      return;
    const wasMain = images[i]?.isMain;
    const next = images.filter((_, j) => j !== i);
    if (wasMain && next[0]) next[0] = { ...next[0], isMain: true };
    onChange(next);
    setAnnounce("Image removed.");
  }

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDragOver(true);
          }
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setDragOver(false);
          void addFiles(e.dataTransfer.files);
        }}
        className={cn(
          "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center",
          dragOver ? "border-primary bg-accent" : "border-input",
          slots <= 0 && "opacity-60",
        )}
      >
        <ImagePlus className="size-8 text-muted-foreground" aria-hidden />
        <p className="text-sm">
          Drag &amp; drop photos here, or choose from your device. JPG, PNG or WEBP, up to 5 MB each
          — resized to
          {` ${MAIN_PX}px`} WEBP with a {THUMB_PX}px thumbnail before upload.
        </p>
        <p className="text-xs text-muted-foreground">
          {images.length}/{MAX_IMAGES} images
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <label
            htmlFor={`${uid}-pick`}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium hover:border-primary has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring",
              slots <= 0 && "pointer-events-none",
            )}
          >
            <ImagePlus className="size-4" aria-hidden /> Choose photos
            <input
              id={`${uid}-pick`}
              type="file"
              multiple
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              className="sr-only"
              disabled={slots <= 0}
              onChange={(e) => {
                if (e.target.files) void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
          <label
            htmlFor={`${uid}-camera`}
            className={cn(
              "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium hover:border-primary has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ring md:hidden",
              slots <= 0 && "pointer-events-none",
            )}
          >
            <Camera className="size-4" aria-hidden /> Take photo
            <input
              id={`${uid}-camera`}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              disabled={slots <= 0}
              onChange={(e) => {
                if (e.target.files) void addFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      </div>

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>

      {pending.length > 0 && (
        <ul className="space-y-2" aria-label="Uploads in progress">
          {pending.map((p) => (
            <li key={p.key} className="rounded-lg border bg-background p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate">{p.name}</span>
                {p.error ? (
                  <button
                    type="button"
                    className="text-xs text-primary underline"
                    onClick={() => setPending((x) => x.filter((y) => y.key !== p.key))}
                  >
                    Dismiss
                  </button>
                ) : (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                )}
              </div>
              {p.error ? (
                <p className="mt-1 text-destructive">{p.error}</p>
              ) : (
                <progress
                  className="mt-2 h-2 w-full accent-primary"
                  max={1}
                  value={p.progress}
                  aria-label={`Uploading ${p.name}`}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {images.length > 0 && (
        <ol
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          aria-label="Product images (drag to reorder)"
        >
          {images.map((img, i) => (
            <li
              key={img.id}
              draggable
              onDragStart={() => (dragIndex.current = i)}
              onDragOver={(e) => dragIndex.current !== null && e.preventDefault()}
              onDrop={(e) => {
                if (dragIndex.current === null) return;
                e.preventDefault();
                move(dragIndex.current, i);
                dragIndex.current = null;
              }}
              className={cn(
                "space-y-2 rounded-xl border bg-background p-3",
                img.isMain && "border-primary ring-1 ring-primary",
              )}
            >
              <div className="relative aspect-[4/5] cursor-grab overflow-hidden rounded-lg bg-muted active:cursor-grabbing">
                <Image
                  src={img.thumbSrc}
                  alt={img.alt}
                  fill
                  sizes="240px"
                  className="object-cover"
                />
                <span className="absolute top-2 left-2 rounded-full bg-background/90 px-2 text-xs font-medium">
                  {i + 1}
                </span>
                {img.isMain && (
                  <span className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-primary px-2 text-xs text-primary-foreground">
                    <Star className="size-3" aria-hidden /> Main
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  aria-label={`Move image ${i + 1} earlier`}
                >
                  <ChevronLeft className="size-4" aria-hidden />
                </Button>
                <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={`${uid}-main`}
                    checked={img.isMain}
                    onChange={() => patch(i, { isMain: true })}
                    className="size-4 accent-primary"
                  />
                  Main image
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => move(i, i + 1)}
                  disabled={i === images.length - 1}
                  aria-label={`Move image ${i + 1} later`}
                >
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor={`${uid}-alt-${i}`} className="text-xs font-medium">
                  Alt text
                </label>
                <input
                  id={`${uid}-alt-${i}`}
                  value={img.alt}
                  maxLength={160}
                  onChange={(e) => patch(i, { alt: e.target.value })}
                  className={`${inputClass} h-10 text-sm`}
                />
              </div>
              {swatches.length > 0 && (
                <div className="flex flex-col gap-1">
                  <label htmlFor={`${uid}-color-${i}`} className="text-xs font-medium">
                    Shows colour / shade
                  </label>
                  <select
                    id={`${uid}-color-${i}`}
                    value={img.color ?? ""}
                    onChange={(e) => {
                      const sw = swatches.find((s) => s.slug === e.target.value);
                      const autoAlt =
                        img.alt ===
                        defaultAltText(
                          productName,
                          swatches.find((s) => s.slug === img.color)?.name,
                          categoryLabel,
                        );
                      patch(i, {
                        color: e.target.value || undefined,
                        ...(autoAlt
                          ? { alt: defaultAltText(productName, sw?.name, categoryLabel) }
                          : {}),
                      });
                    }}
                    className={`${inputClass} h-10 text-sm`}
                  >
                    <option value="">All colours</option>
                    {swatches.map((s) => (
                      <option key={s.slug} value={s.slug}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-destructive"
                onClick={() => remove(i)}
              >
                <Trash2 className="size-4" aria-hidden /> Remove
              </Button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
