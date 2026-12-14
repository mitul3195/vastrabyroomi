"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { activeNavKey, primaryNav, shopMenu } from "@/config/navigation";
import { cn } from "@/lib/utils";

const rowClass = "flex min-h-12 w-full items-center text-base";

/** Mobile menu: Home · Shop (expandable: Ethnic Wear / Beauty) · About Us · Contact · Track order. */
export function MobileNav({ labels }: { labels: { open: string; close: string; menu: string } }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const active = activeNavKey(pathname);
  const [shopOpen, setShopOpen] = useState(active === "shop");
  const panelId = useId();
  const shopId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Close the panel whenever the route changes (derived-state pattern, no effect needed).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("a,button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const items = [...primaryNav, { href: "/track-order", label: "Track order" }];

  return (
    <div className="md:hidden">
      <button
        ref={buttonRef}
        type="button"
        className="inline-flex size-11 items-center justify-center rounded-full hover:bg-secondary"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? labels.close : labels.open}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
      </button>
      <div
        ref={panelRef}
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b bg-background shadow-lg"
      >
        <nav aria-label={labels.menu} className="container-page py-2">
          <ul>
            {items.map((item) =>
              "shop" in item ? (
                <li key="shop" className="border-b border-border/60">
                  <button
                    type="button"
                    className={cn(rowClass, "justify-between", active === "shop" && "font-medium")}
                    aria-expanded={shopOpen}
                    aria-controls={shopId}
                    onClick={() => setShopOpen((o) => !o)}
                  >
                    {item.label}
                    <ChevronDown
                      className={cn("size-5 transition-transform", shopOpen && "rotate-180")}
                      aria-hidden
                    />
                  </button>
                  <div id={shopId} hidden={!shopOpen} className="pb-3 pl-3">
                    {shopMenu.groups.map((group) => (
                      <div key={group.label} className="mt-1">
                        <p className="py-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                          {group.label}
                        </p>
                        <ul>
                          {group.items.map((link) => (
                            <li key={link.href}>
                              <Link
                                href={link.href}
                                className={cn(
                                  "flex min-h-11 items-center",
                                  pathname === link.href && "font-medium text-primary",
                                )}
                              >
                                {link.label}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                    <Link
                      href={shopMenu.all.href}
                      className="mt-1 flex min-h-11 items-center font-medium text-primary"
                    >
                      {shopMenu.all.label} →
                    </Link>
                  </div>
                </li>
              ) : (
                <li key={item.href} className="border-b border-border/60 last:border-0">
                  <Link
                    href={item.href}
                    className={cn(rowClass, active === item.href && "font-medium text-primary")}
                    aria-current={active === item.href ? "page" : undefined}
                  >
                    {item.label}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>
      </div>
    </div>
  );
}
