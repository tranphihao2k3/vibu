"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Calendar,
  Camera,
  Copy,
  Flame,
  Globe2,
  MapPin,
  Sparkles,
  Star,
} from "lucide-react";
import { DestinationPin, Trip, WandrReview } from "@/types/wandr";
import { CuratedTripRow, incrementCuratedTripClones } from "@/lib/adminServices";
import { COMMUNITY_TEMPLATES } from "@/data/communityData";

interface HomeShowcaseProps {
  myTrips: Trip[];
  communityTrips: Trip[];
  curatedTrips: CuratedTripRow[];
  reviews: WandrReview[];
  currentUserName: string;
  showHotDestinations?: boolean;
  showFeaturedTrips?: boolean;
  showPhotoWall?: boolean;
  onStartFromPin: (pin: DestinationPin) => void;
  onCloneTrip: (trip: Trip) => void;
  onOpenCommunity: () => void;
}

type MoodId = "all" | "mountain" | "beach" | "food" | "international";

interface FeaturedDestination {
  id: string;
  name: string;
  country: string;
  emoji: string;
  lat: number;
  lng: number;
  mood: Exclude<MoodId, "all">;
  moodLabel: string;
  bestSeason: string;
  suggestedDays: string;
  budgetHint: string;
  vibeLine: string;
  imageUrl: string;
  fallbackGradient: string;
}

const FEATURED_DESTINATIONS: FeaturedDestination[] = [
  {
    id: "dest-dalat",
    name: "Đà Lạt",
    country: "Việt Nam",
    emoji: "🌲",
    lat: 11.9404,
    lng: 108.4583,
    mood: "mountain",
    moodLabel: "Săn mây",
    bestSeason: "T10 – T4",
    suggestedDays: "3N2Đ",
    budgetHint: "~2.5tr",
    vibeLine: "Săn mây Cầu Đất, cà phê rừng thông & lẩu gà lá é",
    imageUrl:
      "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=80",
    fallbackGradient: "from-emerald-400 to-teal-600",
  },
  {
    id: "dest-phuquoc",
    name: "Phú Quốc",
    country: "Việt Nam",
    emoji: "🏝️",
    lat: 10.2899,
    lng: 103.984,
    mood: "beach",
    moodLabel: "Biển đảo",
    bestSeason: "T11 – T4",
    suggestedDays: "3N2Đ",
    budgetHint: "~4.2tr",
    vibeLine: "Hoàng hôn Sunset Sanato, lặn ngắm san hô & hải sản tươi",
    imageUrl:
      "https://images.unsplash.com/photo-1540202404-a2f29016b523?auto=format&fit=crop&w=800&q=80",
    fallbackGradient: "from-sky-400 to-blue-600",
  },
  {
    id: "dest-hagiang",
    name: "Hà Giang",
    country: "Việt Nam",
    emoji: "🏔️",
    lat: 22.8233,
    lng: 104.9836,
    mood: "mountain",
    moodLabel: "Phượt đèo",
    bestSeason: "T9 – T3",
    suggestedDays: "4N3Đ",
    budgetHint: "~3.2tr",
    vibeLine: "Đèo Mã Pí Lèng, sông Nho Quế & hoa tam giác mạch",
    imageUrl:
      "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=80",
    fallbackGradient: "from-indigo-400 to-violet-600",
  },
  {
    id: "dest-angiang",
    name: "An Giang",
    country: "Việt Nam",
    emoji: "🌴",
    lat: 10.4114,
    lng: 105.0176,
    mood: "food",
    moodLabel: "Miền Tây",
    bestSeason: "T8 – T11",
    suggestedDays: "2N1Đ",
    budgetHint: "~1.6tr",
    vibeLine: "Hồ Tà Pạ Tri Tôn, rừng tràm Trà Sư & gà đốt Ô Thum",
    imageUrl:
      "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=800&q=80",
    fallbackGradient: "from-lime-500 to-emerald-600",
  },
  {
    id: "dest-danang-hoian",
    name: "Đà Nẵng – Hội An",
    country: "Việt Nam",
    emoji: "🏮",
    lat: 15.8801,
    lng: 108.338,
    mood: "beach",
    moodLabel: "Biển & Phố cổ",
    bestSeason: "T2 – T8",
    suggestedDays: "4N3Đ",
    budgetHint: "~3.8tr",
    vibeLine: "Biển Mỹ Khê, Bà Nà Hills & phố đèn lồng Hội An",
    imageUrl:
      "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=800&q=75",
    fallbackGradient: "from-amber-400 to-orange-500",
  },
  {
    id: "dest-ninhbinh",
    name: "Ninh Bình",
    country: "Việt Nam",
    emoji: "🛶",
    lat: 20.2506,
    lng: 105.9745,
    mood: "mountain",
    moodLabel: "Non nước",
    bestSeason: "T5 – T6",
    suggestedDays: "2N1Đ",
    budgetHint: "~1.9tr",
    vibeLine: "Chèo thuyền Tràng An, Hang Múa & mùa lúa chín Tam Cốc",
    imageUrl:
      "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=800&q=75",
    fallbackGradient: "from-teal-400 to-emerald-600",
  },
  {
    id: "dest-hue",
    name: "Huế",
    country: "Việt Nam",
    emoji: "🏯",
    lat: 16.4637,
    lng: 107.5909,
    mood: "food",
    moodLabel: "Food tour",
    bestSeason: "T1 – T4",
    suggestedDays: "3N2Đ",
    budgetHint: "~2.2tr",
    vibeLine: "Bún bò Huế, cà phê muối, Đại Nội & phá Tam Giang",
    imageUrl:
      "https://images.unsplash.com/photo-1583417319070-4a69db38a482?auto=format&fit=crop&w=800&q=75",
    fallbackGradient: "from-purple-400 to-indigo-600",
  },
  {
    id: "dest-tokyo",
    name: "Tokyo",
    country: "Nhật Bản",
    emoji: "🗼",
    lat: 35.6762,
    lng: 139.6503,
    mood: "international",
    moodLabel: "Quốc tế",
    bestSeason: "T3 – T4",
    suggestedDays: "5N4Đ",
    budgetHint: "~22tr",
    vibeLine: "Shibuya, hoa anh đào, ramen khuya & ngắm núi Phú Sĩ",
    imageUrl:
      "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?auto=format&fit=crop&w=800&q=80",
    fallbackGradient: "from-rose-400 to-pink-600",
  },
  {
    id: "dest-bangkok",
    name: "Bangkok",
    country: "Thái Lan",
    emoji: "🛕",
    lat: 13.7563,
    lng: 100.5018,
    mood: "international",
    moodLabel: "Quốc tế",
    bestSeason: "T11 – T2",
    suggestedDays: "4N3Đ",
    budgetHint: "~8.5tr",
    vibeLine: "Chợ đêm Jodd Fairs, trà sữa Thái & shopping thả ga",
    imageUrl:
      "https://images.unsplash.com/photo-1508009603885-50cf7c579365?auto=format&fit=crop&w=800&q=80",
    fallbackGradient: "from-orange-400 to-rose-500",
  },
];

