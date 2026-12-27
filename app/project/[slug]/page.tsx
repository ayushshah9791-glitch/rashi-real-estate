import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PROJECT_TOUR_CHAPTERS, projectTourBySlug } from "@/lib/informative-pages";
import { makeRouteMetadata } from "@/lib/seo-metadata";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { ArrowLeft, ArrowRight, CheckCircle2, Layers } from "lucide-react";

export function generateStaticParams() {
  return PROJECT_TOUR_CHAPTERS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const chapter = projectTourBySlug.get(slug);
  if (!chapter) {
    return makeRouteMetadata("Shree Tower Tour", "Visual tour of Shree Tower, Odalbakra, Guwahati.", `/project/${slug}`);
  }
  return makeRouteMetadata(
    chapter.title,
    chapter.subtitle,
    `/project/${chapter.slug}`
  );
}

export default async function ProjectVisualTourPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const chapter = projectTourBySlug.get(slug);
  if (!chapter) {
    notFound();
  }

  const siblingChapters = PROJECT_TOUR_CHAPTERS.filter((c) => c.slug !== chapter.slug);

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow={chapter.eyebrow}
        title={chapter.title}
        subtitle={chapter.subtitle}
        backHref="/projects"
      >
        <Link href={chapter.ctaHref} className="btn-bronze-rect text-[0.75rem]">
          <Layers className="w-4 h-4" />
          <span>{chapter.ctaLabel}</span>
        </Link>
      </SubPageMotionHeader>

      <div className="w-[100%] max-w-6xl mx-auto px-5 sm:px-8 pt-12 space-y-12">
        <div className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-[0_22px_54px_rgba(17,18,20,0.08)]">
          <div className="lg:col-span-7 bg-[#0B0B0D] relative min-h-[280px] sm:min-h-[420px]">
            <img
              src={chapter.imageSrc}
              alt={chapter.imageAlt}
              className="w-[100%] h-[100%] object-cover"
            />
          </div>
          <div className="lg:col-span-5 p-7 sm:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <span className="text-[0.6875rem] font-mono uppercase tracking-[0.2em] text-[#8D7147] block">
                Architectural Perspective
              </span>
              <h2 className="font-serif text-[1.75rem] sm:text-[2rem] font-normal text-[#1D1D1F] leading-tight">
                {chapter.title}
              </h2>
              <p className="text-[0.9375rem] text-[#484B52] leading-relaxed">
                {chapter.overview}
              </p>
              <ul className="space-y-2.5 pt-2 border-t-[1px] border-[#1D1D1F]/10">
                {chapter.highlights.map((h) => (
                  <li key={h} className="flex items-start gap-2.5 text-[0.875rem] text-[#1D1D1F]/85">
                    <CheckCircle2 className="w-4 h-4 text-[#6E542B] shrink-0 mt-1" />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap gap-3 pt-4 border-t-[1px] border-[#1D1D1F]/10">
              <Link href={chapter.ctaHref} className="btn-emerald-rect text-[0.75rem]">
                <span>{chapter.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 text-[#D4BE98]" />
              </Link>
              <Link href="/schedule-site-visit" className="btn-hairline-dark text-[0.75rem]">
                <span>Book Site Visit</span>
              </Link>
            </div>
          </div>
        </div>

        <section className="space-y-5">
          <div className="flex items-center justify-between border-b-[1px] border-[#1D1D1F]/10 pb-4">
            <h2 className="font-serif text-[1.625rem] text-[#1D1D1F]">
              More Project Views
            </h2>
            <Link href="/projects" className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono text-[#6E542B] hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Developments</span>
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {siblingChapters.map((c) => (
              <Link
                key={c.slug}
                href={`/project/${c.slug}`}
                className="group bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 hover:border-[#B59461] rounded-[22px] overflow-hidden shadow-[0_10px_28px_rgba(17,18,20,0.05)] transition-colors"
              >
                <div className="aspect-[16/10] bg-[#0B0B0D] overflow-hidden">
                  <img
                    src={c.imageSrc}
                    alt={c.imageAlt}
                    loading="lazy"
                    decoding="async"
                    className="w-[100%] h-[100%] object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>
                <div className="p-5 space-y-1.5">
                  <span className="text-[0.6875rem] font-mono text-[#8D7147] uppercase">{c.eyebrow}</span>
                  <h3 className="font-serif text-[1.25rem] text-[#1D1D1F]">{c.title}</h3>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
