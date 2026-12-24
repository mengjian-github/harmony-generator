import type { PageContent, Route, SiteConfig } from "@/lib/content";
import { uiStringsFor } from "@/lib/ui-strings";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { SiteEvents } from "@/components/SiteEvents";
import ContactForm from "@/components/native/ContactForm";
import { ProseSection, ProseFaq, inlineWithLinks } from "@/components/native/Prose";

export default function ContactPage({
  route,
  content,
  config,
}: {
  route: Route;
  content: PageContent;
  config: SiteConfig;
}) {
  const strings = uiStringsFor(config.language);
  const email = config.contactEmail;
  return (
    <div className="hg-page">
      <a className="ss-skip" href="#main">
        {strings.skipToTool}
      </a>
      <SiteHeader brand={config.brandName} brandLogo={config.brandLogo} nav={config.nav} />
      <main id="main" className="hg-body hg-shell">
        <div className="hg-contact-grid">
          <div className="hg-contact-copy">
            <h1>{content.h1}</h1>
            <p className="hg-lede hg-measure">{inlineWithLinks(content.heroText)}</p>
            {content.sections.map((section) => (
              <ProseSection key={section.id} section={section} />
            ))}
            {content.faq && content.faq.length > 0 && <ProseFaq faq={content.faq} />}
          </div>
          <aside className="hg-contact-form" aria-label="Contact form">
            <ContactForm email={email ?? undefined} />
          </aside>
        </div>
      </main>
      <SiteFooter
        brand={config.brandName}
        footerGroups={config.footerGroups}
        footerNote={config.footerNote}
      />
      <SiteEvents />
    </div>
  );
}
