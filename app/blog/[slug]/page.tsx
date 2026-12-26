import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { siteData, getAssetUrl, blogPostBySlug } from "@/lib/data";
import { getCanonicalSiteOrigin } from "@/lib/site-origin";
import MagneticButton from "@/components/ui/MagneticButton";
import { ArrowLeft, ArrowRight, ShieldCheck, Calendar, BookOpen } from "lucide-react";

export function generateStaticParams() {
  return siteData.blog_posts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = blogPostBySlug.get(slug);
  if (!post) {
    return { title: "Journal Article | Rashi Real Estate" };
  }
  const imageUrl = getAssetUrl(post.featured_image.local_path);
  const siteOrigin = getCanonicalSiteOrigin();
  return {
    title: `${post.title} | Rashi Real Estate Journal`,
    description: post.summary,
    alternates: {
      canonical: `${siteOrigin}/blog/${post.slug}`,
    },
    openGraph: {
      title: post.title,
      description: post.summary,
      type: "article",
      url: `${siteOrigin}/blog/${post.slug}`,
      images: [{ url: imageUrl, alt: post.title }],
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = blogPostBySlug.get(slug);

  if (!post) {
    notFound();
  }

  const featuredImg = getAssetUrl(post.featured_image.local_path);
  const slideImg = post.secondary_image?.local_path
    ? getAssetUrl(post.secondary_image.local_path)
    : "/assets/projects/terrace-garden.webp";

  const paragraphs = post.content_markdown
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const firstHalf = paragraphs.slice(0, Math.ceil(paragraphs.length / 2));
  const secondHalf = paragraphs.slice(Math.ceil(paragraphs.length / 2));

  const siteOrigin = getCanonicalSiteOrigin();
  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    author: {
      "@type": "Organization",
      name: post.author || siteData.brand.company_name,
    },
    publisher: {
      "@type": "Organization",
      name: siteData.brand.company_name,
      url: siteOrigin,
    },
    mainEntityOfPage: `${siteOrigin}/blog/${post.slug}`,
    image: `${siteOrigin}${featuredImg}`,
  };

  const renderArticleBlock = (block: string, key: string) => {
    const clean = block.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");
    if (clean.startsWith("### ")) {
      return (
        <h3 key={key} className="font-serif text-[1.375rem] font-semibold text-[#101E19] pt-2">
          {clean.slice(4)}
        </h3>
      );
    }
    if (clean.startsWith("## ")) {
      return (
        <h2 key={key} className="font-serif text-[1.625rem] sm:text-[2rem] font-semibold text-[#101E19] pt-3">
          {clean.slice(3)}
        </h2>
      );
    }
    if (clean.split("\n").every((l) => l.trim().startsWith("- "))) {
      return (
        <ul key={key} className="list-disc pl-6 space-y-2 text-[#101E19]/85">
          {clean.split("\n").map((item, j) => (
            <li key={`${key}-li-${j}`}>{item.trim().slice(2)}</li>
          ))}
        </ul>
      );
    }
    return <p key={key}>{clean}</p>;
  };

  return (
    <article className="bg-[#F7F5F0] text-[#101E19] min-h-screen pt-28 pb-20 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(articleJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <div className="max-w-4xl mx-auto space-y-8">
        <Link
          href="/blog"
          className="inline-flex items-center gap-2 text-[0.75rem] font-mono uppercase tracking-wider text-[#A67C52] hover:text-[#101E19] transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Journal</span>
        </Link>

        <header className="space-y-4 border-b-[1px] border-[#101E19]/12 pb-8">
          <div className="flex flex-wrap items-center gap-3 text-[0.75rem] font-mono uppercase tracking-wider text-[#A67C52]">
            <span className="inline-flex items-center gap-1">
              <BookOpen className="w-3.5 h-3.5" />
              {post.category}
            </span>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              {post.date}
            </span>
          </div>

          <h1 className="font-serif text-[2.25rem] sm:text-[3.25rem] font-semibold tracking-tight text-[#101E19] leading-[1.08]">
            {post.title}
          </h1>

          <p className="text-[0.875rem] font-mono text-[#4A5A54]">
            By {post.author}
          </p>
        </header>

        <div className="relative w-[100%] h-[320px] sm:h-[460px] rounded-[16px] overflow-hidden border-[1px] border-[#101E19]/12 shadow-[0_14px_36px_rgba(15,14,12,0.08)]">
          <Image src={featuredImg} alt={post.title} fill className="object-cover" priority />
        </div>

        <div className="space-y-6 text-[1rem] text-[#101E19]/85 leading-relaxed">
          <p className="font-serif text-[1.375rem] italic text-[#A67C52] border-l-[2px] border-[#A67C52] pl-5 py-1">
            {post.summary}
          </p>

          {firstHalf.map((para, idx) => renderArticleBlock(para, `p1-${idx}`))}

          <div className="relative h-64 sm:h-80 w-[100%] rounded-[16px] overflow-hidden my-8 border-[1px] border-[#101E19]/12">
            <Image src={slideImg} alt={`${post.title} visual highlight`} fill loading="lazy" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E231D]/85 via-transparent to-transparent flex items-end p-5">
              <p className="text-[0.75rem] text-[#F7F5F0] font-mono">
                Rashi Real Estate · Guwahati Residential Developments ({siteData.brand.rera_registration})
              </p>
            </div>
          </div>

          {secondHalf.length > 0 && (
            <>
              <h2 className="font-serif text-[1.75rem] sm:text-[2.25rem] font-semibold text-[#101E19]">
                Key Project &amp; Location Considerations
              </h2>
              {secondHalf.map((para, idx) => renderArticleBlock(para, `p2-${idx}`))}
            </>
          )}

          <div className="bg-[#0E231D] text-[#F7F5F0] p-7 sm:p-9 rounded-[16px] border-[1px] border-[#D4B483]/35 space-y-4 mt-8">
            <div className="flex items-center gap-2 text-[0.75rem] font-mono uppercase tracking-wider text-[#D4B483]">
              <ShieldCheck className="w-4 h-4" />
              <span>Guwahati Spotlight</span>
            </div>
            <h3 className="font-serif text-[1.5rem] font-semibold text-[#F7F5F0]">
              Inspect Shree Tower in 3D
            </h3>
            <p className="text-[0.875rem] text-[#F7F5F0]/75 leading-relaxed">
              2, 3 and 4 BHK luxury residences in Odalbakra near Savitri Bharali High School. RERA Sanctioned: {siteData.brand.rera_registration}.
            </p>
            <div className="pt-2">
              <MagneticButton
                href="/shree-tower"
                variant="bronze"
                className="text-[0.75rem] uppercase tracking-[0.08em]"
              >
                <span>Launch 3D Explorer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </MagneticButton>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
