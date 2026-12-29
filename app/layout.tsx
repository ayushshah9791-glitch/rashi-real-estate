import type { Metadata } from "next";
import { headers } from "next/headers";
import "@fontsource/albert-sans/latin-300.css";
import "@fontsource/albert-sans/latin-400.css";
import "@fontsource/albert-sans/latin-500.css";
import "@fontsource/albert-sans/latin-600.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-500.css";
import "@fontsource/jetbrains-mono/latin-600.css";
import "./globals.css";
import ClientLayoutWrapper from "@/components/ClientLayoutWrapper";
import { siteData } from "@/lib/data";
import { getCmsData } from "@/lib/cms";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";
import { isAdminHost } from "@/lib/superadmin-url";
import { sanitizeExternalHref } from "@/lib/url-safety";

const SITE_ORIGIN = getCanonicalSiteOrigin();

function safeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

function toAbsoluteUrl(urlOrPath: string): string {
  if (!urlOrPath) return `${SITE_ORIGIN}/assets/og-shree-tower.jpg`;
  if (/^https?:\/\//i.test(urlOrPath)) return urlOrPath;
  return `${SITE_ORIGIN}${urlOrPath.startsWith("/") ? "" : "/"}${urlOrPath}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getCmsData();
  const faviconUrl = cms.brand.favicon_url || "/assets/branding/favicon.png";
  const bannerUrl = toAbsoluteUrl(cms.brand.share_banner_url || "/assets/og-shree-tower.jpg");
  const title = cms.seo.meta_title || `${cms.brand.company_name} | Shree Tower Residences, Guwahati`;
  const description =
    cms.seo.meta_description ||
    "RERA Approved 2 & 3 BHK luxury residences across Block A & B at Shree Tower, Odalbakra, Guwahati (5 km from Dispur).";

  const reraRegistration = cms.brand.rera_registration ? `RERA ${cms.brand.rera_registration}` : "";

  return {
    metadataBase: new URL(SITE_ORIGIN),
    alternates: {
      canonical: "/",
    },
    keywords: [
      "Rashi Real Estate",
      "Shree Tower Guwahati",
      "Flats in Odalbakra Guwahati",
      "2 BHK Apartment Guwahati",
      "3 BHK Apartment Odalbakra",
      "Assam RERA Approved Flats",
      reraRegistration,
      "Lokhra Road Real Estate",
    ].filter(Boolean) as string[],
    title: {
      default: title,
      template: `%s | ${cms.brand.company_name}`,
    },
    description,
    icons: {
      icon: faviconUrl,
      shortcut: faviconUrl,
      apple: faviconUrl,
    },
    openGraph: {
      title: `${cms.brand.company_name} — Shree Tower, Odalbakra, Guwahati`,
      description,
      url: SITE_ORIGIN,
      siteName: cms.brand.company_name,
      images: [
        {
          url: bannerUrl,
          secureUrl: bannerUrl,
          width: 1200,
          height: 630,
          alt: `${cms.brand.company_name} — Shree Tower Twin Residences, Guwahati`,
        },
      ],
      locale: "en_IN",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: `${cms.brand.company_name} — Shree Tower, Guwahati`,
      description,
      images: [bannerUrl],
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { brand, projects } = siteData;
  const [cms, hdrs] = await Promise.all([getCmsData(), headers()]);
  const isAdminHostHeader = isAdminHost(hdrs.get("host"));
  const socialSameAs = [
    sanitizeExternalHref(cms.brand.facebook, "facebook", brand.social_links.facebook),
    sanitizeExternalHref(cms.brand.instagram, "instagram", brand.social_links.instagram),
  ];
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "RealEstateAgent",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: cms.brand.company_name,
        url: SITE_ORIGIN,
        logo: `${SITE_ORIGIN}/assets/branding/logo.png`,
        telephone: `+91-${cms.brand.phone_primary}`,
        email: cms.brand.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: cms.brand.office_address,
          addressLocality: "Guwahati",
          addressRegion: "Assam",
          postalCode: brand.contact.address.pincode,
          addressCountry: "IN",
        },
        sameAs: socialSameAs,
      },
      {
        "@type": "ApartmentComplex",
        name: projects.shree_tower.name,
        description: cms.shree_tower.overview,
        url: `${SITE_ORIGIN}/shree-tower`,
        address: {
          "@type": "PostalAddress",
          streetAddress: `${projects.shree_tower.location.area}, ${projects.shree_tower.location.landmark}`,
          addressLocality: "Guwahati",
          addressRegion: "Assam",
          postalCode: projects.shree_tower.location.pincode,
          addressCountry: "IN",
        },
        geo: {
          "@type": "GeoCoordinates",
          latitude: 26.1394,
          longitude: 91.7528,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_ORIGIN },
          { "@type": "ListItem", position: 2, name: "Shree Tower", item: `${SITE_ORIGIN}/shree-tower` },
          { "@type": "ListItem", position: 3, name: "Privacy Rights", item: `${SITE_ORIGIN}/privacy-rights` },
        ],
      },
    ],
  };

  const { automationTemplates: _omitAutomationTemplates, legalExtra: rawLegalExtra, ...publicCmsRest } = cms;
  const { cookiesAdminNote: _omitCookiesAdminNote, ...publicLegalExtra } = rawLegalExtra || {};
  const publicInitialCms = {
    ...publicCmsRest,
    legalExtra: publicLegalExtra,
  } as typeof cms;

  return (
    <html lang="en" data-astryx-theme="neutral" data-theme="light">
      <head>
        <meta
          name="dpdp-consent-manager"
          content="cookie-consent; first-party DPDP Act 2023 & Rules 2025 Rule 3 CMP"
        />
        <link rel="preload" as="image" href="/assets/branding/logo.png" />
        <link rel="preload" as="image" href="/assets/reel/shree-tower-sides-day.webp" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(orgJsonLd) }}
        />
      </head>
      <body className="bg-[#FBFBFD] text-[#1D1D1F] font-sans min-h-screen antialiased selection:bg-[#D4BE98] selection:text-[#0B0B0D]">
        <ClientLayoutWrapper
          isAdminSubdomain={isAdminHostHeader}
          initialCms={publicInitialCms}
        >
          {children}
        </ClientLayoutWrapper>
      </body>
    </html>
  );
}
