import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DIRECTOR_PROFILES, directorProfileBySlug } from "@/lib/informative-pages";
import { makeRouteMetadata } from "@/lib/seo-metadata";
import { siteData } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { ArrowLeft, ArrowRight, CheckCircle2, Mail, MapPin, ShieldCheck } from "lucide-react";

export function generateStaticParams() {
  return DIRECTOR_PROFILES.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const director = directorProfileBySlug.get(slug);
  if (!director) {
    return makeRouteMetadata("Leadership Profile", "Executive Board profile at Rashi Real Estate, Guwahati.", `/team/${slug}`);
  }
  return makeRouteMetadata(
    `${director.name} — ${director.role}`,
    director.portfolioSummary,
    `/team/${director.slug}`
  );
}

export default async function TeamMemberProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const director = directorProfileBySlug.get(slug);
  if (!director) {
    notFound();
  }

  const otherDirectors = DIRECTOR_PROFILES.filter((d) => d.slug !== director.slug);

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow={`Executive Board · ${siteData.brand.rera_registration}`}
        title={director.name}
        subtitle={`${director.role} at ${siteData.brand.company_name}, Guwahati`}
        backHref="/team"
      />

      <div className="w-[100%] max-w-5xl mx-auto px-5 sm:px-8 pt-12 space-y-10">
        <div className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[28px] p-7 sm:p-11 grid grid-cols-1 md:grid-cols-12 gap-8 items-center shadow-[0_18px_46px_rgba(17,18,20,0.06)]">
          <div className="md:col-span-4 flex flex-col items-center text-center space-y-4">
            <div className="relative w-44 h-44 rounded-full overflow-hidden border-[2px] border-[#D4BE98] bg-[#F5F5F7]">
              <Image
                src={director.photoSrc}
                alt={`${director.name} — ${director.role} at Rashi Real Estate`}
                fill
                className="object-cover"
              />
            </div>
            <span className="inline-flex items-center gap-1.5 py-[0.4em] px-[1em] rounded-full bg-[#F6F3EC] border-[1px] border-[#B59461]/40 text-[0.75rem] font-mono text-[#6E542B]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{director.role}</span>
            </span>
          </div>

          <div className="md:col-span-8 space-y-5">
            <div className="space-y-2">
              <h2 className="font-serif text-[1.875rem] sm:text-[2.25rem] font-normal text-[#1D1D1F]">
                Governance &amp; Project Stewardship
              </h2>
              <p className="text-[0.9375rem] text-[#484B52] leading-relaxed">
                {director.portfolioSummary}
              </p>
            </div>

            <div className="space-y-2.5 pt-2 border-t-[1px] border-[#1D1D1F]/10">
              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#8D7147] block">
                Key Responsibilities
              </span>
              <ul className="space-y-2">
                {director.responsibilities.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[0.875rem] text-[#1D1D1F]/85">
                    <CheckCircle2 className="w-4 h-4 text-[#6E542B] shrink-0 mt-1" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 text-[0.8125rem] text-[#484B52]">
              <div className="flex items-center gap-2 p-3 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10">
                <Mail className="w-4 h-4 text-[#6E542B] shrink-0" />
                <span>{director.directContactEmail}</span>
              </div>
              <div className="flex items-center gap-2 p-3 rounded-[14px] bg-[#FBFBFD] border-[1px] border-[#1D1D1F]/10">
                <MapPin className="w-4 h-4 text-[#6E542B] shrink-0" />
                <span>Lokhra Road, Guwahati 781034</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-[#0B0B0D] text-[#F6F3EC] rounded-[24px] p-7 sm:p-9 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 border-[1px] border-[#D4BE98]/25">
          <div className="space-y-1">
            <span className="text-[0.6875rem] font-mono uppercase tracking-[0.18em] text-[#D4BE98] block">
              Executive Directory
            </span>
            <h3 className="font-serif text-[1.5rem] text-[#FFFFFF]">
              Other Board Members
            </h3>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {otherDirectors.map((other) => (
                <Link
                  key={other.slug}
                  href={`/team/${other.slug}`}
                  className="rounded-full bg-[#161618] border-[1px] border-[#D4BE98]/35 hover:border-[#D4BE98] text-[0.75rem] font-mono text-[#F6F3EC] py-[0.45em] px-[1.1em] transition-colors"
                >
                  {other.name} ({other.role})
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href="/team"
              className="rounded-full border-[1px] border-white/25 hover:border-white text-[0.75rem] font-mono text-[#FFFFFF] py-[0.55em] px-[1.2em] inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Leadership</span>
            </Link>
            <Link
              href="/schedule-site-visit"
              className="rounded-full bg-[#FFFFFF] text-[#111214] hover:bg-[#EBE6DC] text-[0.75rem] font-semibold py-[0.55em] px-[1.2em] inline-flex items-center gap-1.5"
            >
              <span>Schedule Visit</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
