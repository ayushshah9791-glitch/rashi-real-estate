import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HOMEOWNER_STORIES, homeownerStoryBySlug } from "@/lib/informative-pages";
import { makeRouteMetadata } from "@/lib/seo-metadata";
import { siteData } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { ArrowLeft, ArrowRight, MapPin, Quote, ShieldCheck, Star } from "lucide-react";

export function generateStaticParams() {
  return HOMEOWNER_STORIES.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const story = homeownerStoryBySlug.get(slug);
  if (!story) {
    return makeRouteMetadata("Homeowner Story", "Verified resident feedback for Shree Tower, Guwahati.", `/testimonials/${slug}`);
  }
  return makeRouteMetadata(
    `${story.author} — Resident Review`,
    `Verified homeowner experience by ${story.author} for ${story.project}, Odalbakra, Guwahati.`,
    `/testimonials/${story.slug}`
  );
}

export default async function HomeownerTestimonialDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const story = homeownerStoryBySlug.get(slug);
  if (!story) {
    notFound();
  }

  const others = HOMEOWNER_STORIES.filter((s) => s.slug !== story.slug);

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow={`Verified Homeowner Voice · ${siteData.brand.rera_registration}`}
        title={story.author}
        subtitle={`Homeowner perspective for ${story.project} in Odalbakra, Guwahati.`}
        backHref="/team"
      />

      <div className="w-[100%] max-w-4xl mx-auto px-5 sm:px-8 pt-12 space-y-10">
        <article className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[28px] p-8 sm:p-12 space-y-6 shadow-[0_18px_46px_rgba(17,18,20,0.06)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b-[1px] border-[#1D1D1F]/10 pb-5">
            <div role="img" className="flex items-center gap-1 text-[#A67C52]" aria-label="5 out of 5 stars">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="w-4 h-4 fill-current" />
              ))}
            </div>
            <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono text-[#6E542B]">
              <ShieldCheck className="w-4 h-4" />
              <span>{story.project} · Verified Customer Review</span>
            </span>
          </div>

          <Quote className="w-8 h-8 text-[#D4BE98]" />

          <blockquote className="font-serif text-[1.375rem] sm:text-[1.75rem] leading-relaxed text-[#1D1D1F]">
            &ldquo;{story.review}&rdquo;
          </blockquote>

          <div className="pt-5 border-t-[1px] border-[#1D1D1F]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="font-serif text-[1.25rem] text-[#1D1D1F]">{story.author}</p>
              <p className="text-[0.8125rem] text-[#5A5D64] flex items-center gap-1.5 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#8D7147]" />
                <span>{story.locationNote}</span>
              </p>
            </div>
            <Link
              href="/shree-tower"
              className="btn-emerald-rect text-[0.75rem]"
            >
              <span>Inspect Shree Tower in 3D</span>
              <ArrowRight className="w-4 h-4 text-[#D4BE98]" />
            </Link>
          </div>
        </article>

        <section className="space-y-4">
          <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
            More Resident Voices
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {others.map((o) => (
              <Link
                key={o.slug}
                href={`/testimonials/${o.slug}`}
                className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 hover:border-[#B59461] rounded-[20px] p-5 space-y-2 transition-colors shadow-[0_8px_22px_rgba(17,18,20,0.04)]"
              >
                <p className="font-serif text-[1.125rem] text-[#1D1D1F]">{o.author}</p>
                <p className="text-[0.75rem] text-[#5A5D64] line-clamp-3">&ldquo;{o.review}&rdquo;</p>
                <span className="inline-flex items-center gap-1 text-[0.6875rem] font-mono text-[#6E542B] pt-1">
                  <span>Read Story</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            ))}
          </div>
          <div className="pt-2">
            <Link href="/team" className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono text-[#6E542B] hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Leadership &amp; Testimonials</span>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
