import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BLOG_CATEGORIES, blogCategoryBySlug } from "@/lib/informative-pages";
import { getAssetUrl } from "@/lib/data";
import { makeRouteMetadata } from "@/lib/seo-metadata";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { ArrowLeft, ArrowRight, BookOpen, Calendar } from "lucide-react";

export function generateStaticParams() {
  return BLOG_CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = blogCategoryBySlug.get(slug);
  if (!cat) {
    return makeRouteMetadata("Editorial Category", "Real estate buyer guides from Guwahati.", `/blog/category/${slug}`);
  }
  return makeRouteMetadata(
    `${cat.name} — Blog Archive`,
    cat.description,
    `/blog/category/${cat.slug}`
  );
}

export default async function BlogCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cat = blogCategoryBySlug.get(slug);
  if (!cat) {
    notFound();
  }

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow="Editorial Category Archive"
        title={cat.name}
        subtitle={cat.description}
        backHref="/blog"
      />

      <div className="w-[100%] max-w-6xl mx-auto px-5 sm:px-8 pt-12 space-y-10">
        <div className="flex flex-wrap items-center gap-2 border-b-[1px] border-[#1D1D1F]/10 pb-5">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 rounded-full border-[1px] border-[#1D1D1F]/15 hover:border-[#B59461] bg-[#FFFFFF] py-[0.45em] px-[1.05em] text-[0.75rem] font-mono text-[#1D1D1F]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Notes</span>
          </Link>
          {BLOG_CATEGORIES.map((other) => (
            <Link
              key={other.slug}
              href={`/blog/category/${other.slug}`}
              className={`rounded-full py-[0.45em] px-[1.05em] text-[0.75rem] font-mono border-[1px] transition-colors ${
                other.slug === cat.slug
                  ? "bg-[#0B0B0D] text-[#F6F3EC] border-[#1D1D1F]"
                  : "bg-[#FFFFFF] text-[#484B52] border-[#1D1D1F]/15 hover:border-[#B59461]"
              }`}
            >
              {other.name}
            </Link>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cat.posts.map((post) => {
            const imgPath = getAssetUrl(post.featured_image.local_path);
            return (
              <article
                key={post.slug}
                className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[24px] overflow-hidden flex flex-col justify-between shadow-[0_12px_32px_rgba(17,18,20,0.06)] hover:border-[#B59461] transition-colors"
              >
                <div className="aspect-[16/10] bg-[#0B0B0D] overflow-hidden">
                  <img
                    src={imgPath}
                    alt={post.title}
                    loading="lazy"
                    decoding="async"
                    className="w-[100%] h-[100%] object-cover"
                  />
                </div>
                <div className="p-6 flex flex-col justify-between flex-1 space-y-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-[0.6875rem] font-mono text-[#6E542B]">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{post.category}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#5A5D64]">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{post.date}</span>
                      </span>
                    </div>
                    <h2 className="font-serif text-[1.375rem] text-[#1D1D1F] leading-snug">
                      {post.title.replace(/`/g, "")}
                    </h2>
                    <p className="text-[0.875rem] text-[#484B52] leading-relaxed">
                      {post.summary.replace(/`/g, "")}
                    </p>
                  </div>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono font-semibold text-[#6E542B] hover:underline pt-2"
                  >
                    <span>Read Full Article</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
