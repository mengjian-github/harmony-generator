import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { harmonyStringsFor, uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SiteEvents } from "@/components/SiteEvents";
import HarmonyGenerator from "@/components/native/HarmonyGenerator";
import ContactForm from "@/components/native/ContactForm";
import { ProseSection, ProseFaq, inlineWithLinks } from "@/components/native/Prose";

export default function HomePage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = harmonyStringsFor(config.language);
  const chrome = uiStringsFor(config.language);
  return (
    <div className="hg-page">
      <a className="ss-skip" href="#tool">
        {chrome.skipToTool}
      </a>
      <SiteHeader config={config} />
      <main id="main">
        <section id="tool" className="hg-stage" aria-labelledby="hg-title">
          <div className="hg-shell">
            <h1 id="hg-title">{content.h1}</h1>
            <HarmonyGenerator s={strings} />
            <p className="hg-lede hg-measure">{inlineWithLinks(content.heroText)}</p>
          </div>
        </section>
        <div className="hg-body hg-shell">
          {content.sections.map((section) => (
            <ProseSection key={section.id} section={section} />
          ))}
          {content.faq && content.faq.length > 0 && <ProseFaq faq={content.faq} />}
          <section id="contact" className="hg-contact" aria-labelledby="contact-title">
            <h2 id="contact-title">Contact Harmony Generator</h2>
            <p className="hg-measure">
              Questions about a render, a plan or your data? Send a message and we reply by
              email.
            </p>
            <ContactForm email={config.contactEmail ?? undefined} />
          </section>
          <section className="hg-closing">
            <p>
              <a className="ss-primary hg-closing-link" href="#tool">
                Open Harmony Generator
              </a>
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={config} />
      <SiteEvents />
    </div>
  );
}
