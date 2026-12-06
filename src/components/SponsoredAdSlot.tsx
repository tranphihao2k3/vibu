"use client";

import React from "react";
import { ArrowUpRight, Megaphone } from "lucide-react";
import { AdRow, recordAdClick } from "@/lib/adminServices";

interface SponsoredAdSlotProps {
  ads: AdRow[];
  placement: AdRow["placement"];
}

export default function SponsoredAdSlot({
  ads,
  placement,
}: SponsoredAdSlotProps) {
  const matching = ads.filter(
    (a) => a.is_active && a.placement === placement
  );

  if (matching.length === 0) return null;

  return (
    <div className="space-y-3">
      {matching.map((ad) => (
        <div
          key={ad.id}
          style={{ backgroundColor: ad.accent_bg || "#FFF4EE" }}
          className="rounded-3xl p-4 sm:p-5 border border-zinc-900/8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="space-y-1 min-w-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/90 border border-zinc-200/80 text-[10px] font-extrabold uppercase tracking-wider text-zinc-600">
              <Megaphone className="w-3 h-3 text-[#FF6B4A]" />
              {ad.badge || "Tài trợ"}
            </div>
            <h3 className="font-display font-extrabold text-sm sm:text-base text-zinc-900">
              {ad.title}
            </h3>
            <p className="text-xs text-zinc-600">{ad.subtitle}</p>
          </div>

          <a
            href={ad.target_url}
            target="_blank"
            rel="noopener noreferrer sponsored"
            onClick={() => recordAdClick(ad)}
            className="tactile-btn shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-zinc-900 hover:bg-[#5B5CE6] text-white text-xs font-bold transition-colors"
          >
            {ad.cta_label || "Xem ngay"}
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      ))}
    </div>
  );
}
