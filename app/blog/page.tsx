"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { siteData, getAssetUrl } from "@/lib/data";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import { ArrowRight, Calendar, BookOpen } from "lucide-react";

export default function BlogPage() {
  const { blog_posts } = siteData;

  return (
    <div className="bg-[#F6F3EC] text-[#111214] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow="Editorial Journal"
        title="Notes & Homeowner Guides"
        subtitle="Perspectives on residential construction quality, Guwahati neighbourhood growth, and transparent RERA buying practices."
        backHref="/"
      />
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-14 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {blog_posts.map((post, i) => {
            const imgPath = getAssetUrl(post.featured_image.local_path);
            return (
              <ArchitecturalReveal key={post.slug} delayIndex={i} variant="scale" className="flex">
              <article
                className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 w-[100%] rounded-[22px] overflow-hidden flex flex-col justify-between hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 group shadow-[0_12px_30px_rgba(17,18,20,0.05)]"
              >
                <div className="space-y-4">
                  <div className="relative w-[100%] h-[220px] overflow-hidden border-b-[1px] border-[#111214]/10">
                    <Image
                      src={imgPath}
                      alt={post.title}
                      fill
                      className="object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </div>

                  <div className="px-6 space-y-3">
                    <div className="flex items-center gap-3 text-[0.6875rem] font-mono uppercase tracking-wider text-[#6E542B] font-semibold">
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

                    <h2 className="font-serif text-[1.375rem] font-normal text-[#111214] leading-snug group-hover:text-[#6E542B] transition-colors">
                      {post.title}
                    </h2>

                    <p className="text-[0.875rem] text-[#484B52] line-clamp-3 leading-relaxed">
                      {post.summary}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-4 mt-4 border-t-[1px] border-[#111214]/10">
                  <Link
                    href={`/blog/${post.slug}`}
                    className="inline-flex items-center gap-2 text-[0.75rem] font-mono font-semibold uppercase tracking-wider text-[#111214] hover:text-[#6E542B] transition-colors"
                  >
                    <span>Read Article</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
              </ArchitecturalReveal>
            );
          })}
        </div>
      </div>
    </div>
  );
}
