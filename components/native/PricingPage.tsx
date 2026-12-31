import Link from "next/link";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { ProseSection, ProseTable, ProseFaq, inlineWithLinks } from "./Prose";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import CheckoutLink from "./CheckoutLink";
import CheckoutStatusNotice from "./CheckoutStatusNotice";
import PlanCards from "./PlanCards";

// Every tier for sale gets its own checkout link on the pricing page, monthly
// and annual alike (each set is in the page's HTML; the billing choice only
// switches which set shows). The links match what the Worker charges for in
// GET /api/pay/plan, so the buyer is sent to their own tier's hosted page.
const PLAN_CTA_HREF: Record<string, string> = {
  studio: "/api/pay/checkout?plan=studio",
  "studio-annual": "/api/pay/checkout?plan=studio-annual",
  producer: "/api/pay/checkout?plan=producer",
  "producer-annual": "/api/pay/checkout?plan=producer-annual",
};

const PLAN_CTA_LABEL: Record<string, string> = {
  studio: "Get Studio",
  "studio-annual": "Get Studio annual — $72/year",
  producer: "Get Producer — $20/mo",
  "producer-annual": "Get Producer annual — $200/year",
};

const PLAN_TIERS = Object.keys(PLAN_CTA_LABEL);

// The pricing page: the contract's plans side by side, scannable, with the
// free tool as the one working path while checkout is not connected. No
// checkout control is rendered until the Worker's payment keys exist.
export default function PricingPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const t = uiStringsFor("en");
  return (
    <>
      <a className="ss-skip" href="#main">
        {t.skipToTool}
      </a>
      <SiteHeader config={config} />
      <main id="main" className="hg-page">
        <section className="hg-prose-band">
          <div className="hg-prose-col">
            <h1 className="hg-doc-h1">{content.h1}</h1>
            {content.heroText ? (
              <p className="hg-doc-lede" style={{ textWrap: "pretty" }}>
                {inlineWithLinks(content.heroText)}
              </p>
            ) : null}
            {content.ctas?.length ? (
              <div className="mt-6 flex flex-wrap items-center gap-3">
                {content.ctas.map((cta) =>
                  cta.href.startsWith("/api/pay/checkout") ? (
                    <CheckoutLink
                      key={cta.href + cta.label}
                      product={cta.product ?? ""}
                      href={cta.href}
                      className={
                        cta.primary
                          ? "hg-btn hg-btn-primary"
                          : "hg-btn hg-btn-secondary"
                      }
                    >
                      {cta.label}
                    </CheckoutLink>
                  ) : (
                    <Link
                      key={cta.href + cta.label}
                      href={cta.href}
                      className={
                        cta.primary
                          ? "hg-btn hg-btn-primary"
                          : "hg-btn hg-btn-secondary"
                      }
                    >
                      {cta.label}
                    </Link>
                  ),
                )}
              </div>
            ) : null}
          </div>
        </section>

        <PlanCards />

        {content.sections.map((section) => (
          <section key={section.id} id={section.id} className="hg-prose-band">
            <div className="hg-prose-col">
              <ProseSection section={section} />
            </div>
          </section>
        ))}

        <section id="get-a-plan" className="hg-prose-band">
          <div className="hg-prose-col">
            <h2>Get a plan</h2>
            {/* Shown only when ?checkout=unavailable / ?canceled=1 / ?pending=1
                lands here (the Worker's navigation redirect, Stripe's return):
                plain words about what happened and a link back to the tool. */}
            <CheckoutStatusNotice />
            <div className="hg-btn-row">
              {PLAN_TIERS.map((plan) => (
                <CheckoutLink
                  key={plan}
                  product={plan}
                  href={`/api/pay/checkout?plan=${plan}`}
                  className={
                    plan === "studio"
                      ? "hg-btn hg-btn-primary"
                      : "hg-btn hg-btn-secondary"
                  }
                >
                  {PLAN_CTA_LABEL[plan]}
                </CheckoutLink>
              ))}
            </div>
            <p className="hg-smallprint">
              Hear it before you pay:{" "}
              <Link href="/#tool">try the built-in demo on the homepage</Link> —
              the same tool renders a real harmony from a synthesised sample,
              free and without sign-up.
            </p>
            <p className="hg-smallprint">
              Prices are the regular monthly and yearly rates. Yearly billing
              saves 25% on Studio and 17% on Producer against twelve months at
              the regular monthly rate — that comparison is against the regular prices, not the intro offer. Over Studio&apos;s actual
              first introductory year — the intro month at its intro price,
              then eleven months at the regular monthly rate, $89 in all — the
              annual button above still comes out $17 ahead.
            </p>
            <p className="hg-smallprint">
              Monthly and yearly billing both start in checkout; you can switch
              the billing period later from your account.
            </p>
            <ProseTable
              table={{
                caption: "Plan prices",
                columns: ["Plan", "Monthly", "Yearly", "Intro offer"],
                rows: [
                  { cells: ["Free", "$0", "$0", "—"] },
                  {
                    cells: [
                      "Studio",
                      "$8/mo",
                      "$72/yr",
                      "$1 first month (new customers)",
                    ],
                  },
                  {
                    cells: ["Producer", "$20/mo", "$200/yr", "—"],
                  },
                ],
              }}
            />
            <p className="hg-smallprint">
              Already subscribed?{" "}
              <a href="/api/pay/portal" data-shipsite-billing-portal="true" style={{ fontWeight: 600 }}>
                Manage or cancel subscription
              </a>{" "}
              — opens the billing portal, where cancellation takes effect at the
              end of the period you have already paid for.
            </p>
          </div>
        </section>

        {content.faq?.length ? (
          <section className="hg-prose-band">
            <div className="hg-prose-col">
              <ProseFaq faq={content.faq} />
            </div>
          </section>
        ) : null}

        <section className="hg-prose-band">
          <div className="hg-prose-col hg-doc-closing">
            <h2 className="hg-doc-h2">{t.pricingClosingTitle}</h2>
            <p className="hg-doc-p">
              {inlineWithLinks(t.pricingClosingBody)}
            </p>
            <Link href="/" className="hg-btn hg-btn-primary mt-2">
              {t.pricingClosingCta}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
