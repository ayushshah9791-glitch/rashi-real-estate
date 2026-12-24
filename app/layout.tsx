import type { Metadata } from "next";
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

const SITE_ORIGIN =
  process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.NEXT_PUBLIC_SITE_URL || "https://rashi-real-estate.vercel.app";

export const metadata: Metadata = {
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
    "RERAA KM 183 OF 2023-2024",
    "Lokhra Road Real Estate",
  ],
  title: {
    default: `${siteData.brand.company_name} | Shree Tower Residences, Guwahati`,
    template: `%s | ${siteData.brand.company_name}`,
  },
  description: `RERA Approved 2 & 3 BHK luxury residences across Block A & B at Shree Tower, Odalbakra, Guwahati (5 km from Dispur). Interactive 3D walkthroughs & floor plans.`,
  icons: {
    icon: "/assets/branding/favicon.png",
    shortcut: "/assets/branding/favicon.png",
    apple: "/assets/branding/favicon.png",
  },
  openGraph: {
    title: `${siteData.brand.company_name} — Shree Tower, Odalbakra, Guwahati`,
    description: `RERA Approved 2 & 3 BHK residences (RERAA KM 183 OF 2023-2024), just 5 km from Dispur. Explore interactive 3D floor plans, room views, and book your site visit.`,
    url: SITE_ORIGIN,
    siteName: siteData.brand.company_name,
    images: [
      {
        url: `${SITE_ORIGIN}/assets/og-shree-tower.jpg`,
        secureUrl: `${SITE_ORIGIN}/assets/og-shree-tower.jpg`,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: "Shree Tower Twin Residences by Rashi Real Estate, Odalbakra, Guwahati",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteData.brand.company_name} — Shree Tower, Guwahati`,
    description: `RERA Approved 2 & 3 BHK apartments in Odalbakra (5 km from Dispur) with live 3D floor plans & walkthroughs.`,
    images: [`${SITE_ORIGIN}/assets/og-shree-tower.jpg`],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { brand, projects } = siteData;
  const orgJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "RealEstateAgent",
        "@id": "https://rashirealestate.com/#organization",
        name: brand.company_name,
        url: "https://rashirealestate.com",
        logo: "https://rashirealestate.com/assets/branding/logo.png",
        telephone: `+91-${brand.contact.phone_primary}`,
        email: brand.contact.email,
        address: {
          "@type": "PostalAddress",
          streetAddress: `${brand.contact.address.building}, ${brand.contact.address.street}`,
          addressLocality: "Guwahati",
          addressRegion: "Assam",
          postalCode: brand.contact.address.pincode,
          addressCountry: "IN",
        },
        sameAs: [brand.social_links.facebook, brand.social_links.instagram],
      },
      {
        "@type": "ApartmentComplex",
        name: projects.shree_tower.name,
        description: projects.shree_tower.overview,
        url: "https://rashirealestate.com/shree-tower",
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
    ],
  };

  return (
    <html lang="en" data-astryx-theme="neutral" data-theme="light">
      <head>
        <link rel="icon" href="/assets/branding/favicon.png" sizes="any" />
        <link rel="preload" as="image" href="/assets/branding/logo.png" />
        <link rel="preload" as="image" href="/assets/reel/shree-tower-sides-day.webp" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
      </head>
      <body className="bg-[#F6F3EC] text-[#111214] font-sans min-h-screen antialiased selection:bg-[#D4BE98] selection:text-[#111214]">
        <ClientLayoutWrapper>{children}</ClientLayoutWrapper>
      </body>
    </html>
  );
}
