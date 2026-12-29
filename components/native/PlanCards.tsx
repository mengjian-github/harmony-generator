"use client";

import Link from "next/link";
import { useState } from "react";
import CheckoutLink from "./CheckoutLink";

// The pricing page's three plan cards, side by side, behind one billing
// choice. Prices and allowances are the contract's (content/pricing.json):
// the prose sections and comparison table below the cards keep the detail.
type Plan = {
  id: string;
  name: string;
  price: string;
  /** Regular price, struck through beside an intro price. */
  regular?: string;
  /** What the plan bills at after the intro period. */
  then?: string;
  note?: string;
  features: string[];
  popular?: boolean;
  cta: { label: string; href: string; product?: string };
};

function plans(annual: boolean): Plan[] {
  return [
    {
      id: "free",
      name: "Free",
      price: "$0",
      features: [
        "Load a recording and build harmony",
        "Download a real processed WAV",
        "No account, no card",
      ],
      cta: { label: "Start free", href: "/#tool" },
    },
    {
      id: "studio",
      name: "Studio",
      price: annual ? "$72/yr" : "$1",
      regular: annual ? undefined : "$8",
      then: annual ? undefined : "then $8/mo",
      note: annual
        ? "Saves 25% against twelve months at the monthly rate."
        : "Intro: $1 first month, monthly billing, new customers.",
      popular: true,
      features: [
        "Up to 6 harmony parts on one take",
        "Files up to 30 minutes",
        "24-bit / 44.1 kHz WAV export",
      ],
      cta: annual
        ? { label: "Get Studio annual — $72/year", href: "/api/pay/checkout?plan=studio-annual", product: "studio-annual" }
        : { label: "Get Studio — $1 first month, then $8/mo", href: "/api/pay/checkout?plan=studio", product: "studio" },
    },
    {
      id: "producer",
      name: "Producer",
      price: annual ? "$200/yr" : "$20/mo",
      note: annual ? "Saves 17% against twelve months at the monthly rate." : undefined,
      features: [
        "Up to 8 harmony parts",
        "Files up to 120 minutes",
        "32-bit / 96 kHz WAV export",
      ],
      cta: annual
        ? { label: "Get Producer annual — $200/year", href: "/api/pay/checkout?plan=producer-annual", product: "producer-annual" }
        : { label: "Get Producer — $20/mo", href: "/api/pay/checkout?plan=producer", product: "producer" },
    },
  ];
}

export default function PlanCards() {
  const [annual, setAnnual] = useState(false);
  return (
    <section aria-label="Plans and prices">
      <div className="hg-plan-head">
        <div className="hg-billing-toggle" role="group" aria-label="Billing period">
          <button type="button" aria-pressed={!annual} onClick={() => setAnnual(false)}>
            Monthly
          </button>
          <button type="button" aria-pressed={annual} onClick={() => setAnnual(true)}>
            Yearly
          </button>
        </div>
      </div>
      <div className="hg-plan-grid">
        {plans(annual).map((plan) => (
          <div
            key={plan.id}
            className={plan.popular ? "hg-plan-card hg-plan-card-popular" : "hg-plan-card"}
          >
            {plan.popular ? <span className="hg-plan-badge">Most popular</span> : null}
            <h2>{plan.name}</h2>
            <p className="hg-plan-price">
              {plan.price}
              {plan.regular ? (
                <s className="hg-plan-regular">{plan.regular}</s>
              ) : null}
            </p>
            {plan.then ? <p className="hg-plan-note">{plan.then}</p> : null}
            {plan.note ? <p className="hg-plan-note">{plan.note}</p> : null}
            <ul>
              {plan.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            {plan.cta.product ? (
              <CheckoutLink
                href={plan.cta.href}
                product={plan.cta.product}
                className="hg-btn hg-btn-primary"
              >
                {plan.cta.label}
              </CheckoutLink>
            ) : (
              <Link href={plan.cta.href} className="hg-btn hg-btn-secondary">
                {plan.cta.label}
              </Link>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
