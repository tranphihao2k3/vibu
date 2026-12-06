"use client";

import React from "react";

interface ViVuLogoProps {
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
}

export default function ViVuLogo({
  size = "md",
  showTagline = true,
}: ViVuLogoProps) {
  const iconBox =
    size === "lg"
      ? "w-14 h-14 rounded-[20px]"
      : size === "sm"
      ? "w-8 h-8 rounded-xl"
      : "w-10 h-10 rounded-2xl";

  const textSize =
    size === "lg"
      ? "text-3xl"
      : size === "sm"
      ? "text-base"
      : "text-xl";

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      {/* Custom Dual-V + Pin Mark */}
      <div
        className={`${iconBox} relative flex items-center justify-center shadow-md shadow-[#5B5CE6]/20 overflow-hidden shrink-0`}
        style={{
          background:
            "linear-gradient(135deg, #FF6B4A 0%, #5B5CE6 55%, #10B981 100%)",
        }}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          className="w-[78%] h-[78%]"
          aria-hidden="true"
        >
          {/* Twin V path evoking travel waves & wings */}
          <path
            d="M10 20L22.5 47L32 27L41.5 47L54 20"
            stroke="#FFFFFF"
            strokeWidth="6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Sun / Location Pin accent dot */}
          <circle cx="32" cy="15" r="4.5" fill="#FBBF24" />
        </svg>
      </div>

      {/* Stylized 2-wordmark ViVu */}
      <div className="text-left leading-none">
        <div
          className={`font-display font-extrabold tracking-tight flex items-baseline ${textSize}`}
        >
          <span className="text-zinc-900">Vi</span>
          <span className="bg-gradient-to-r from-[#FF6B4A] to-[#5B5CE6] bg-clip-text text-transparent">
            Vu
          </span>
        </div>
        {showTagline && (
          <div className="text-[10px] font-bold text-zinc-500 tracking-wider uppercase mt-0.5">
            Travel Planner
          </div>
        )}
      </div>
    </div>
  );
}
