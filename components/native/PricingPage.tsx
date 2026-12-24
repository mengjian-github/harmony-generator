import Link from "next/link";
import type { Route, SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { ProseSection, ProseTable, ProseFaq, inlineWithLinks } from "./Prose";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";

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
      <SiteHeader brand={config.brandName} brandLogo={config.brandLogo} nav={config.nav} />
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
                {content.ctas.map((cta) => (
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
                ))}
              </div>
            ) : null}
          </div>
        </section>

        {content.sections.map((section) => (
          <section key={section.id} id={section.id} className="hg-prose-band">
            <div className="hg-prose-col">
              <ProseSection section={section} />
            </div>
          </section>
        ))}

        {content.sections.find((s) => s.id === "plan-cards")?.table ? (
          <section className="hg-prose-band">
            <div className="hg-prose-col">
              <ProseTable table={content.sections.find((s) => s.id === "plan-cards")!.table as never} />
              {content.sections.find((s) => s.id === "plan-cards")?.table?.lastCheckedAt ? (
                <p className="hg-smallprint">
                  Checked <time dateTime={content.sections.find((s) => s.id === "plan-cards")!.table!.lastCheckedAt}>{content.sections.find((s) => s.id === "plan-cards")!.table!.lastCheckedAt}</time>
                </p>
              ) : null}
            </div>
          </section>
        ) : null}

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
      <SiteFooter
        brand={config.brandName}
        footerGroups={config.footerGroups}
        footerNote={config.footerNote}
      />
    </>
  );
}
