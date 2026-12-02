"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { Locale } from "@/i18n/locales";
import Button from "./Button";
import styles from "./ContactForm.module.css";

type Status = "idle" | "submitting" | "error";
/** A field the server rejected (fixable in place) or a send that failed (offer the address). */
type FormError = { message: string; send: boolean };

type Tier = "showcase" | "growth" | "partnership";

type Field = { label: string; placeholder: string };

// Only the strings this form renders, passed in by the server-side Contact
// section, so neither language's whole dictionary ships in the bundle.
export type ContactFormCopy = {
  name: Field;
  email: Field;
  site: Field;
  message: Field;
  submit: string;
  reassurance: string;
  /** "{plan}" becomes the offer's name. */
  offerPrefill: string;
  error: string;
  sending: string;
  contactEmail: string;
  /** The offers a service card can pass in (id → name in this language). */
  tiers: readonly { id: Tier; title: string }[];
  /** Where a successful send lands: /merci or /en/thank-you. */
  thanksHref: string;
};

type Props = {
  locale: Locale;
  copy: ContactFormCopy;
  tier?: Tier;
  source?: "hero" | "services" | "final-cta" | "direct" | "contact";
};

export default function ContactForm({ locale, copy: f, tier: initialTier, source = "direct" }: Props) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<FormError | null>(null);
  const [tier, setTier] = useState<Tier | undefined>(initialTier);
  const messageRef = useRef<HTMLTextAreaElement>(null);

  // A service card's button carries its tier (data-offer, see Button). On
  // that click — before the page has scrolled to the form — note the tier for
  // the lead email and prefill the message with the offer's name, unless the
  // visitor has already written something of their own.
  useEffect(() => {
    let prefill = "";
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-offer]");
      const id = el?.dataset.offer;
      const offer = f.tiers.find((t) => t.id === id);
      if (!offer) return;
      setTier(offer.id);
      const box = messageRef.current;
      if (box && (box.value === "" || box.value === prefill)) {
        prefill = `${f.offerPrefill.replace("{plan}", offer.title)}\n\n`;
        box.value = prefill;
      }
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [f.offerPrefill, f.tiers]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("submitting");
    setError(null);

    const formData = new FormData(e.currentTarget);
    const payload = {
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      site: String(formData.get("site") ?? ""),
      message: String(formData.get("message") ?? ""),
      tier,
      source,
      locale,
      website: String(formData.get("website") ?? ""),
    };

    // The form stays mounted while sending (December 2026: it used to swap
    // in a skeleton, which threw away everything typed whenever a send
    // failed). Only the button changes, to "sending" and disabled.
    let res: Response;
    try {
      res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch {
      setStatus("error");
      setError({ message: f.error, send: true });
      return;
    }
    if (res.ok) {
      // A page, not an in-place panel: each view of /merci (or, in English,
      // /en/thank-you) is a lead in Vercel Analytics. The button stays on
      // "sending" until the route swaps in.
      router.push(f.thanksHref);
      return;
    }
    setStatus("error");
    if (res.status === 422) {
      // A field to correct: the server's message, in the form's language.
      const body = (await res.json().catch(() => null)) as {
        issues?: { fieldErrors?: Record<string, string[]> };
      } | null;
      const first = Object.values(body?.issues?.fieldErrors ?? {}).flat()[0];
      setError({ message: first ?? f.error, send: !first });
      return;
    }
    // 502 (the email didn't go), 429 (rate limit) or anything else: the
    // request is lost, so always the localized message plus the address.
    setError({ message: f.error, send: true });
  }

  // The only form on the site (December 2026), kept to what a reply needs:
  // nom and email, then two optional fields. A site turns the request into
  // the free audit + homepage draft; an empty one means "no site yet" or just
  // a question, which the message carries. The lead email says which.
  return (
    // No noValidate: the browser checks the required name and the email's
    // shape first, in the visitor's language, before anything is sent.
    <form className={styles.form} onSubmit={onSubmit} aria-busy={status === "submitting"}>
      <label className={styles.field}>
        <span className={styles.label}>{f.name.label}</span>
        <input
          type="text"
          name="name"
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          placeholder={f.name.placeholder}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>{f.email.label}</span>
        <input
          type="email"
          name="email"
          required
          maxLength={200}
          autoComplete="email"
          placeholder={f.email.placeholder}
        />
      </label>

      {/* type="text", not "url": "monsite.ch" without https:// is how people
          write it. */}
      <label className={styles.field}>
        <span className={styles.label}>{f.site.label}</span>
        <input
          type="text"
          name="site"
          maxLength={300}
          inputMode="url"
          autoComplete="url"
          placeholder={f.site.placeholder}
        />
      </label>

      <label className={styles.field}>
        <span className={styles.label}>{f.message.label}</span>
        <textarea
          ref={messageRef}
          name="message"
          maxLength={4000}
          rows={5}
          placeholder={f.message.placeholder}
        />
      </label>

      {/* Honeypot — hidden from humans, traps bots. */}
      <label className={styles.honeypot} aria-hidden="true">
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>

      {/* With no database behind the form, a failed send means the enquiry is
          gone — so that error always offers the mail address as a way through
          rather than just reporting failure. A field error doesn't need it. */}
      {error && (
        <p className={styles.error} role="alert">
          {error.message}
          {error.send && (
            <>
              {" "}
              <a className={styles.errorLink} href={`mailto:${f.contactEmail}`}>
                {f.contactEmail}
              </a>
            </>
          )}
        </p>
      )}

      <div className={styles.submit}>
        <Button type="submit" fullWidth disabled={status === "submitting"}>
          {status === "submitting" ? f.sending : f.submit}
        </Button>
        <p className={styles.reassurance}>{f.reassurance}</p>
      </div>
    </form>
  );
}
