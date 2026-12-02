import { Resend } from "resend";
import { env } from "./env";

const resend = new Resend(env.RESEND_API_KEY);

// The emails stay in French — they are for the owner — with a "Langue" line
// so a reply goes out in the visitor's language. English leads also carry
// "(EN)" at the end of the subject, so they stand out in the inbox without
// breaking the subject prefixes the filters use.
type Lang = "fr" | "de" | "en";
// Padded to line up with each email's other labels.
const langLine = (locale: Lang, width: number) => `${"Langue".padEnd(width)}: ${locale.toUpperCase()}`;
const langTag = (locale: Lang) => (locale === "fr" ? "" : ` (${locale.toUpperCase()})`);

type LeadEmailInput = {
  name: string;
  email: string;
  site: string;
  message: string;
  phone?: string;
  tier?: string;
  source: string;
  locale: Lang;
};

// One form, two kinds of email, told apart by the subject prefix the inbox
// filters use: a site given means "Demande d'audit" (the site first, since it
// is the work to be done); no site, "Nouveau lead".
export async function sendLeadNotification(input: LeadEmailInput) {
  const audit = input.site !== "";
  const tier = input.tier ? ` [${input.tier.toUpperCase()}]` : "";
  const subject =
    (audit
      ? `Demande d'audit${tier} — ${input.name} (${input.site})`
      : `Nouveau lead${tier} — ${input.name}`) + langTag(input.locale);

  return resend.emails.send({
    from: env.RESEND_FROM,
    to: env.LEADS_TO,
    replyTo: input.email,
    subject,
    text: [
      audit ? `Site   : ${input.site}` : null,
      `Nom    : ${input.name}`,
      `Email  : ${input.email}`,
      input.phone ? `Tél.   : ${input.phone}` : null,
      input.tier ? `Tier   : ${input.tier}` : null,
      `Source : ${input.source}`,
      langLine(input.locale, 7),
      "",
      input.message ? "Message :" : "(pas de message)",
      input.message || null,
      audit ? "" : null,
      audit
        ? "À livrer : audit PDF sous 1 à 2 jours ouvrables, maquette de la page d'accueil sous 1 à 3 jours ouvrables."
        : null,
    ]
      .filter((line): line is string => line !== null)
      .join("\n"),
  });
}
