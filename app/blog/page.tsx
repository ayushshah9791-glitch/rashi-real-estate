"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { siteData, getAssetUrl } from "@/lib/data";
import { toUrlSlug } from "@/lib/informative-pages";
import { useSiteData } from "@/components/SiteDataProvider";
import { useDebounce } from "@/lib/useDebounce";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import { ArrowRight, Calendar, BookOpen, Search, SearchX, RotateCcw } from "lucide-react";

export default function BlogPage() {
  const ctx = useSiteData();
  const blog_posts = useMemo(() => {
    const overrides = ctx?.cms.blog_meta || [];
    return siteData.blog_posts.map((post) => {
      const ov = overrides.find((o) => o.slug === post.slug);
      return {
        ...post,
        title: (ov?.title || post.title).replace(/`/g, ""),
        summary: (ov?.summary || post.summary).replace(/`/g, ""),
        category: ov?.category || post.category,
      };
    });
  }, [ctx?.cms.blog_meta]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const debouncedQuery = useDebounce(searchQuery, 200);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(blog_posts.map((p) => p.category)))],
    [blog_posts]
  );

  const filteredPosts = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return blog_posts.filter((post) => {
      if (activeCategory !== "All" && post.category !== activeCategory) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.summary.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q)
      );
    });
  }, [blog_posts, debouncedQuery, activeCategory]);

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-20">
      <SubPageMotionHeader
        eyebrow="Editorial Journal"
        title="Notes & Homeowner Guides"
        subtitle="Perspectives on residential construction quality, Guwahati neighbourhood growth, and transparent RERA buying practices."
        backHref="/"
      />
      <div className="w-[100%] max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 pt-14 space-y-10">
        {/* Debounced Search + Category Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b-[1px] border-[#1D1D1F]/10 pb-6">
          <div className="relative w-[100%] md:w-[44%]">
            <Search className="w-4 h-4 text-[#6E542B] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search blog articles"
              placeholder="Search articles (Odalbakra, RERA, SBUA, Dispur)..."
              className="w-[100%] pl-11 pr-4 py-3 rounded-full bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/15 text-[0.875rem] text-[#1D1D1F] focus:border-[#B59461] focus:outline-none shadow-[0_4px_14px_rgba(17,18,20,0.04)]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`rounded-full text-[0.75rem] font-mono py-[0.45em] px-[1.05em] border-[1px] transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0B0B0D] text-[#F6F3EC] border-[#1D1D1F]"
                      : "bg-[#FFFFFF] text-[#484B52] border-[#1D1D1F]/15 hover:border-[#B59461]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {filteredPosts.length === 0 ? (
          <div className="rounded-[24px] border-[1px] border-[#1D1D1F]/12 bg-[#FFFFFF] p-10 text-center space-y-4 shadow-[0_12px_30px_rgba(17,18,20,0.05)]">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#FBFBFD] border-[1px] border-[#B59461]/40 flex items-center justify-center text-[#6E542B]">
              <SearchX className="w-5 h-5" />
            </div>
            <h2 className="font-serif text-[1.5rem] text-[#1D1D1F]">
              No Matching Articles
            </h2>
            <p className="text-[0.875rem] text-[#5A5D64] max-w-md mx-auto">
              No homeowner guides matched your current filter. Reset filters to view all published notes.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("All");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0B0B0D] text-[#F6F3EC] text-[0.75rem] font-mono py-[0.55em] px-[1.3em] cursor-pointer hover:bg-[#6E542B] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPosts.map((post) => {
              const imgPath = getAssetUrl(post.featured_image.local_path);
              return (
                <article
                  key={post.slug}
                  className="bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/12 w-[100%] rounded-[22px] overflow-hidden flex flex-col justify-between hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 group shadow-[0_12px_30px_rgba(17,18,20,0.05)]"
                >
                  <div className="space-y-4">
                    <div className="relative w-[100%] h-[220px] overflow-hidden border-b-[1px] border-[#1D1D1F]/10">
                      <Image
                        src={imgPath}
                        alt={post.title}
                        fill
                        loading="lazy"
                        className="object-cover group-hover:scale-[1.03] transition-transform duration-500"
                      />
                    </div>

                    <div className="px-6 space-y-3">
                      <div className="flex items-center gap-3 text-[0.6875rem] font-mono uppercase tracking-wider text-[#6E542B] font-semibold">
                        <Link
                          href={`/blog/category/${toUrlSlug(post.category)}`}
                          className="inline-flex items-center gap-1 hover:underline"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          {post.category}
                        </Link>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {post.date}
                        </span>
                      </div>

                      <h2 className="font-serif text-[1.375rem] font-normal text-[#1D1D1F] leading-snug group-hover:text-[#6E542B] transition-colors">
                        {post.title}
                      </h2>

                      <p className="text-[0.875rem] text-[#484B52] line-clamp-3 leading-relaxed">
                        {post.summary}
                      </p>
                    </div>
                  </div>

                  <div className="px-6 pb-6 pt-4 mt-4 border-t-[1px] border-[#1D1D1F]/10">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-2 text-[0.75rem] font-mono font-semibold uppercase tracking-wider text-[#1D1D1F] hover:text-[#6E542B] transition-colors"
                    >
                      <span>Read Article</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
