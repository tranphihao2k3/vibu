"use client";

import React from "react";

interface BadgeIconProps {
  icon: string;
  alt?: string;
  imgClassName?: string;
  emojiClassName?: string;
}

export function isImageBadgeIcon(icon?: string | null): boolean {
  if (!icon) return false;
  return icon.startsWith("data:image") || icon.startsWith("http");
}

export default function BadgeIcon({
  icon,
  alt = "Badge",
  imgClassName = "w-7 h-7 rounded-xl object-contain shrink-0",
  emojiClassName = "text-xl leading-none",
}: BadgeIconProps) {
  if (isImageBadgeIcon(icon)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={icon} alt={alt} className={imgClassName} />
    );
  }
  return <span className={emojiClassName}>{icon || "🏅"}</span>;
}
