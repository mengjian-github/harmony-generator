import Link from "next/link";
import type { ReactNode } from "react";
import type { PageSection } from "@/lib/content";

export type PageTableShape = {
  caption?: string;
  columns?: string[];
  rows?: { cells: string[] }[];
  lastCheckedAt?: string;
};

/** Body copy carries authored [label](href) links: internal hrefs stay in
 *  the site (prefetched), outside links open in a new tab. */
export function inlineWithLinks(text: string): ReactNode[] {
  return text.split(/(\[[^\]]+\]\([^)]+\))/g).map((part, index) => {
    const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!match) return <span key={index}>{part}</span>;
    const [, label, href] = match;
    if (href.startsWith("#")) {
      return (
        <a key={index} href={href}>
          {label}
        </a>
      );
    }
    if (href.startsWith("/")) {
      return (
        <Link key={index} href={href}>
          {label}
        </Link>
      );
    }
    return (
      <a key={index} href={href} target="_blank" rel="noopener noreferrer">
        {label}
      </a>
    );
  });
}

/** One section of approved copy, in the shape content.ts types it.
 *  Every page maps its content.sections through this, so the owner can
 *  reorder sections from the Studio without touching code. */
export function ProseSection({ section }: { section: PageSection }) {
  return (
    <section id={section.id} className="hg-section">
      <h2>{section.title}</h2>
      <div className="hg-measure">
        <p>{inlineWithLinks(section.body)}</p>
        {section.steps?.map((step) => (
          <div key={step.title} className="hg-step-block">
            <h3>{step.title}</h3>
            <p>{inlineWithLinks(step.body)}</p>
          </div>
        ))}
        {section.items?.map((item) => (
          <div key={item.title} className="hg-item-block">
            <h3>{item.title}</h3>
            <p>{inlineWithLinks(item.body)}</p>
          </div>
        ))}
        {section.table && <ProseTable table={section.table as PageTableShape} />}
      </div>
    </section>
  );
}

export function ProseTable({ table }: { table: PageTableShape }) {
  return (
    <figure className="hg-table-figure">
      <div className="ss-scroll">
        <table>
          {table.caption && <caption>{table.caption}</caption>}
          {table.columns && (
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column} scope="col">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {table.rows?.map((row, index) => (
              <tr key={index}>
                {row.cells.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.lastCheckedAt && (
        <figcaption>
          Checked <time dateTime={table.lastCheckedAt}>{table.lastCheckedAt}</time>
        </figcaption>
      )}
    </figure>
  );
}

export function ProseFaq({ faq }: { faq: { question: string; answer: string }[] }) {
  return (
    <section id="faq" className="hg-section">
      <h2>Questions about Harmony Generator</h2>
      <div className="hg-measure">
        <dl className="hg-faq">
          {faq.map((entry) => (
            <div key={entry.question} className="hg-faq-entry">
              <dt>{entry.question}</dt>
              <dd>{inlineWithLinks(entry.answer)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
