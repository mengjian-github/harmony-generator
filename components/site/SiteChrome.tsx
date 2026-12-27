"use client";

// The site's shared chrome: the header's stage band and the footer.
// Pages pass brand, nav and footer data from lib/site-config.json (a server
// file); this file never imports site-config itself.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountArea } from "@/components/AccountArea";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";

type NavLink = { label: string; href: string };

export function SiteHeader({
  config,
  currentPath,
}: {
  config: SiteConfig;
  currentPath?: string;
}) {
  const brand = config.brandName;
  const brandLogo = config.brandLogo ?? null;
  const nav: NavLink[] = config.nav;
  const t = uiStringsFor(config.language);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const head = useRef<HTMLElement>(null);
  useEffect(() => {
    const bar = head.current;
    const trigger = bar?.querySelector<HTMLButtonElement>(".hg-menu-btn");
    if (!bar || !trigger) return;
    const narrow = window.matchMedia("(max-width: 960px)");
    const reset = () => {
      setOpen(false);
    };
    const outside = (event: Event) => {
      const node = event.target;
      if (!(node instanceof Node)) return;
      if (!trigger.contains(node) && !bar.querySelector("#hg-mobile-nav")?.contains(node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      if (trigger.getAttribute("aria-expanded") !== "true") return;
      setOpen(false);
      trigger.focus({ preventScroll: true });
    };
    narrow.addEventListener("change", reset);
    document.addEventListener("focusin", outside);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      narrow.removeEventListener("change", reset);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const current = (href: string) => {
    const p = currentPath ?? pathname ?? "/";
    return href === "/" ? p === "/" : p.startsWith(href);
  };
  return (
    <header ref={head} className="hg-stage">
      <div className="mx-auto flex max-w-[1180px] items-center gap-6 px-4 py-3 md:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[var(--stage-text)]"
          aria-label={`${brand} home`}
        >
          {brandLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={brandLogo} alt="" width={30} height={30} className="brand-logo" />
          ) : (
            <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
              <rect x="3" y="12" width="4" height="9" rx="1.5" fill="var(--amber)" />
              <rect x="13" y="7" width="4" height="14" rx="1.5" fill="var(--amber)" />
              <rect x="23" y="12" width="4" height="9" rx="1.5" fill="var(--amber)" />
            </svg>
          )}
          <span className="text-[19px] font-bold tracking-tight">{brand}</span>
        </Link>
        <nav aria-label="Main" className="ml-auto hidden items-center gap-8 md:flex">
          {nav.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={current(l.href) ? "page" : undefined}
              className="rounded px-1 text-[16px] text-[var(--stage-text)] underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-[var(--amber)]"
            >
              {l.label}
            </Link>
          ))}
          <AccountArea />
        </nav>
        <div className="ml-auto flex items-center gap-2 md:hidden">
          <AccountArea />
          <button
            type="button"
            className="hg-menu-btn text-[var(--stage-text)]"
            aria-expanded={open}
            aria-controls="hg-mobile-nav"
            onClick={() => setOpen(!open)}
          >
            {open ? t.menuClose : t.menuOpen}
          </button>
        </div>
      </div>
      <nav
        id="hg-mobile-nav"
        aria-label="Mobile"
        hidden={!open}
        className="border-t border-white/15 px-4 pb-4 pt-2 md:hidden"
      >
          {nav.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={current(l.href) ? "page" : undefined}
              onClick={() => setOpen(false)}
              className="block py-2 text-[16px] text-[var(--stage-text)] underline-offset-4 hover:underline"
          >
            {l.label}
          </Link>
        ))}
        </nav>
    </header>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const brand = config.brandName;
  const footerGroups = config.footerGroups ?? [];
  const footerNote = config.footerNote ?? null;
  const year = new Date().getFullYear();
  return (
    <footer className="hg-foot">
      <div className="hg-shell">
        <div className="grid gap-8 md:grid-cols-3">
          {(footerGroups ?? []).map((g) => (
            <div key={g.title}>
              <h2 className="mb-3 text-[15px] font-semibold text-[var(--foot-ink)]">{g.title}</h2>
              <ul className="space-y-2">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className="text-[15px] text-[var(--foot-ink)] underline-offset-4 hover:underline"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-10 border-t border-white/15 pt-4 text-[14px] text-[var(--foot-ink)] opacity-80">
          {footerNote ? `${footerNote} · ` : ""}© {brand} {year}
        </p>
      </div>
    </footer>
  );
}
