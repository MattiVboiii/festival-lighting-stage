import Link from "next/link";
import type { ReactNode } from "react";
import {
  PRODUCT_COPYRIGHT,
  PRODUCT_LICENSE,
  PRODUCT_NAME,
  PRODUCT_SHORT_NAME,
  PRODUCT_STATUS,
  PRODUCT_VERSION,
} from "@/product/info";

export function BrandMark() {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-amber-500 text-[10px] font-bold text-black">
      {PRODUCT_SHORT_NAME}
    </span>
  );
}

export function BetaBadge() {
  return (
    <span className="rounded-sm border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.16em] text-amber-300">
      {PRODUCT_STATUS}
    </span>
  );
}

export function BrandLockup({
  href = "/",
  subtitle,
}: {
  href?: string;
  subtitle?: string;
}) {
  return (
    <Link href={href} className="flex items-center gap-2">
      <BrandMark />
      <span>
        <span className="flex items-center gap-2">
          <span className="text-xs font-semibold tracking-wide text-zinc-100">
            {PRODUCT_NAME}
          </span>
          <BetaBadge />
        </span>
        {subtitle ? (
          <span className="block text-[10px] uppercase tracking-[0.16em] text-zinc-500">
            {subtitle}
          </span>
        ) : null}
      </span>
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-zinc-800 bg-[#12151a] px-4 py-3 text-[11px] leading-5 text-zinc-500">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p>
          {PRODUCT_NAME} {PRODUCT_VERSION} · {PRODUCT_STATUS}. Copyright © 2026{" "}
          {PRODUCT_COPYRIGHT}. Licensed under {PRODUCT_LICENSE}. No warranty.
        </p>
        <nav className="flex flex-wrap gap-3 text-zinc-400">
          <Link href="/about" className="hover:text-zinc-200">
            About
          </Link>
          <Link href="/privacy" className="hover:text-zinc-200">
            Privacy
          </Link>
          <Link href="/legal" className="hover:text-zinc-200">
            Legal
          </Link>
        </nav>
      </div>
    </footer>
  );
}

export function PublicPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#0d0f13] text-zinc-200">
      <header className="flex h-12 items-center justify-between border-b border-zinc-800 bg-[#12151a] px-4">
        <BrandLockup subtitle={title} />
        <Link href="/" className="text-xs text-amber-400 hover:text-amber-300">
          Dashboard
        </Link>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8">
        <h1 className="text-xl font-semibold text-zinc-100">{title}</h1>
        <div className="mt-4 space-y-4 text-sm leading-6 text-zinc-400">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
