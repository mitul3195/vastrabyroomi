"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { activeNavKey, primaryNav, shopMenu } from "@/config/navigation";
import { cn } from "@/lib/utils";

/** Underlined when current — matches the header design (plain text items, thin underline). */
const itemClass = (active: boolean) =>
  cn(
    "relative inline-flex min-h-11 items-center gap-1 px-1 text-[0.95rem] transition-colors hover:text-primary",
    "after:absolute after:inset-x-1 after:bottom-1.5 after:h-px after:origin-left after:bg-current after:transition-transform",
    active
      ? "text-foreground after:scale-x-100"
      : "text-muted-foreground after:scale-x-0 hover:after:scale-x-100",
  );

/**
 * Desktop header navigation: Home · Shop ▾ · About Us · Contact.
 * The Shop dropdown opens on click (and hover with a fine pointer), closes on Escape, outside
 * click, focus leaving it, or navigation. Links stay real <a> elements for crawlers.
 */
export function DesktopNav() {
  const pathname = usePathname();
  const active = activeNavKey(pathname);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const wrapRef = useRef<HTMLLIElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // Close on navigation (derived-state pattern).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onPointer = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // When hover has just opened the menu, the click that usually follows must not close it again.
  const hoverOpenedAt = useRef(0);

  const hoverOpen = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    clearTimeout(closeTimer.current);
    if (!open) hoverOpenedAt.current = Date.now();
    setOpen(true);
  };
  const toggle = () => {
    // Hover and click can land in the same tick, so don't rely on `open` here.
    if (Date.now() - hoverOpenedAt.current < 600) {
      hoverOpenedAt.current = 0;
      setOpen(true);
      return;
    }
    setOpen((o) => !o);
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    closeTimer.current = setTimeout(() => setOpen(false), 150);
  };

  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex items-center gap-7 lg:gap-9">
        {primaryNav.map((item) =>
          "shop" in item ? (
            <li
              key="shop"
              ref={wrapRef}
              className="relative"
              onPointerEnter={hoverOpen}
              onPointerLeave={hoverClose}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
              }}
            >
              <button
                ref={buttonRef}
                type="button"
                className={itemClass(active === "shop")}
                aria-expanded={open}
                aria-controls={panelId}
                onClick={toggle}
              >
                {item.label}
                <ChevronDown
                  className={cn("size-4 transition-transform", open && "rotate-180")}
                  aria-hidden
                />
              </button>

              <div
                id={panelId}
                hidden={!open}
                className="absolute top-full left-1/2 z-50 w-[34rem] -translate-x-1/2 pt-3"
              >
                <div className="rounded-xl border bg-background p-5 shadow-xl">
                  <div className="grid grid-cols-[1.6fr_1fr] gap-6">
                    {shopMenu.groups.map((group) => (
                      <div key={group.label}>
                        <p className="mb-2 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                          {group.label}
                        </p>
                        <ul className="space-y-1">
                          {group.items.map((link) => (
                            <li key={link.href}>
                              <Link
                                href={link.href}
                                className={cn(
                                  "block rounded-lg px-3 py-2 hover:bg-secondary",
                                  pathname === link.href && "bg-secondary",
                                )}
                              >
                                <span className="block font-medium text-foreground">
                                  {link.label}
                                </span>
                                {link.description && (
                                  <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                    {link.description}
                                  </span>
                                )}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 border-t pt-3">
                    <Link
                      href={shopMenu.all.href}
                      className="inline-flex min-h-11 items-center rounded-lg px-3 font-medium text-primary hover:bg-secondary"
                    >
                      {shopMenu.all.label} →
                    </Link>
                  </div>
                </div>
              </div>
            </li>
          ) : (
            <li key={item.href}>
              <Link
                href={item.href}
                className={itemClass(active === item.href)}
                aria-current={active === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
