import { z } from "zod";
import { isLocale, type Locale } from "@/i18n/locales";

// The messages a visitor can see when a field is wrong, in the language of
// the form they used. The API routes read `locale` from the request first
// (requestLocale), then validate with that language's schema.
const MESSAGES = {
  fr: {
    nameRequired: "Indiquez votre nom",
    nameShort: "Nom trop court",
    emailRequired: "Indiquez votre email",
    emailInvalid: "Email invalide",
  },
  en: {
    nameRequired: "Please enter your name",
    nameShort: "Name is too short",
    emailRequired: "Please enter your email",
    emailInvalid: "Invalid email address",
  },
} as const satisfies Record<Locale, Record<string, string>>;

/** The form's language, from the raw request body; French by default. */
export function requestLocale(json: unknown): Locale {
  const value = (json as { locale?: unknown } | null)?.locale;
  return isLocale(value) ? value : "fr";
}

// The one contact form (December 2026): nom, email, then two optional
// fields. A site means an audit + homepage draft request; no site, a question
// (or a firm without a site, whose audit starts from its Google listing).
// `site` is free text, not a URL: visitors type "monsite.ch" without a scheme.
export function contactSchemaFor(locale: Locale) {
  const m = MESSAGES[locale];
  return z.object({
    name: z.string({ required_error: m.nameRequired }).trim().min(2, m.nameShort).max(120),
    email: z.string({ required_error: m.emailRequired }).trim().email(m.emailInvalid).max(200),
    site: z.string().trim().max(300).default(""),
    message: z.string().trim().max(4000).default(""),
    // Free-form: Swiss numbers get written 076 612 27 41, +41 76 612 27 41 and
    // several other ways, and rejecting a real number loses a lead. No field
    // sends it any more; kept optional so an old cached page doesn't break.
    phone: z.string().trim().max(40).optional(),
    tier: z.enum(["showcase", "growth", "partnership"]).optional(),
    source: z
      .enum(["hero", "services", "final-cta", "direct", "contact"])
      .default("direct"),
    locale: z.enum(["fr", "de", "en"]).default("fr"),
    // Honeypot. Deliberately permissive: the route inspects this field and
    // answers a silent 200 so the bot believes it succeeded. Constraining it to
    // max(0) here made zod reject first, which returned a 422 naming `website`
    // as the offending field — telling the bot precisely which input to leave
    // empty next time, and leaving the route's honeypot branch unreachable.
    website: z.string().optional(),
  });
}

export type ContactInput = z.infer<ReturnType<typeof contactSchemaFor>>;
