import Link from "next/link";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SiteEvents } from "@/components/SiteEvents";
import { ProseSection, ProseFaq, inlineWithLinks } from "@/components/native/Prose";

export default function GuidePage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language);
  return (
    <div className="hg-page">
      <a className="ss-skip" href="#main">
        {strings.skipToTool}
      </a>
      <SiteHeader config={config} />
      <main id="main" className="hg-body hg-shell">
        <header className="hg-guide-head">
          <p className="hg-eyebrow">
            <Link href="/">Harmony Generator</Link> · Guide
          </p>
          <h1>{content.h1}</h1>
          <p className="hg-lede hg-measure">{inlineWithLinks(content.heroText)}</p>
          {content.ctas && content.ctas.length > 0 && (
            <div className="hg-btn-row">
              {content.ctas.map((cta) =>
                cta.href.startsWith("/") ? (
                  <Link
                    key={cta.href + cta.label}
                    className={cta.primary ? "hg-btn hg-btn-primary" : "hg-btn hg-btn-secondary"}
                    href={cta.href}
                  >
                    {cta.label}
                  </Link>
                ) : (
                  <a
                    key={cta.href + cta.label}
                    className={cta.primary ? "hg-btn hg-btn-primary" : "hg-btn hg-btn-secondary"}
                    href={cta.href}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {cta.label}
                  </a>
                ),
              )}
            </div>
          )}
        </header>
        <div className="hg-guide-layout">
          <nav className="hg-guide-index" aria-label="On this page">
            <p className="hg-guide-index-title">On this page</p>
            <ol>
              {content.sections.map((section) => (
                <li key={section.id}>
                  <a href={`#${section.id}`}>{section.title}</a>
                </li>
              ))}
              {content.faq && content.faq.length > 0 && (
                <li>
                  <a href="#faq">Questions about Harmony Generator</a>
                </li>
              )}
            </ol>
            <Link className="hg-btn hg-btn-primary hg-guide-index-cta" href="/">
              Check your vocal in Harmony Generator
            </Link>
          </nav>
          <div className="hg-guide-prose hg-prose">
            {content.sections.map((section) => (
              <ProseSection key={section.id} section={section} />
            ))}
            {content.faq && content.faq.length > 0 && <ProseFaq faq={content.faq} />}
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
      <SiteEvents />
    </div>
  );
}
