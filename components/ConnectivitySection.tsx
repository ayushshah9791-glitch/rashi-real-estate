"use client";

import React, { useState } from "react";
import { siteData } from "@/lib/data";
import { useSiteData } from "@/components/SiteDataProvider";
import EditorialReveal from "@/components/ui/EditorialReveal";
import MagneticButton from "@/components/ui/MagneticButton";
import {
  MapPin,
  Navigation,
  Building,
  Train,
  GraduationCap,
  HeartPulse,
  Calendar,
  Copy,
  Check,
  ExternalLink,
} from "lucide-react";

interface ConnectivitySectionProps {
  onOpenScheduleModal?: () => void;
}

type MapLocationId = "site" | "office";

const MAP_LOCATIONS: Record<
  MapLocationId,
  {
    id: MapLocationId;
    tabLabel: string;
    heading: string;
    address: string;
    landmarkLine: string;
    plusCode?: string;
    coordsLabel: string;
    embedSrc: string;
    mapsUrl: string;
    directionsUrl: string;
  }
> = {
  site: {
    id: "site",
    tabLabel: "Shree Tower Project Site",
    heading: "Shree Tower Construction Site",
    address:
      "Chandra Path, Odalbakra Main Road, Near Sabitri Bharali High School, Kahilipara, Guwahati, Assam 781034",
    landmarkLine: "5.0 km from Dispur Capital Complex",
    plusCode: "Plus Code: 4QR3+55R",
    coordsLabel: "26.1394° N, 91.7528° E",
    embedSrc:
      "https://maps.google.com/maps?q=26.1394,91.7528+(Shree+Tower+Rashi+Real+Estate+Odalbakra+Guwahati)&t=&z=16&ie=UTF8&iwloc=&output=embed",
    mapsUrl: "https://www.google.com/maps/search/?api=1&query=26.1394,91.7528",
    directionsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=26.1394,91.7528",
  },
  office: {
    id: "office",
    tabLabel: "Corporate Head Office",
    heading: "Rashi Real Estate Sales Office",
    address:
      "Arindam Building, 2nd Floor, Lokhra Road, Addagodam, Guwahati, Assam 781034",
    landmarkLine: "Lokhra Road Commercial Corridor",
    coordsLabel: "26.1416° N, 91.7433° E",
    embedSrc:
      "https://maps.google.com/maps?q=26.1416,91.7433+(Rashi+Real+Estate+Sales+Office+Lokhra+Road)&t=&z=15&ie=UTF8&iwloc=&output=embed",
    mapsUrl:
      "https://www.google.com/maps/search/?api=1&query=Arindam+Building+Lokhra+Road+Addagodam+Guwahati+781034",
    directionsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=Arindam+Building+Lokhra+Road+Addagodam+Guwahati+781034",
  },
};

