import type { HarmonyStrings } from "@/components/native/HarmonyGenerator";
// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.

/** Every string the site's code uses, in the primary language. */
const primary = {
  docClosingTitle: "Back to the tool",
  docClosingBody: "Everything on this page serves the tool itself. Open Harmony Generator and make your next vocal harmony.",
  docClosingCta: "Open Harmony Generator",
  pricingClosingTitle: "Start on the free plan",
  pricingClosingBody: "The free plan is the tool itself — no sign-up, no watermark, nothing to install. Open Harmony Generator and hear a harmony on your own take.",
  pricingClosingCta: "Open Harmony Generator",
  // Chrome
  skipToTool: "Skip to the tool",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  // Home tool: Harmony Generator
  harmonyDropTitle: "Drop your vocal take here",
  harmonyDropHint: "One isolated lead vocal. WAV, MP3, M4A, FLAC or OGG, up to 30 minutes.",
  harmonyChooseButton: "Choose a file",
  harmonyTakeALabel: "Your take",
  harmonyTakeBLabel: "Second take",
  harmonySampleLabel: "No recording at hand?",
  harmonySampleNote: "The sample is a short synthesised phrase. It runs through the same decode, key detection and render path as your own file.",
  harmonySampleButton: "Try the sample take",
  harmonyReplaceLabel: "Replace",
  harmonyClearLabel: "Clear",
  harmonyMoreOptions: "More options",
  harmonyVoicesLabel: "Harmony parts",
  harmonyStageRead: "Reading the file",
  harmonyStagePeaks: "Tracking the melody",
  harmonyStageKey: "Detecting the key",
  harmonyStageVoices: "Building harmony parts",
  harmonyStageRender: "Rendering the mix",
  harmonyKeyLabel: "Key",
  harmonyKeyAuto: "Auto",
  harmonyKeyManual: "Set manually",
  harmonyBlendLabel: "Blend level",
  harmonyBlendReady: "Blend the harmony",
  harmonyBlendWaitA: "Load your take first",
  harmonyBlendWaitB: "Load your take first",
  harmonyWorking: "Working",
  harmonyWorkingNote: "Everything runs in this tab. Your file never leaves your device.",
  harmonyError: "That file could not be read as audio.",
  harmonyTryAgain: "Choose another file",
  harmonyResultLabel: "Your harmony mix",
  harmonyPlay: "Play",
  harmonyPause: "Pause",
  harmonyRestart: "Restart",
  harmonyDownload: "Download WAV",
  harmonyDownloadHint: "16-bit, 44.1 kHz WAV of exactly this mix.",
  harmonyFeedbackNote: "Did this result work for you? Tell us on the contact page.",
  harmonyPlayAria: "Play or pause the harmony mix",
  harmonyStartOver: "Start over with a new take",
  harmonyTime: "{current} / {total}",
  // Contact form
  contactName: "Your name",
  contactEmail: "Email for the reply",
  contactTopic: "What is this about",
  contactMessage: "Your message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactReplyLine: "We will reply to {email}",
  contactStored: "Message stored. We read every message and reply by email.",
  contactFailed: "The message could not be stored. Please try again in a moment.",
  contactMailto: "Open in your mail app instead",
  contactEmpty: "Write a short message so we can reply.",
};

export type UiStringKey = keyof typeof primary;
export type UiStrings = typeof primary;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}

/** The harmony tool's own string set, built from the language's strings. */
export function harmonyStringsFor(language: string): HarmonyStrings {
  const t = uiStringsFor(language);
  return {
    dropTitle: t.harmonyDropTitle,
    dropHint: t.harmonyDropHint,
    chooseButton: t.harmonyChooseButton,
    takeALabel: t.harmonyTakeALabel,
    takeBLabel: t.harmonyTakeBLabel,
    sampleLabel: t.harmonySampleLabel,
    sampleNote: t.harmonySampleNote,
    sampleButton: t.harmonySampleButton,
    replaceLabel: t.harmonyReplaceLabel,
    clearLabel: t.harmonyClearLabel,
    moreOptions: t.harmonyMoreOptions,
    voicesLabel: t.harmonyVoicesLabel,
    stageRead: t.harmonyStageRead,
    stagePeaks: t.harmonyStagePeaks,
    stageKey: t.harmonyStageKey,
    stageVoices: t.harmonyStageVoices,
    stageRender: t.harmonyStageRender,
    keyLabel: t.harmonyKeyLabel,
    keyAuto: t.harmonyKeyAuto,
    keyManual: t.harmonyKeyManual,
    blendLabel: t.harmonyBlendLabel,
    blendReady: t.harmonyBlendReady,
    blendWaitA: t.harmonyBlendWaitA,
    blendWaitB: t.harmonyBlendWaitB,
    working: t.harmonyWorking,
    workingNote: t.harmonyWorkingNote,
    error: t.harmonyError,
    tryAgain: t.harmonyTryAgain,
    resultLabel: t.harmonyResultLabel,
    play: t.harmonyPlay,
    pause: t.harmonyPause,
    restart: t.harmonyRestart,
    download: t.harmonyDownload,
    downloadHint: t.harmonyDownloadHint,
    feedbackNote: t.harmonyFeedbackNote,
    playAria: t.harmonyPlayAria,
    startOver: t.harmonyStartOver,
    time: t.harmonyTime,
  };
}
