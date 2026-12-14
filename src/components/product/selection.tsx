"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** Shared colour/shade + size selection for the gallery and the purchase panel. */
type Selection = {
  swatch: string | undefined;
  size: string | undefined;
  setSwatch: (slug: string) => void;
  setSize: (size: string) => void;
};

const Ctx = createContext<Selection | null>(null);

export function SelectionProvider({
  initialSwatch,
  swatchSlugs,
  children,
}: {
  initialSwatch?: string;
  swatchSlugs: string[];
  children: ReactNode;
}) {
  const [swatch, setSwatchState] = useState(initialSwatch);
  const [size, setSize] = useState<string | undefined>();

  // Deep link support: /product/slug?color=maroon (page itself stays static/ISR).
  useEffect(() => {
    let cancelled = false;
    // Microtask (not rAF): runs even in background tabs, and keeps setState out of the effect body.
    queueMicrotask(() => {
      if (cancelled) return;
      const fromUrl = new URLSearchParams(window.location.search).get("color");
      if (fromUrl && swatchSlugs.includes(fromUrl)) setSwatchState(fromUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [swatchSlugs]);

  const setSwatch = (slug: string) => {
    setSwatchState(slug);
    const url = new URL(window.location.href);
    url.searchParams.set("color", slug);
    window.history.replaceState(null, "", url);
  };

  return <Ctx.Provider value={{ swatch, size, setSwatch, setSize }}>{children}</Ctx.Provider>;
}

export function useSelection(): Selection {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSelection must be used inside SelectionProvider");
  return v;
}
