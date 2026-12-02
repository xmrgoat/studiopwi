import type { Metadata } from "next";
import ServicesPage from "@/components/pages/ServicesPage";
import { getDictionary } from "@/content";
import { pageMetadata } from "@/i18n/metadata";
import { routes } from "@/i18n/routes";

const { services } = getDictionary("en");

export const metadata: Metadata = pageMetadata({
  locale: "en",
  paths: routes.services,
  title: services.page.seo.title,
  description: services.page.seo.description,
});

export default function Page() {
  return <ServicesPage locale="en" />;
}