export default function ConnectivitySection({
  onOpenScheduleModal,
}: ConnectivitySectionProps) {
  const ctx = useSiteData();
  const { shree_tower } = siteData.projects;
  const [selectedLoc, setSelectedLoc] = useState<MapLocationId>("site");
  const [copiedId, setCopiedId] = useState<MapLocationId | null>(null);

  const baseMap = MAP_LOCATIONS[selectedLoc];
  const activeMap = {
    ...baseMap,
    address:
      selectedLoc === "site"
        ? ctx?.cms.brand.site_address || baseMap.address
        : ctx?.cms.brand.office_address || baseMap.address,
  };

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(activeMap.address);
      setCopiedId(selectedLoc);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const landmarks = [
    {
      name: "Sabitri Bharali High School",
      dist: "0.2 km",
      time: "2 mins walk",
      icon: GraduationCap,
    },
    {
      name: "Lokhra Road Commercial Spine",
      dist: "0.8 km",
      time: "4 mins drive",
      icon: Navigation,
    },
    {
      name: "Lal Ganesh & Barsapara Stadium",
      dist: "1.5 km",
      time: "6 mins drive",
      icon: Building,
    },
    {
      name: "Dispur Capital Complex",
      dist: "5.0 km",
      time: "14 mins drive",
      icon: MapPin,
    },
    {
      name: "Hayat & Ayursundra Hospitals",
      dist: "3.5 km",
      time: "10 mins drive",
      icon: HeartPulse,
    },
    {
      name: "ISBT Guwahati Transit Hub",
      dist: "4.2 km",
      time: "12 mins drive",
      icon: Train,
    },
    {
      name: "GS Road Retail Corridor",
      dist: "4.8 km",
      time: "14 mins drive",
      icon: Building,
    },
    {
      name: "LGBI Airport (Borjhar)",
      dist: "21.0 km",
      time: "35 mins drive",
      icon: Navigation,
    },
  ];

  return (
    <section
      id="connectivity"
      className="bg-[#FBFBFD] text-[#1D1D1F] border-t-[1px] border-[#1D1D1F]/10 py-12 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-7xl mx-auto space-y-8 sm:space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-end">
          <div className="lg:col-span-7 space-y-2.5 sm:space-y-3">
            <EditorialReveal variant="clip">
              <span className="text-[0.75rem] font-mono text-[#8D7147] block">
                Chandra Path, Odalbakra, Guwahati 781034
              </span>
            </EditorialReveal>

            <EditorialReveal variant="clip" delay={0.08}>
              <h2 className="font-sans font-light text-[1.875rem] sm:text-[3.25rem] tracking-[-0.025em] text-[#111214] leading-[1.08] text-balance">
                Connected to Dispur,{" "}
                <span className="font-serif italic text-[#8D7147]">Schools &amp; Daily Essentials.</span>
              </h2>
            </EditorialReveal>
          </div>

          <div className="lg:col-span-5">
            <EditorialReveal variant="fade-up" delay={0.14}>
              <p className="text-[0.9375rem] text-[#5A5D64] leading-relaxed text-pretty">
                Situated at{" "}
                <strong className="text-[#111214] font-semibold">
                  {shree_tower.location.area}, {shree_tower.location.landmark}
                </strong>{" "}
                only 5 km from Dispur Capital Complex.
              </p>
            </EditorialReveal>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Distance Grid */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-2.5 sm:gap-3.5">
            {landmarks.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.name}
                  className="bg-[#FFFFFF] border-[1px] border-[#111214]/10 p-3.5 sm:p-5 rounded-[16px] sm:rounded-[20px] flex flex-col sm:flex-row items-start gap-2.5 sm:gap-3.5 hover:border-[#B59461] transition-all duration-300 hover:-translate-y-1 shadow-[0_10px_28px_rgba(17,18,20,0.05)]"
                >
                  <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-[#F6F3EC] border-[1px] border-[#111214]/10 flex items-center justify-center shrink-0 text-[#8D7147]">
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1 min-w-0">
                    <h3 className="text-[0.75rem] sm:text-[0.875rem] font-semibold text-[#111214] leading-snug">
                      {item.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[0.6875rem] sm:text-[0.75rem] text-[#5A5D64]">
                      <span className="text-[#8D7147] font-semibold">{item.dist}</span>
                      <span aria-hidden="true">/</span>
                      <span>{item.time}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Interactive Dual-Pin Site & Head Office Map Frame */}
          <div className="lg:col-span-6 rounded-[22px] sm:rounded-[24px] bg-[#0B0B0D] border-[1px] border-white/12 p-3 sm:p-4 flex flex-col justify-between shadow-[0_20px_50px_rgba(0,0,0,0.22)] min-h-[360px] sm:min-h-[420px]">
            {/* Switcher Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 px-1">
              <div className="flex flex-wrap items-center gap-1.5 bg-[#181A1E] p-1 rounded-full border-[1px] border-white/12">
                {(["site", "office"] as MapLocationId[]).map((locKey) => {
                  const loc = MAP_LOCATIONS[locKey];
                  const active = selectedLoc === locKey;
                  return (
                    <button
                      type="button"
                      key={locKey}
                      onClick={() => setSelectedLoc(locKey)}
                      className={`py-[0.42em] px-[1em] rounded-full text-[0.75rem] font-mono transition-colors cursor-pointer ${
                        active
                          ? "bg-[#D4BE98] text-[#111214] font-semibold"
                          : "text-[#F6F3EC]/75 hover:text-[#FFFFFF]"
                      }`}
                    >
                      {loc.tabLabel}
                    </button>
                  );
                })}
              </div>

              <span className="text-[0.6875rem] font-mono text-[#D4BE98]">
                {activeMap.plusCode || activeMap.coordsLabel}
              </span>
            </div>

            <div className="relative w-[100%] h-[290px] sm:h-[330px] rounded-[16px] overflow-hidden border-[1px] border-white/15 bg-[#181A1E] flex-grow">
              <iframe
                key={activeMap.id}
                title={`${activeMap.heading} Google Map`}
                src={activeMap.embedSrc}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-[100%] h-[100%]"
              />
            </div>

            <div className="pt-4 px-2 pb-1 space-y-3 text-[#F7F5F0]">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="text-[0.6875rem] font-mono text-[#D4B483] block">
                    {activeMap.heading} ({activeMap.coordsLabel})
                  </span>
                  <address className="not-italic text-[0.8125rem] font-medium leading-relaxed text-[#F7F5F0]/90">
                    {activeMap.address}
                  </address>
                </div>

                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="py-[0.4em] px-[0.85em] rounded-full border-[1px] border-[#F7F5F0]/20 hover:border-[#D4B483] text-[0.6875rem] font-mono text-[#F7F5F0]/85 inline-flex items-center gap-1.5 shrink-0 self-start transition-colors cursor-pointer"
                >
                  {copiedId === selectedLoc ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#D4B483]" />
                      <span>Copied address</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-[#D4B483]" />
                      <span>Copy address</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <a
                  href={activeMap.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-[0.5em] px-[1.1em] rounded-full border-[1px] border-[#F7F5F0]/25 text-[0.75rem] font-mono text-[#F7F5F0] hover:border-[#D4B483] inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Open Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#D4B483]" />
                </a>

                <a
                  href={activeMap.directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-[0.5em] px-[1.1em] rounded-full border-[1px] border-[#F7F5F0]/25 text-[0.75rem] font-mono text-[#F7F5F0] hover:border-[#D4B483] inline-flex items-center gap-1.5 transition-colors"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#D4B483]" />
                  <span>Get Directions</span>
                </a>

                {onOpenScheduleModal && (
                  <MagneticButton
                    onClick={onOpenScheduleModal}
                    variant="bronze"
                    className="text-[0.75rem]"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Schedule site visit</span>
                  </MagneticButton>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
