import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import Services from "@/components/sections/Services";
import Faq from "@/components/sections/Faq";
import Contact from "@/components/sections/Contact";
import { LocalBusinessLd, ServicesPageLd } from "@/components/seo/JsonLd";
import { getDictionary } from "@/content";
import type { Locale } from "@/i18n/locales";

// /services and /en/services (December 2026): the three packages and the
// monthly care plans, which left the homepage for this page; then a short
// FAQ (services.page.faq, linking to the full list on the homepage) and the
// contact form, so "Commencer mon projet" scrolls to a form on the same page
// and still carries the chosen package into the message. Same components as
// the homepage, not copies. The FAQPage schema stays on the homepage only.
export default function ServicesPage({ locale }: { locale: Locale }) {
  const { services } = getDictionary(locale);
  return (
    <>
      <ServicesPageLd locale={locale} />
      <LocalBusinessLd locale={locale} withCare />
      <Header locale={locale} />
      <main id="main">
        <Services locale={locale} page />
        <Faq
          locale={locale}
          questions={services.page.faq.questions}
          more={services.page.faq.more}
        />
        <Contact locale={locale} />
      </main>
      <Footer locale={locale} />
    </>
  );
}
