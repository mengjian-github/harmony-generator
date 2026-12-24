"use client";

// The contact form: posts to the site's own Worker (/api/_site/contact) and
// reports the outcome in a status line next to the form.

import { useState, type FormEvent } from "react";
import { uiStringsFor } from "@/lib/ui-strings";

const TOPICS = [
  { value: "result", label: "A result that looks wrong" },
  { value: "feature", label: "A missing feature" },
  { value: "billing", label: "A plan or billing question" },
  { value: "privacy", label: "A privacy or deletion request" },
];

export default function ContactForm({ email }: { email?: string }) {
  const t = uiStringsFor("en");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [status, setStatus] = useState<string>("");
  const [replyTo, setReplyTo] = useState<string>("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (state === "sending") return;
    const replyEmail = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();
    if (!replyEmail || !message) {
      setStatus(t.contactEmpty);
      const missing = replyEmail ? "message" : "email";
      const el = form.querySelector<HTMLElement>(`[name="${missing}"]`);
      el?.focus();
      return;
    }
    setState("sending");
    setStatus(t.contactSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") || ""),
          email: replyEmail,
          topic: String(data.get("topic") || ""),
          message,
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error || `HTTP ${res.status}`);
      }
      const storedReplyTo = String(data.get("email") || "");
      setState("done");
      setStatus(t.contactStored);
      setReplyTo(storedReplyTo);
      form.reset();
    } catch {
      // The message is not stored by the form itself: hand the composed
      // message to the visitor's own mail client (the tool spec's client
      // execution) and confirm the reply address on the page.
      const subject = `[Harmony Generator] ${String(data.get("topic") || "")}`;
      const body = `${message}\n\n— ${String(data.get("name") || "")} (${replyEmail})`;
      const anchor = document.createElement("a");
      anchor.href = `mailto:${email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setState("done");
      setStatus(t.contactMailto);
      setReplyTo(replyEmail);
    }
  }

  return (
    <form
      data-shipsite-contact
      data-capability="contact-message"
      data-operation="submit"
      data-state={state === "sending" ? "working" : state === "done" ? "success" : state === "error" ? "error" : "ready"}
      className="hg-form"
      onSubmit={onSubmit}
    >
      <div className="hg-field">
        <label htmlFor="cf-name">{t.contactName}</label>
        <input id="cf-name" name="name" type="text" autoComplete="name" required data-tool-input="name" />
      </div>
      <div className="hg-field">
        <label htmlFor="cf-email">{t.contactEmail}</label>
        <input id="cf-email" name="email" type="email" autoComplete="email" required data-tool-input="email" />
      </div>
      <div className="hg-field">
        <label htmlFor="cf-topic">{t.contactTopic}</label>
        <div className="select-wrap">
          <select id="cf-topic" name="topic" defaultValue={TOPICS[0].value} data-tool-input="topic">
            {TOPICS.map((topic) => (
              <option key={topic.value} value={topic.value}>
                {topic.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="hg-field">
        <label htmlFor="cf-message">{t.contactMessage}</label>
        <textarea id="cf-message" name="message" required rows={6} data-tool-input="message" />
      </div>
      <div className="capability-actions">
        <button
          type="submit"
          className="ss-primary primary"
          data-shipsite-submit
          data-tool-action="primary"
        aria-disabled={state === "sending"}
        aria-busy={state === "sending"}
        title={state === "sending" ? t.contactSending : t.contactSend}
      >
        {state === "sending" ? t.contactSending : t.contactSend}
        </button>
      </div>
      <p
        data-shipsite-status
        role="status"
        aria-live="polite"
        className={state === "error" ? "ss-status is-error" : "ss-status"}
      >
        {status}
        {state === "done" && email ? " " + t.contactReplyLine.replace("{email}", email) : ""}
        {state === "done" && replyTo ? (
          <>
            {" "}
            <strong data-contact-reply>{replyTo}</strong>
          </>
        ) : null}
      </p>
    </form>
  );
}
