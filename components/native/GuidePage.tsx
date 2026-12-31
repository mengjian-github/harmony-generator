import Link from "next/link";
import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { uiStringsFor, harmonyStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SiteEvents } from "@/components/SiteEvents";
import HarmonyGenerator from "@/components/native/HarmonyGenerator";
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
  const example = content.workedExample;
  return (
    <div className="hg-page">
      <a className="ss-skip" href={content.tool ? "#tool" : "#main"}>
        {strings.skipToTool}
      </a>
      <SiteHeader config={config} />
      <main id="main">
        <div className="hg-body hg-shell">
          <header className="hg-guide-head">
            <p className="hg-eyebrow">
              <Link href="/">Harmony Generator</Link> · Guide
            </p>
            <h1>{content.h1}</h1>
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
        </div>
        {content.tool && (
          <section id="tool" tabIndex={-1} className="hg-stage" aria-label="Harmony Generator">
            <div className="hg-shell">
              <HarmonyGenerator s={harmonyStringsFor(config.language)} />
            </div>
          </section>
        )}
        <div className="hg-body hg-shell">
          <p className="hg-lede hg-measure">{inlineWithLinks(content.heroText)}</p>
        </div>
        {example && (
          <div className="hg-body hg-shell">
            <section id="worked-example" className="hg-section">
              <h2>{example.title}</h2>
              <div className="hg-measure">
                <p>{inlineWithLinks(example.intro)}</p>
                {example.steps.map((step) => (
                  <div key={step.title} className="hg-step-block">
                    <h3>{step.title}</h3>
                    <p>{inlineWithLinks(step.body)}</p>
                  </div>
                ))}
                {example.limitations.length > 0 && (
                  <div className="hg-item-block">
                    <h3>Limitations to expect</h3>
                    <ul>
                      {example.limitations.map((item) => (
                        <li key={item}>{inlineWithLinks(item)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {example.troubleshooting.length > 0 && (
                  <div className="hg-item-block">
                    <h3>If it does not sound right</h3>
                    <ul>
                      {example.troubleshooting.map((item) => (
                        <li key={item.title}>
                          <strong>{item.title}</strong> — {inlineWithLinks(item.body)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <p>
                  <a href="#tool">Open the tool and run this example yourself ↑</a>
                </p>
              </div>
            </section>
          </div>
        )}
        <div className="hg-body hg-shell">
          <div className="hg-guide-layout">
            <nav className="hg-guide-index" aria-label="On this page">
              <p className="hg-guide-index-title">On this page</p>
              <ol>
                {content.tool && (
                  <li>
                    <a href="#tool">Harmony Generator</a>
                  </li>
                )}
                {example && (
                  <li>
                    <a href="#worked-example">Worked example</a>
                  </li>
                )}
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
              <a
                className="hg-btn hg-btn-primary hg-guide-index-cta"
                href={content.tool ? "#tool" : "/"}
              >
                {content.tool ? "Back to the harmony tool" : "Check your vocal in Harmony Generator"}
              </a>
            </nav>
            <div className="hg-guide-prose hg-prose">
              {content.sections.map((section) => (
                <ProseSection key={section.id} section={section} />
              ))}
              {content.faq && content.faq.length > 0 && <ProseFaq faq={content.faq} />}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter config={config} />
      <SiteEvents />
    </div>
  );
}
