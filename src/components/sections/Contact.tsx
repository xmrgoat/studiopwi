import { getDictionary } from "@/content";
import type { Locale } from "@/i18n/locales";
import { routes } from "@/i18n/routes";
import ContactForm, { type ContactFormCopy } from "@/components/ui/ContactForm";
import Reveal from "@/components/motion/Reveal";
import styles from "./Contact.module.css";

// Server component wrapper — only the form itself is a client island.
//
// One form (December 2026): "Audit + maquette gratuits" — nom, email, then
// the site and a message, both optional. A site asks for the free audit +
// homepage draft; without one it is a question. Either way it lands on
// /merci, one count in Analytics. The call is a single quiet line, "Vous
// préférez en parler ? Réserver un appel · WhatsApp". In the source it
// follows the form, so a phone reads intro → form → call; on desktop the
// grid lifts it under the intro, beside the form. Replies within 24 h.
//
// `page` renders the same section as the /contact page: the title becomes the
// page's h1, the intro shows on load instead of on scroll (it is above the
// fold, and the h1 must never fade), and the contact page's review is added.
export default function Contact({ locale, page = false }: { locale: Locale; page?: boolean }) {
  const { site, services, ui } = getDictionary(locale);
  const { title, trustSignals, call, phoneLabel, form } = site.contact;
  const quote = page ? site.contactPage.quote : null;
  const Title = page ? "h1" : "h2";
  // One level under the section title, whichever that is.
  const Sub = page ? "h2" : "h3";

  // The client form gets only the strings it renders.
  const formCopy: ContactFormCopy = {
    name: form.name,
    email: form.email,
    site: form.site,
    message: form.message,
    submit: form.submit,
    reassurance: form.reassurance,
    offerPrefill: form.offerPrefill,
    error: ui.contactError,
    sending: ui.sending,
    contactEmail: site.email,
    tiers: services.tiers.map(({ id, title }) => ({ id, title })),
    thanksHref: routes.thanks[locale],
  };

  const formBlock = (
    <>
      <div className={styles.formHead}>
        <Sub className={styles.formTitle}>{form.title}</Sub>
        <p className={styles.formLead}>{form.lead}</p>
      </div>
      <ContactForm locale={locale} copy={formCopy} source="contact" />
    </>
  );

  const intro = (
    <>
      <Title className={styles.title}>{title}</Title>

      <ul className={styles.signals}>
        {trustSignals.map((signal) => (
          <li key={signal} className={styles.signal}>
            <span className={styles.check} aria-hidden="true" />
            {signal}
          </li>
        ))}
      </ul>
    </>
  );

  return (
    <section
      className={`section ${styles.section} ${page ? styles.page : ""}`}
      id={site.ids.contact}
    >
      <div className={`grid ${styles.grid} ${quote ? styles.withQuote : ""}`}>
        {page ? (
          <div className={styles.copy}>{intro}</div>
        ) : (
          <Reveal className={styles.copy}>{intro}</Reveal>
        )}

        {/* On /contact the form is above the fold: a Reveal would keep it at
            opacity 0 until hydration (about 6.5 s on a slow phone, and the
            page's LCP), so there it shows on load like the intro. */}
        {page ? (
          <div className={styles.formCol}>{formBlock}</div>
        ) : (
          <Reveal className={styles.formCol} order={1}>
            {formBlock}
          </Reveal>
        )}

        <Reveal className={styles.call} order={2}>
          <p className={styles.callLine}>
            <span className={styles.callLead}>{call.lead}</span>{" "}
            <a href={site.booking.url} target="_blank" rel="noopener noreferrer">
              {call.booking}
              <span className="sr-only">{ui.newTab}</span>
            </a>
            <span className={styles.sep} aria-hidden="true">
              ·
            </span>
            <a href={site.whatsapp.url} target="_blank" rel="noopener noreferrer">
              <span className={styles.whatsappIcon} aria-hidden="true" />
              {site.whatsapp.label}
              <span className="sr-only">{ui.newTab}</span>
            </a>
          </p>
          {site.phone && (
            <p className={styles.phone}>
              {phoneLabel} :{" "}
              <a href={`tel:${site.phone.replace(/[^\d+]/g, "")}`}>{site.phone}</a>
            </p>
          )}
        </Reveal>

        {quote && (
          <Reveal as="figure" className={styles.quote} order={3}>
            <blockquote className={styles.quoteText}>
              {ui.quoteOpen}
              {quote.text}
              {ui.quoteClose}
            </blockquote>
            <figcaption className={styles.quoteAuthor}>{quote.author}</figcaption>
          </Reveal>
        )}
      </div>
    </section>
  );
}
