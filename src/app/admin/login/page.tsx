import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Package, ShieldCheck, Shirt, Tag } from "lucide-react";
import { siteConfig } from "@/config/site";
import { getAdmin } from "@/server/auth/admin";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const FEATURES = [
  { icon: Package, text: "Confirm WhatsApp orders and mark them paid" },
  { icon: Shirt, text: "Add products, photos, sizes and stock" },
  { icon: Tag, text: "Create coupons and send receipts" },
];

export default async function AdminLoginPage() {
  if (await getAdmin()) redirect("/admin");
  const year = new Date().getFullYear();

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* ───── Brand panel (desktop) ───── */}
      <section
        aria-hidden
        className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-primary to-primary-hover text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12 xl:p-16"
      >
        {/* Decorative arches + glow */}
        <div className="pointer-events-none absolute -top-24 -right-24 size-[28rem] rounded-full bg-gold/15 blur-3xl" />
        <div className="pointer-events-none absolute right-16 -bottom-10 h-[26rem] w-64 rounded-t-full border-2 border-gold/40" />
        <div className="pointer-events-none absolute right-28 -bottom-10 h-[20rem] w-40 rounded-t-full border border-gold/25" />

        <div className="relative flex items-center gap-3">
          <span className="relative size-14 overflow-hidden rounded-full bg-background ring-2 ring-gold/60">
            <Image src="/logo.png" alt="" fill sizes="56px" className="object-cover" priority />
          </span>
          <span>
            <span className="block font-heading text-2xl font-semibold">{siteConfig.name}</span>
            <span className="block text-xs tracking-[0.2em] text-primary-foreground/75 uppercase">
              {siteConfig.tagline}
            </span>
          </span>
        </div>

        <div className="relative max-w-md">
          <p className="text-xs tracking-[0.25em] text-gold uppercase">Store admin</p>
          <p className="mt-3 font-heading text-4xl leading-tight font-semibold xl:text-5xl">
            Everything your shop needs, in one place.
          </p>
          <ul className="mt-8 space-y-4">
            {FEATURES.map((f) => (
              <li key={f.text} className="flex items-center gap-3 text-primary-foreground/90">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-foreground/10 ring-1 ring-primary-foreground/20">
                  <f.icon className="size-5" />
                </span>
                {f.text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-primary-foreground/60">
          © {year} {siteConfig.name}
        </p>
      </section>

      {/* ───── Sign-in ───── */}
      <section className="relative flex items-center justify-center bg-gradient-to-b from-accent/60 to-background px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          {/* Logo for phones / tablets (brand panel is hidden there) */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="relative size-12 overflow-hidden rounded-full bg-background ring-2 ring-gold/50">
              <Image src="/logo.png" alt="" fill sizes="48px" className="object-cover" priority />
            </span>
            <span>
              <span className="block font-heading text-xl font-semibold text-primary">
                {siteConfig.name}
              </span>
              <span className="block text-[0.7rem] tracking-[0.2em] text-gold-text uppercase">
                Store admin
              </span>
            </span>
          </div>

          <div className="rounded-3xl border bg-card p-6 shadow-xl shadow-primary/5 sm:p-10">
            <p className="text-xs font-medium tracking-[0.2em] text-gold-text uppercase">
              Admin panel
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-primary">Welcome back</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Sign in with your admin email and password to manage orders, products and coupons.
            </p>

            <div className="mt-8">
              <LoginForm />
            </div>

            <p className="mt-6 flex items-start gap-2 border-t pt-5 text-xs text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              Only members of the store&apos;s admin team can sign in. Never share your password,
              and sign out on shared computers.
            </p>
          </div>

          <Link
            href="/"
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="size-4" aria-hidden /> Back to the store
          </Link>
        </div>
      </section>
    </main>
  );
}
