import type { CSSProperties } from "react";
import { chf, getDictionary } from "@/content";
import type { Locale } from "@/i18n/locales";
import Link from "next/link";
import { routes } from "@/i18n/routes";
import Button from "@/components/ui/Button";
import Reveal from "@/components/motion/Reveal";
import styles from "./Services.module.css";

// Server component. The three tiers are a list — screen readers announce the
// count, which is useful context when comparing offers.
//
// Each feature row carries its index as --i, which the stylesheet uses to
// tick the checks in one after another once the card is in view.
//
// Two places (December 2026): the homepage shows the three packages and a
// link to /services; `page` renders /services, where the headline is the h1
// (shown on load, never faded: it is the LCP candidate), every heading moves
// up a level, and the monthly care plans follow the packages.
const indexed = (i: number) => ({ "--i": i }) as CSSProperties;
export default function Services({ locale, page = false }: { locale: Locale; page?: boolean }) {
  const { services, site, ui } = getDictionary(locale);
  const Title = page ? "h1" : "h2";
  const Card = page ? "h2" : "h3";
  const Plan = page ? "h3" : "h4";
  const header = (
    <>
      <Title className={styles.headline}>{services.headline}</Title>
      <p className={styles.intro}>{services.intro}</p>
    </>
  );
  return (
    <section
      className={`section ${styles.section} ${page ? styles.page : ""}`}
      id={site.ids.services}
    >
      {page ? (
        <div className={`grid ${styles.header}`}>{header}</div>
      ) : (
        <Reveal className={`grid ${styles.header}`}>{header}</Reveal>
      )}

      <ul className={`grid ${styles.cards}`}>
        {services.tiers.map((tier, i) => (
          <Reveal
            as="li"
            key={tier.id}
            order={i}
            className={tier.featured ? `${styles.card} ${styles.featured}` : styles.card}
          >
            {tier.featured && (
              <span className={styles.badge}>{services.featuredBadge}</span>
            )}

            <Card className={styles.title}>{tier.title}</Card>
            <p className={styles.duration}>{tier.duration}</p>
            <p className={styles.price}>{chf(tier.price, locale)}</p>
            <p className={styles.payment}>{tier.payment}</p>
            <p className={styles.description}>{tier.description}</p>

            <ul className={styles.features}>
              {tier.features.map((feature, j) => (
                <li key={feature} className={styles.feature} style={indexed(j)}>
                  {/* The exported check, drawn as a mask so it can take the
                      card's text colour — ink on the plain cards, accent on
                      the inverted one — from one asset. */}
                  <span className={styles.check} aria-hidden="true" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <div className={styles.cta}>
              <Button
                href={tier.cta.href}
                variant={tier.featured ? "primary" : "outline"}
                fullWidth
                offer={tier.id}
              >
                {tier.cta.label}
                {/* Three identical labels read alike in a screen reader's
                    link list; the package name tells them apart. */}
                <span className="sr-only"> — {tier.title}</span>
              </Button>
            </div>
          </Reveal>
        ))}
      </ul>

      <Reveal className={`grid ${styles.footnoteRow}`}>
        <p className={styles.footnote}>{services.reassurance}</p>
        {!page && (
          <p className={styles.careLink}>
            <span className={styles.careLinkLead}>{services.careLink.lead}</span>{" "}
            <Link href={routes.services[locale]}>{services.careLink.label}</Link>
          </p>
        )}
      </Reveal>

      {page && (
        <>
          {/* Monthly care plans — lighter than the tier cards: no per-card
              CTA, one button under the block instead (Figma Services frame).
              h2 under the page's h1, plan names h3, so no level is skipped. */}
          <Reveal className={`grid ${styles.careHeader}`}>
            <Card className={styles.careHeadline}>{services.care.headline}</Card>
            <p className={styles.careIntro}>{services.care.intro}</p>
          </Reveal>

          <ul className={`grid ${styles.careCards}`}>
            {services.care.plans.map((plan, i) => (
              <Reveal
                as="li"
                key={plan.id}
                order={i}
                className={plan.featured ? `${styles.careCard} ${styles.featured}` : styles.careCard}
              >
                {plan.featured && (
                  <span className={styles.badge}>{services.featuredBadge}</span>
                )}
                <Plan className={styles.careTitle}>{plan.title}</Plan>
                <p className={styles.carePrice}>
                  {chf(plan.price, locale)}
                  <span className={styles.carePeriod}>{ui.perMonth}</span>
                </p>
                <ul className={styles.features}>
                  {plan.features.map((feature, j) => (
                    <li key={feature} className={styles.feature} style={indexed(j)}>
                      <span className={styles.check} aria-hidden="true" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </Reveal>
            ))}
          </ul>

          <Reveal className={`grid ${styles.footnoteRow}`}>
            <p className={styles.footnote}>{services.care.footnote}</p>
            <div className={styles.careCta}>
              <Button href={services.care.cta.href} variant="primary">
                {services.care.cta.label}
              </Button>
            </div>
          </Reveal>
        </>
      )}
    </section>
  );
}
