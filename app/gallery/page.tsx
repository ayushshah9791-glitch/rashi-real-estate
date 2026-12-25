"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { siteData, getAssetUrl } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import { SHREE_TOWER_UNITS } from "@/lib/shreeTower3DData";
import SubPageMotionHeader from "@/components/motion/SubPageMotionHeader";
import ArchitecturalReveal from "@/components/motion/ArchitecturalReveal";
import PhotoSphere360Modal from "@/components/PhotoSphere360Modal";
import ScheduleVisitModal from "@/components/ScheduleVisitModal";
import { Maximize2, X, Eye, Layers, Sparkles } from "lucide-react";

type GalleryCategory = "all" | "exterior" | "campus" | "floorplans" | "interiors";

interface GalleryItem {
  id: string;
  title: string;
  subtitle: string;
  category: Exclude<GalleryCategory, "all">;
  src: string;
}

export default function GalleryPage() {
  const ctx = useSiteData();
  const [activeCat, setActiveCat] = useState<GalleryCategory>("all");
  const [lightbox, setLightbox] = useState<GalleryItem | null>(null);
  const [sphereOpen, setSphereOpen] = useState(false);
  const [activeRoomId, setActiveRoomId] = useState<string>("living");
  const [visitOpen, setVisitOpen] = useState(false);
  const [visitPrefill, setVisitPrefill] = useState("Block A · Unit A - 2 BHK (1,045 Sq. Ft.)");

  useEffect(() => {
    if (!lightbox) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [lightbox]);

  const { projects } = siteData;
  const { shree_tower } = projects;

  const galleryItems: GalleryItem[] = useMemo(() => {
    if (ctx?.cms.galleryItems && ctx.cms.galleryItems.length > 0) {
      return ctx.cms.galleryItems;
    }
    const curated: GalleryItem[] = [
      {
        id: "sides-day",
        title: "Twin-Wing Architectural Elevation",
        subtitle: "Block A & Block B Front-Perspective",
        category: "exterior",
        src: "/assets/reel/shree-tower-sides-day.webp",
      },
      {
        id: "sides-night",
        title: "Twilight Blue-Hour Elevation",
        subtitle: "Warm Interior & Balcony Glow",
        category: "exterior",
        src: "/assets/reel/shree-tower-sides-night.webp",
      },
      {
        id: "aerial-day",
        title: "Aerial Site Masterplan",
        subtitle: "Dual Wing Configuration & Courtyard",
        category: "exterior",
        src: getAssetUrl(shree_tower.hero_renders.aerial_view.local_path),
      },
      {
        id: "front-lit",
        title: "Front Evening Facade",
        subtitle: "Classical Pediments & Ribbed Piers",
        category: "exterior",
        src: "/assets/reel/shree-tower-front-lit.webp",
      },
      {
        id: "terrace-garden",
        title: "Rooftop Landscaped Terrace",
        subtitle: "Crisscross Walkways & Sky Pergola",
        category: "campus",
        src: getAssetUrl(shree_tower.hero_renders.terrace_garden.local_path),
      },
      {
        id: "entrance-gate",
        title: "Main Campus Security Portal",
        subtitle: "Chandra Path Odalbakra Entry",
        category: "campus",
        src: getAssetUrl(shree_tower.hero_renders.entrance_gate.local_path),
      },
      {
        id: "courtyard-fountain",
        title: "Central Courtyard & Fountain Deck",
        subtitle: "Landscaped Drop-off Plaza",
        category: "campus",
        src: "/assets/pano/pano-courtyard.webp",
      },
      {
        id: "block-a-2d",
        title: "Block A Typical Floor CAD",
        subtitle: "Units A–H · 8 Apartments per Level",
        category: "floorplans",
        src: "/assets/projects/block-a-floor-plan.webp",
      },
      {
        id: "block-b-2d",
        title: "Block B Typical Floor CAD",
        subtitle: "Units I–N · 6 Apartments per Level",
        category: "floorplans",
        src: "/assets/projects/block-b-floor-plan.webp",
      },
      {
        id: "block-a-3d",
        title: "Block A 3D Isometric Cutaway",
        subtitle: "Furnished Architectural View",
        category: "floorplans",
        src: "/assets/floorplans/floorplan-typical-3d.webp",
      },
      {
        id: "living-pano",
        title: "Living Hall & Balcony Vista",
        subtitle: "Oak Flooring & Sheer Daylight",
        category: "interiors",
        src: "/assets/pano/pano-living.webp",
      },
      {
        id: "kitchen-pano",
        title: "Two-Tone Modular Kitchen",
        subtitle: "Granite Counter & Utility Balcony",
        category: "interiors",
        src: "/assets/pano/pano-kitchen.webp",
      },
      {
        id: "master-pano",
        title: "Master Suite & Wardrobe",
        subtitle: "Warm Charcoal Headboard & Cove Light",
        category: "interiors",
        src: "/assets/pano/pano-master.webp",
      },
    ];

    shree_tower.gallery.slice(0, 6).forEach((g, idx) => {
      curated.push({
        id: `scraped-${g.id}-${idx}`,
        title: g.title || `Residence Render ${idx + 1}`,
        subtitle: "Official Rashi Archive",
        category: "interiors",
        src: getAssetUrl(g.local_path),
      });
    });

    return curated;
  }, [ctx?.cms.galleryItems, shree_tower]);

  const filtered =
    activeCat === "all"
      ? galleryItems
      : galleryItems.filter((item) => item.category === activeCat);

  const tabs: { id: GalleryCategory; label: string }[] = [
    { id: "all", label: "All Media" },
    { id: "exterior", label: "Elevations" },
    { id: "campus", label: "Terrace & Gate" },
    { id: "floorplans", label: "2D / 3D Plans" },
    { id: "interiors", label: "Interiors" },
  ];

  const sampleUnit = SHREE_TOWER_UNITS[0];
  const sampleRoom = sampleUnit.rooms.find((r) => r.id === activeRoomId) || sampleUnit.rooms[0];

  return (
    <div className="bg-[#FBFBFD] text-[#1D1D1F] min-h-screen pb-24">
      <SubPageMotionHeader
        eyebrow="Architectural Visual Vault"
        title="Gallery & 360° Space Tour"
        subtitle="Inspect verified Shree Tower day/twilight elevations, rooftop gardens, CAD plans, and photoreal room panoramas."
        backHref="/"
      >
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setSphereOpen(true)}
            className="btn-bronze-rect text-[0.75rem] cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Launch 360° Interior Panorama</span>
          </button>
          <Link href="/shree-tower" className="btn-hairline-rect text-[0.75rem]">
            <Layers className="w-4 h-4 text-[#D4BE98]" />
            <span>Open Live 3D Walkthrough</span>
          </Link>
        </div>
      </SubPageMotionHeader>

      <div className="w-[100%] max-w-7xl mx-auto px-4 sm:px-8 lg:px-12 pt-8 sm:pt-12 space-y-6 sm:space-y-10">
        {/* Filter Capsule Rail */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-[1px] border-[#1D1D1F]/12 pb-6">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter gallery by category">
            {tabs.map((tab) => {
              const active = activeCat === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveCat(tab.id)}
                  className={`py-[0.55em] px-[1.35em] rounded-full text-[0.75rem] font-mono uppercase tracking-wider border-[1px] transition-all cursor-pointer ${
                    active
                      ? "bg-[#0B0B0D] text-[#F6F3EC] border-[#1D1D1F]"
                      : "bg-[#FFFFFF] text-[#484B52] border-[#1D1D1F]/15 hover:border-[#B59461]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-mono text-[#6E542B]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{filtered.length} verified visuals</span>
          </span>
        </div>

        {/* Responsive Masonry-Inspired Editorial Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filtered.map((item, idx) => (
            <ArchitecturalReveal key={item.id} delayIndex={idx % 6} variant="scale">
              <button
                type="button"
                onClick={() => setLightbox(item)}
                className="group w-[100%] bg-[#FFFFFF] border-[1px] border-[#1D1D1F]/10 rounded-[22px] overflow-hidden text-left shadow-[0_12px_32px_rgba(17,18,20,0.06)] hover:border-[#B59461] transition-all cursor-pointer"
              >
                <div className="relative w-[100%] h-[200px] sm:h-[240px] bg-[#0B0B0D] overflow-hidden">
                  <Image
                    src={item.src}
                    alt={item.title}
                    fill
                    loading="lazy"
                    className="object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#111214]/75 via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#0B0B0D]/85 text-[#D4BE98] text-[0.625rem] font-mono uppercase tracking-wider border-[1px] border-white/15">
                    {item.category}
                  </span>
                  <span className="absolute bottom-3 right-3 p-2 rounded-full bg-white/90 text-[#1D1D1F] opacity-85 group-hover:opacity-100 transition-opacity">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div className="p-5 space-y-1">
                  <h2 className="font-serif text-[1.25rem] text-[#1D1D1F] leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-[0.8125rem] text-[#5A5D64]">{item.subtitle}</p>
                </div>
              </button>
            </ArchitecturalReveal>
          ))}
        </div>
      </div>

      {/* High-Res Lightbox Dialog (portaled above Navbar stacking context) */}
      {lightbox &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightbox.title}
            className="fixed inset-0 z-[150] bg-[#0B0B0D]/95 lg:backdrop-blur-xl flex flex-col items-center justify-center p-4 gap-4"
            onClick={() => setLightbox(null)}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Close gallery lightbox"
              className="fixed top-5 right-5 z-[160] p-2.5 rounded-full bg-[#161618] border-[1px] border-white/25 text-[#F6F3EC] hover:border-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightbox.src}
              alt={lightbox.title}
              loading="lazy"
              decoding="async"
              className="max-w-[94vw] max-h-[80vh] object-contain rounded-[14px] border-[1px] border-white/15"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="text-center text-[#F6F3EC]" onClick={(e) => e.stopPropagation()}>
              <p className="font-serif text-[1.375rem]">{lightbox.title}</p>
              <p className="text-[0.75rem] font-mono text-[#D4BE98]">{lightbox.subtitle}</p>
            </div>
          </div>,
          document.body
        )}

      {/* 360 Interior Panorama Modal */}
      {sphereOpen && (
        <PhotoSphere360Modal
          isOpen={sphereOpen}
          activeUnit={sampleUnit}
          activeRoom={sampleRoom}
          activeFloor={3}
          spaceMode="room"
          onClose={() => setSphereOpen(false)}
          onSelectRoom={(rid) => setActiveRoomId(rid)}
          onEnquire={(label) => {
            setSphereOpen(false);
            setVisitPrefill(label);
            setVisitOpen(true);
          }}
        />
      )}

      <ScheduleVisitModal
        isOpen={visitOpen}
        onClose={() => setVisitOpen(false)}
        initialUnit={visitPrefill}
      />
    </div>
  );
}
