"use client";

// The owner's analytics tags, mounted once per rendered body. Renders nothing:
// on a production build only, its effect appends each tag the site config
// carries (lib/site-config.json, key analyticsTags) to document.head, with the
// vendor's bootstrap written as ordinary code. Preview builds never load any
// tag; missing tags are simply skipped, and an installed tag is never duplicated.
import { useEffect } from "react";

type AnalyticsTagsConfig = {
  ga4?: string;
  clarity?: string;
  gtm?: string;
  cloudflare?: string;
  plausible?: { src?: string; domain?: string } | null;
};

export function AnalyticsTags({ tags }: { tags?: AnalyticsTagsConfig | null }) {
  useEffect(() => {
    if (!tags || process.env.NEXT_PUBLIC_BUILD_ENV !== "production") return;
    const installed = (id: string) => document.getElementById(id) !== null;
    const addScript = (id: string, src: string, attrs: Record<string, string> = {}) => {
      if (installed(id)) return;
      const script = document.createElement("script");
      script.id = id;
      script.src = src;
      script.async = true;
      for (const [key, value] of Object.entries(attrs)) script.setAttribute(key, value);
      document.head.append(script);
    };
    // GA4: the dataLayer/gtag bootstrap as code, then the gtag loader.
    if (tags.ga4 && !installed("ss-tag-ga4")) {
      const w = window as typeof window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
      w.dataLayer = w.dataLayer || [];
      w.gtag = function gtag(...args: unknown[]) {
        w.dataLayer!.push(args);
      };
      w.gtag("js", new Date());
      w.gtag("config", tags.ga4);
      addScript("ss-tag-ga4", `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(tags.ga4)}`);
    }
    // Microsoft Clarity: the queue bootstrap as code, then the tag loader.
    if (tags.clarity && !installed("ss-tag-clarity")) {
      const w = window as typeof window & { clarity?: ((...args: unknown[]) => void) & { q?: unknown[] } };
      w.clarity =
        w.clarity ||
        function clarity(...args: unknown[]) {
          (w.clarity!.q = w.clarity!.q || []).push(args);
        };
      addScript("ss-tag-clarity", `https://www.clarity.ms/tag/${encodeURIComponent(tags.clarity)}`);
    }
    // Google Tag Manager: the container's dataLayer start event, then gtm.js.
    if (tags.gtm && !installed("ss-tag-gtm")) {
      const w = window as typeof window & { dataLayer?: Record<string, unknown>[] };
      w.dataLayer = w.dataLayer || [];
      w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      addScript("ss-tag-gtm", `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(tags.gtm)}`);
    }
    // Cloudflare Web Analytics: the beacon with its token attribute.
    if (tags.cloudflare) {
      addScript("ss-tag-cloudflare", "https://static.cloudflareinsights.com/beacon.min.js", {
        "data-cf-beacon": JSON.stringify({ token: tags.cloudflare }),
      });
    }
    // Plausible: the src and domain come from the config, never written here.
    if (tags.plausible?.src && tags.plausible.domain) {
      try {
        if (new URL(tags.plausible.src).protocol === "https:") {
          addScript("ss-tag-plausible", tags.plausible.src, { "data-domain": tags.plausible.domain });
        }
      } catch {
        // An invalid src is skipped, not thrown into the page.
      }
    }
  }, [tags]);
  return null;
}