const MOOD_TABS: { id: MoodId; label: string }[] = [
  { id: "all", label: "✨ Tất cả" },
  { id: "mountain", label: "🏔️ Săn mây & Núi" },
  { id: "beach", label: "🏖️ Biển đảo" },
  { id: "food", label: "🍜 Food tour" },
  { id: "international", label: "✈️ Quốc tế" },
];

export default function HomeShowcase({
  myTrips,
  communityTrips,
  curatedTrips,
  reviews,
  currentUserName,
  showHotDestinations = true,
  showFeaturedTrips = true,
  showPhotoWall = true,
  onStartFromPin,
  onCloneTrip,
  onOpenCommunity,
}: HomeShowcaseProps) {
  const [selectedMood, setSelectedMood] = useState<MoodId>("all");
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  // 1. Live Community Pulse metrics (real data)
  const stats = useMemo(() => {
    const publicTripMap = new Map<string, Trip>();
    for (const t of communityTrips) {
      if (t.isPublished) publicTripMap.set(t.id, t);
    }
    for (const t of myTrips) {
      if (t.isPublished) publicTripMap.set(t.id, t);
    }

    const totalPublicTrips =
      publicTripMap.size + curatedTrips.length + COMMUNITY_TEMPLATES.length;

    const placeSet = new Set<string>();
    for (const t of [...myTrips, ...communityTrips]) {
      if (t.destination?.trim()) {
        placeSet.add(t.destination.trim().toLowerCase());
      }
    }
    for (const r of reviews) {
      if (r.destination?.trim()) {
        placeSet.add(r.destination.trim().toLowerCase());
      }
    }

    const photoCount = reviews.filter((r) => Boolean(r.photoUrl)).length;

    return {
      totalPublicTrips,
      totalReviews: reviews.length,
      photoCount,
      uniqueDestinations: Math.max(placeSet.size, FEATURED_DESTINATIONS.length),
    };
  }, [myTrips, communityTrips, curatedTrips, reviews]);

  // 2. Filtered Curated Destinations
  const visibleDestinations = useMemo(() => {
    if (selectedMood === "all") return FEATURED_DESTINATIONS;
    return FEATURED_DESTINATIONS.filter((d) => d.mood === selectedMood);
  }, [selectedMood]);

  // 3. Featured Cloneable Trips (Curated + User Public + Starter fallback, max 6)
  const featuredTrips = useMemo(() => {
    type FeaturedTripCard = {
      key: string;
      badge: string;
      badgeStyle: string;
      title: string;
      destination: string;
      emoji: string;
      daysCount: number;
      stopsCount: number;
      meta: string;
      onClone: () => void;
    };

    const makeCleanClone = (src: Trip): Trip => ({
      ...src,
      id: `trip-clone-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${src.title} (Bản Clone)`,
      isPublished: false,
      cloneCount: 0,
      members: [
        {
          id: `owner-${Date.now()}`,
          name: currentUserName,
          avatar: "😎",
          role: "owner",
          color: "#5B5CE6",
        },
      ],
      polls: [],
      messages: [],
      checklist: [],
      expenses: [],
      days: (src.days || []).map((d, dIdx) => ({
        ...d,
        id: `day-${Date.now()}-${dIdx}`,
        stops: (d.stops || []).map((s, sIdx) => ({
          ...s,
          stopId: `stop-${Date.now()}-${dIdx}-${sIdx}`,
          done: false,
        })),
      })),
    });

    const cards: FeaturedTripCard[] = [];

    // Admin Official Curated Trips first
    for (const row of curatedTrips) {
      cards.push({
        key: `curated-${row.id}`,
        badge: "✨ Chính thức ViVu",
        badgeStyle: "bg-[#EEF2FF] text-[#5B5CE6] border-indigo-200",
        title: row.title,
        destination: row.destination,
        emoji: row.emoji || "✈️",
        daysCount: row.days_count,
        stopsCount: (row.trip_data?.days || []).reduce(
          (sum, d) => sum + (d.stops?.length || 0),
          0
        ),
        meta: `${row.clones || 0} lượt clone`,
        onClone: () => {
          incrementCuratedTripClones(row);
          onCloneTrip(makeCleanClone(row.trip_data));
        },
      });
    }

    // User-published community trips
    const seenIds = new Set<string>();
    for (const t of [...communityTrips, ...myTrips]) {
      if (!t.isPublished || seenIds.has(t.id)) continue;
      seenIds.add(t.id);
      cards.push({
        key: `comm-${t.id}`,
        badge: "🌍 Cộng đồng chia sẻ",
        badgeStyle: "bg-emerald-50 text-emerald-700 border-emerald-200",
        title: t.title,
        destination: t.destination,
        emoji: t.emoji || "🗺️",
        daysCount: t.days.length,
        stopsCount: t.days.reduce((sum, d) => sum + d.stops.length, 0),
        meta: `bởi ${t.publishedByName || t.members?.[0]?.name || "Thành viên ViVu"}`,
        onClone: () => onCloneTrip(makeCleanClone(t)),
      });
    }

    // Starter templates to fill up to 6 items if needed
    for (const tpl of COMMUNITY_TEMPLATES) {
      if (cards.length >= 6) break;
      cards.push({
        key: `tpl-${tpl.id}`,
        badge: "💡 Lịch trình mẫu",
        badgeStyle: "bg-[#FFF4EE] text-[#E04E2E] border-orange-200",
        title: tpl.trip.title,
        destination: tpl.trip.destination,
        emoji: tpl.trip.emoji || "✨",
        daysCount: tpl.trip.days.length,
        stopsCount: tpl.trip.days.reduce((sum, d) => sum + d.stops.length, 0),
        meta: `${tpl.clones.toLocaleString("vi-VN")} lượt clone`,
        onClone: () => onCloneTrip(makeCleanClone(tpl.trip)),
      });
    }

    return cards.slice(0, 6);
  }, [curatedTrips, communityTrips, myTrips, currentUserName, onCloneTrip]);

  // 4. Community Check-in Photo Wall (prioritize reviews with photos, then recent reviews)
  const showcaseReviews = useMemo(() => {
    const withPhoto = reviews.filter((r) => Boolean(r.photoUrl));
    const withoutPhoto = reviews.filter((r) => !r.photoUrl);
    return [...withPhoto, ...withoutPhoto].slice(0, 6);
  }, [reviews]);

  return (
    <div className="space-y-8 pt-2">
      {/* 1. Live Community Pulse Stats Strip */}
      <div className="clean-card rounded-3xl p-4 sm:p-5 bg-gradient-to-r from-[#EEF2FF]/80 via-white to-[#FFF4EE]/80 border-indigo-100/80">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-5 flex-1">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#EEF2FF] text-[#5B5CE6] flex items-center justify-center shrink-0">
                <Globe2 className="w-4 h-4 sm:w-5 sm:h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-display text-base sm:text-xl font-extrabold text-zinc-900 leading-none">
                  {stats.totalPublicTrips}
                </div>
                <div className="text-[10px] sm:text-xs text-zinc-500 font-medium truncate mt-0.5">
                  Lịch trình mẫu
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#FFF4EE] text-[#FF6B4A] flex items-center justify-center shrink-0">
                <Camera className="w-4 h-4 sm:w-5 sm:h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-display text-base sm:text-xl font-extrabold text-zinc-900 leading-none">
                  {stats.totalReviews}
                </div>
                <div className="text-[10px] sm:text-xs text-zinc-500 font-medium truncate mt-0.5">
                  Review thật
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#ECFDF5] text-emerald-600 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
              </span>
              <div className="min-w-0">
                <div className="font-display text-base sm:text-xl font-extrabold text-zinc-900 leading-none">
                  {stats.uniqueDestinations}+
                </div>
                <div className="text-[10px] sm:text-xs text-zinc-500 font-medium truncate mt-0.5">
                  Điểm đến hot
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCommunity}
            className="tactile-btn px-4 py-2.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            Khám phá Cộng đồng <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 2. Curated Hot Destinations by Vibe */}
      {showHotDestinations && (
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FF6B4A]">
              <Flame className="w-3.5 h-3.5" /> Gợi ý từ ViVu
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-900">
              Điểm đến đang Hot theo Vibe
            </h2>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
            {MOOD_TABS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMood(m.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                  selectedMood === m.id
                    ? "bg-zinc-900 text-white border-zinc-900"
                    : "bg-white text-zinc-600 border-zinc-200 hover:border-[#5B5CE6]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3">
          {visibleDestinations.map((dest) => {
            const imgBroken = brokenImages[dest.id];
            return (
              <motion.div
                key={dest.id}
                whileHover={{ y: -3 }}
                className="snap-start shrink-0 w-[272px] sm:w-auto clean-card rounded-3xl overflow-hidden flex flex-col group"
              >
                <div
                  className={`relative h-40 w-full bg-gradient-to-br ${dest.fallbackGradient} overflow-hidden`}
                >
                  {!imgBroken && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={dest.imageUrl}
                      alt={dest.name}
                      loading="lazy"
                      onError={() =>
                        setBrokenImages((prev) => ({ ...prev, [dest.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />

                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-sm text-zinc-900 text-[10px] font-bold">
                      {dest.emoji} {dest.moodLabel}
                    </span>
                  </div>

                  <div className="absolute top-3 right-3">
                    <span className="px-2 py-1 rounded-full bg-black/45 backdrop-blur-sm text-white text-[10px] font-semibold inline-flex items-center gap-1">
                      <Calendar className="w-2.5 h-2.5" /> {dest.bestSeason}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="font-display text-lg font-extrabold leading-tight">
                      {dest.name}
                    </h3>
                    <div className="text-[11px] text-white/85 font-medium">
                      {dest.country} · {dest.suggestedDays} · {dest.budgetHint}
                    </div>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3 bg-white">
                  <p className="text-xs text-zinc-600 leading-relaxed line-clamp-2">
                    {dest.vibeLine}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      onStartFromPin({
                        id: dest.id,
                        name: dest.name,
                        country: dest.country,
                        lat: dest.lat,
                        lng: dest.lng,
                        emoji: dest.emoji,
                        vibe: dest.vibeLine,
                        avgBudget: dest.budgetHint,
                        popularSpots: 24,
                        accent: "#FF6B4A",
                      })
                    }
                    className="tactile-btn w-full py-2 px-3 rounded-xl bg-[#FFF4EE] hover:bg-[#FF6B4A] text-[#E04E2E] hover:text-white border border-orange-200/70 hover:border-[#FF6B4A] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    Lên kèo {dest.name} ngay <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>
      )}

      {/* 3. Featured Community & Official Cloneable Trips */}
      {showFeaturedTrips && (
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B5CE6]">
              <Sparkles className="w-3.5 h-3.5" /> Dùng lại ngay 1 chạm
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-900">
              Lịch trình nổi bật từ Cộng đồng
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenCommunity}
            className="text-xs font-bold text-[#5B5CE6] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            Xem tất cả <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3">
          {featuredTrips.map((item) => (
            <div
              key={item.key}
              className="snap-start shrink-0 w-[275px] sm:w-auto clean-card rounded-3xl p-4 flex flex-col justify-between gap-3.5 bg-white"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${item.badgeStyle}`}
                  >
                    {item.badge}
                  </span>
                  <span className="text-xl">{item.emoji}</span>
                </div>

                <div>
                  <h3 className="font-display text-sm font-extrabold text-zinc-900 line-clamp-1">
                    {item.title}
                  </h3>
                  <div className="text-[11px] text-zinc-500 mt-0.5 flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 text-zinc-400 shrink-0" />
                    {item.destination} · {item.daysCount} ngày · {item.stopsCount} điểm
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-zinc-100">
                <span className="text-[11px] text-zinc-500 font-medium truncate">
                  {item.meta}
                </span>
                <button
                  type="button"
                  onClick={item.onClone}
                  className="px-3 py-1.5 rounded-xl bg-[#EEF2FF] hover:bg-[#5B5CE6] text-[#5B5CE6] hover:text-white text-[11px] font-bold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                >
                  <Copy className="w-3 h-3" /> Clone ngay
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* 4. Real Community Check-in Photo Wall & Reviews */}
      {showPhotoWall && (
      <section className="space-y-3.5">
        <div className="flex items-end justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600">
              <Camera className="w-3.5 h-3.5" /> Ảnh thật · Review thật
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-zinc-900">
              Khoảnh khắc Check-in mới nhất
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenCommunity}
            className="text-xs font-bold text-[#5B5CE6] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            Đăng ảnh &amp; Review <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {showcaseReviews.length === 0 ? (
          <div className="clean-card rounded-3xl p-7 text-center space-y-2.5 border-dashed bg-gradient-to-br from-[#ECFDF5]/50 to-white">
            <div className="text-3xl">📸</div>
            <h3 className="font-display text-sm font-extrabold text-zinc-900">
              Hãy là người đầu tiên khoe ảnh check-in lên trang chủ ViVu!
            </h3>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Đăng 1 bài review kèm ảnh quán ngon hoặc điểm sống ảo để mở khoá Huy hiệu du lịch và truyền cảm hứng cho mọi người.
            </p>
            <button
              type="button"
              onClick={onOpenCommunity}
              className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer"
            >
              Viết review ngay <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-2 lg:grid-cols-3">
            {showcaseReviews.map((rev) => {
              const avgScore = (
                (rev.scores.view +
                  rev.scores.price +
                  rev.scores.food +
                  rev.scores.service +
                  rev.scores.vibe) /
                5
              ).toFixed(1);

              return (
                <button
                  key={rev.id}
                  type="button"
                  onClick={onOpenCommunity}
                  className="snap-start shrink-0 w-[265px] sm:w-auto text-left clean-card rounded-3xl overflow-hidden flex flex-col hover:border-[#5B5CE6]/60 transition-colors cursor-pointer bg-white"
                >
                  {rev.photoUrl ? (
                    <div className="relative h-44 w-full bg-zinc-100 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={rev.photoUrl}
                        alt={rev.placeName}
                        loading="lazy"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-500"
                      />
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-sm text-white text-[10px] font-bold">
                        📍 {rev.destination}
                      </span>
                      <span className="absolute top-2.5 right-2.5 px-2 py-1 rounded-full bg-white/95 text-[#5B5CE6] text-[10px] font-extrabold inline-flex items-center gap-0.5">
                        <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                        {avgScore}
                      </span>
                    </div>
                  ) : (
                    <div className="px-4 pt-4 flex items-center justify-between gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-[10px] font-bold">
                        📍 {rev.destination}
                      </span>
                      <span className="px-2 py-1 rounded-full bg-[#EEF2FF] text-[#5B5CE6] text-[10px] font-extrabold inline-flex items-center gap-0.5">
                        <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                        {avgScore}
                      </span>
                    </div>
                  )}

                  <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900 line-clamp-1">
                        {rev.placeName}
                      </h3>
                      <p className="text-xs text-zinc-600 line-clamp-2 mt-1 leading-relaxed">
                        &ldquo;{rev.comment}&rdquo;
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100 text-[11px] text-zinc-500">
                      <span className="font-semibold text-zinc-700 truncate">
                        {rev.authorName}
                      </span>
                      {rev.badgeLabel ? (
                        <span className="px-2 py-0.5 rounded-md bg-[#EEF2FF] text-[#5B5CE6] text-[10px] font-bold truncate max-w-[130px]">
                          {rev.badgeLabel}
                        </span>
                      ) : (
                        <span className="shrink-0">{rev.createdAt}</span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
      )}
    </div>
  );
}
