"use client";

import type { MouseEvent } from "react";

import { track } from "@/lib/shipsite-events";

type Props = {
  href: string;
  product: string;
  children: React.ReactNode;
  className?: string;
  "data-shipsite-plan-option"?: boolean;
};

// A named-plan buy control goes straight to that plan's checkout. The moment
// it is pressed it shows a pending state (aria-busy), because the click is
// the link itself: the browser leaves at once for the provider's hosted page.
export default function CheckoutLink({
  href,
  product,
  children,
  className,
  ...rest
}: Props & Record<string, unknown>) {
  const press = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // The funnel kit skips buys pressed inside the result area, and a visitor
    // who reached the buy through the sample take is never counted by it:
    // the page reports the press itself, deduplicated by the events kit.
    track("cta_click", { plan_id: product });
    e.currentTarget.setAttribute("aria-busy", "true");
    if (!e.currentTarget.textContent?.endsWith("\u2026")) {
      e.currentTarget.textContent = `${e.currentTarget.textContent ?? ""}\u2026`;
    }
  };

  const planOption = rest["data-shipsite-plan-option"] === true;
  const dataset: Record<string, string> = planOption
    ? { "data-shipsite-plan-option": "", "data-product": product }
    : { "data-shipsite-checkout": "", "data-product": product };

  return (
    <a
      href={href}
      onClick={press}
      className={className}
      {...dataset}
    >
      {children}
    </a>
  );
}
