"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// What happened when a buy or account link could not finish: the Worker answers
// a browser navigation to /api/pay/checkout with a 303 to
// /pricing/?checkout=unavailable, and the Stripe return lands on
// /pricing/?canceled=1 or /pricing/?pending=1. The pricing page renders this
// notice at the top of "Get a plan" so the visitor reads a plain explanation
// instead of raw JSON or a silent nothing — and links on to the free tool.
// It renders null on every other visit, so the page itself is unchanged.
export default function CheckoutStatusNotice() {
  const [notice, setNotice] = useState<null | "unavailable" | "canceled" | "pending">(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const value = params.get("checkout");
    if (value === "unavailable") setNotice("unavailable");
    else if (value === "canceled" || params.get("canceled") === "1") setNotice("canceled");
    else if (value === "pending" || params.get("pending") === "1") setNotice("pending");
  }, []);

  if (notice === null) return null;
  if (notice === "unavailable") {
    return (
      <div
        role="status"
        data-checkout-notice="unavailable"
        style={{
          marginBlockEnd: "1.5rem",
          padding: "1rem 1.25rem",
          border: "1px solid var(--line, rgba(127,127,127,0.35))",
          borderInlineStart: "4px solid var(--accent, currentColor)",
          borderRadius: "var(--radius, 12px)",
          background: "var(--surface, Canvas)",
          display: "grid",
          gap: "0.5rem",
          justifyItems: "start",
        }}
      >
        <strong style={{ fontSize: "1.05rem" }}>Online checkout is not open yet</strong>
        <p style={{ margin: 0, lineHeight: 1.6 }}>
          We are still completing payment setup for this site, so paid plans cannot be
          bought right now. Nothing has been charged, and there is nothing for you to
          undo. The free Harmony Generator works in full today — open it and make a
          take while the paid plans are on their way.
        </p>
        <span style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <Link href="/" className="hg-btn hg-btn-primary">
            Open the free Harmony Generator
          </Link>
          <Link href="#get-a-plan" className="hg-btn hg-btn-secondary">
            See the plans coming soon
          </Link>
        </span>
      </div>
    );
  }
  return (
    <div
      role="status"
      data-checkout-notice={notice}
      style={{
        marginBlockEnd: "1.5rem",
        padding: "1rem 1.25rem",
        border: "1px solid var(--line, rgba(127,127,127,0.35))",
        borderRadius: "var(--radius, 12px)",
        background: "var(--surface, Canvas)",
        display: "grid",
        gap: "0.5rem",
        justifyItems: "start",
      }}
    >
      <strong style={{ fontSize: "1.05rem" }}>
        {notice === "canceled" ? "Checkout was canceled" : "Payment not confirmed yet"}
      </strong>
      <p style={{ margin: 0, lineHeight: 1.6 }}>
        {notice === "canceled"
          ? "Your payment was not completed, so nothing was charged and no plan was started. You can try again whenever you are ready."
          : "Your payment is still being confirmed, so no plan has been started yet. Nothing is charged twice — check back shortly, or contact us if it stays pending."}
      </p>
    </div>
  );
}
