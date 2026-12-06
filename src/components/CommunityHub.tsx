"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Award,
  Check,
  ChevronDown,
  Copy,
  Flame,
  Heart,
  ImagePlus,
  Lock,
  Plus,
  Search,
  Share2,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import TiltCard3D from "@/components/TiltCard3D";
import ConfettiBurst from "@/components/ConfettiBurst";
import CitySearchSelect from "@/components/CitySearchSelect";
import BadgeIcon, { isImageBadgeIcon } from "@/components/BadgeIcon";
import { COMMUNITY_TEMPLATES } from "@/data/communityData";
import {
  evaluateUnlockedBadges,
  normalizeBadgeText,
  TRAVEL_BADGES,
  TravelBadge,
} from "@/data/badgesData";
import {
  CuratedTripRow,
  CustomBadgeRow,
  incrementCuratedTripClones,
} from "@/lib/adminServices";
import { CommunityTripTemplate, Trip, WandrReview } from "@/types/wandr";
import { formatCompactVND } from "@/lib/routeUtils";

interface CommunityHubProps {
  trips: Trip[];
  publicCommunityTrips?: Trip[];
  reviews: WandrReview[];
  curatedTrips?: CuratedTripRow[];
  customBadges?: CustomBadgeRow[];
  currentUserName: string;
  currentUserHandle: string;
  tripsCount: number;
  completedStopsCount: number;
  expensesCount: number;
  onAddReview: (rev: WandrReview) => void;
  onToggleLikeReview: (id: string) => void;
  onCloneTrip: (trip: Trip) => void;
  onTogglePublishTrip: (trip: Trip) => void;
}

function cleanForLike(input: string): string {
  return normalizeBadgeText(input)
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshteinDist(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : Math.min(prev + 1, dp[j] + 1, dp[j - 1] + 1);
      prev = tmp;
    }
  }
  return dp[b.length];
}

/**
 * SQL-style %LIKE% + Vietnamese bigram & fuzzy similarity scorer (0..100).
 * Higher score = closer match.
 */
function scoreLikeSimilarity(queryRaw: string, targetRaw: string): number {
  const q = cleanForLike(queryRaw);
  const t = cleanForLike(targetRaw);
  if (!q || !t) return 0;

  if (t === q) return 100;
  if (t.includes(q)) return 92;
  if (q.includes(t) && t.length >= 2) return 86;

  const qWords = q.split(" ").filter((w) => w.length >= 2);
  const tWords = t.split(" ").filter((w) => w.length >= 2);
  if (qWords.length === 0 || tWords.length === 0) return 0;

  // Vietnamese 2-word phrase (bigram) %LIKE% match (e.g. "tri ton an giang" -> "an giang")
  const qBigrams: string[] = [];
  for (let i = 0; i < qWords.length - 1; i++) {
    qBigrams.push(`${qWords[i]} ${qWords[i + 1]}`);
  }
  if (qBigrams.length > 0) {
    let bigramHits = 0;
    for (const bg of qBigrams) {
      if (t.includes(bg)) bigramHits++;
    }
    if (bigramHits > 0) {
      return Math.min(84, 65 + Math.round((bigramHits / qBigrams.length) * 19));
    }
  }

  // Token-level %LIKE% + 1-char typo tolerance
  let matchedWeight = 0;
  for (const qw of qWords) {
    const isLike = tWords.some(
      (tw) => tw === qw || tw.includes(qw) || qw.includes(tw)
    );
    if (isLike) {
      matchedWeight += 1;
    } else if (qw.length >= 4) {
      const isNear = tWords.some(
        (tw) => tw.length >= 4 && levenshteinDist(qw, tw) <= 1
      );
      if (isNear) matchedWeight += 0.75;
    }
  }

  const ratio = matchedWeight / qWords.length;
  if (ratio < 0.45) return 0;
  return Math.round(ratio * 62);
}

export default function CommunityHub({
  trips,
  publicCommunityTrips = [],
  reviews,
  curatedTrips = [],
  customBadges = [],
  currentUserName,
  currentUserHandle,
  tripsCount,
  completedStopsCount,
  expensesCount,
  onAddReview,
  onToggleLikeReview,
  onCloneTrip,
  onTogglePublishTrip,
}: CommunityHubProps) {
  const [confettiKey, setConfettiKey] = useState(0);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [showPublishPicker, setShowPublishPicker] = useState(false);

  // Community Trips Search & Filters
  const [commTripQuery, setCommTripQuery] = useState("");
  const [commSourceFilter, setCommSourceFilter] = useState<
    "all" | "community" | "official" | "starter"
  >("all");
  const [commDaysFilter, setCommDaysFilter] = useState<
    "all" | "short" | "medium" | "long"
  >("all");

  // Reviews Search & Filter by Trip Destination / Photo / Vibe
  const [reviewQuery, setReviewQuery] = useState("");
  const [reviewCityFilter, setReviewCityFilter] = useState<string>("all");
  const [reviewOnlyPhoto, setReviewOnlyPhoto] = useState(false);

  const reviewCityOptions = React.useMemo(() => {
    const map = new Map<string, string>();
    const addCity = (raw?: string) => {
      const clean = raw?.trim();
      if (!clean) return;
      const key = cleanForLike(clean);
      if (!key) return;
      const existing = map.get(key);
      // Prefer properly capitalized label (e.g. "Đà Lạt" over "Đà lạt")
      if (!existing || (clean !== clean.toLowerCase() && existing === existing.toLowerCase())) {
        map.set(key, clean);
      }
    };
    // Prioritize user's trip destinations first, then community trips & reviews
    for (const t of trips) addCity(t.destination);
    for (const t of publicCommunityTrips) addCity(t.destination);
    for (const r of reviews) addCity(r.destination);
    return Array.from(map.values());
  }, [trips, publicCommunityTrips, reviews]);

  const filteredReviews = React.useMemo(() => {
    const q = reviewQuery.trim();
    const cityFilter = reviewCityFilter === "all" ? "" : reviewCityFilter;

    const scored: { review: WandrReview; score: number }[] = [];

    for (const r of reviews) {
      if (reviewOnlyPhoto && !r.photoUrl) continue;

      let totalScore = 0;

      if (cityFilter) {
        // Match against destination first (higher weight), then placeName + comment
        const destScore = scoreLikeSimilarity(cityFilter, r.destination);
        const placeScore = scoreLikeSimilarity(
          cityFilter,
          `${r.destination} ${r.placeName}`
        );
        const bestCityScore = Math.max(destScore, placeScore);
        if (bestCityScore <= 0) continue;
        totalScore += bestCityScore * 1.4;
      }

      if (q) {
        const titleDestScore = scoreLikeSimilarity(
          q,
          `${r.placeName} ${r.destination}`
        );
        const fullScore = scoreLikeSimilarity(
          q,
          `${r.placeName} ${r.destination} ${r.comment} ${r.authorName} ${r.badgeLabel || ""}`
        );
        const bestQueryScore = Math.max(titleDestScore * 1.2, fullScore);
        if (bestQueryScore <= 0) continue;
        totalScore += bestQueryScore;
      }

      scored.push({ review: r, score: totalScore });
    }

    // When filtering by city or search query, sort by closest %LIKE% similarity first
    if (cityFilter || q) {
      scored.sort((a, b) => b.score - a.score);
    }

    return scored.map((item) => item.review);
  }, [reviews, reviewQuery, reviewCityFilter, reviewOnlyPhoto]);
  const [badgeFilter, setBadgeFilter] = useState<
    "all" | "unlocked" | "vietnam" | "world"
  >("all");
  const [copiedPassport, setCopiedPassport] = useState(false);

  // New Review Form State
  const [placeName, setPlaceName] = useState("");
  const [destination, setDestination] = useState("");
  const [comment, setComment] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [selectedBadgeId, setSelectedBadgeId] = useState<string>("");
  const [badgePickerOpen, setBadgePickerOpen] = useState(false);
  const [badgeSearchQuery, setBadgeSearchQuery] = useState("");
  const [scoreView, setScoreView] = useState(5);
  const [scoreFood, setScoreFood] = useState(4.5);
  const [scorePrice, setScorePrice] = useState(4.5);
  const [scoreVibe, setScoreVibe] = useState(5);

  const handleSelectPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setPhotoError("Vui lòng chỉ chọn file hình ảnh (JPG, PNG, WebP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPhotoError("Ảnh gốc quá lớn (>10MB), hãy chọn ảnh nhỏ hơn nhé.");
      return;
    }

    // Resize & compress image client-side (max 900px, JPEG 0.78) so it loads fast & stays lightweight in Supabase
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const MAX_W = 900;
        const scale = img.width > MAX_W ? MAX_W / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", 0.78);
        setPhotoDataUrl(compressed);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleCloneCurated = (row: CuratedTripRow) => {
    const base = row.trip_data;
    const cloned: Trip = {
      ...base,
      id: `trip-clone-${Date.now()}`,
      title: `${base.title} (Bản Clone)`,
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
      days: (base.days || []).map((d, dIdx) => ({
        ...d,
        id: `day-${Date.now()}-${dIdx}`,
        stops: (d.stops || []).map((s, sIdx) => ({
          ...s,
          stopId: `stop-${Date.now()}-${dIdx}-${sIdx}`,
          done: false,
        })),
      })),
    };
    incrementCuratedTripClones(row);
    setConfettiKey((k) => k + 1);
    onCloneTrip(cloned);
  };

  const publishedUserTrips = React.useMemo(() => {
    const map = new Map<string, Trip>();
    for (const t of publicCommunityTrips) {
      if (t.isPublished) map.set(t.id, t);
    }
    for (const t of trips) {
      if (t.isPublished) map.set(t.id, t);
    }
    return Array.from(map.values());
  }, [publicCommunityTrips, trips]);

  const matchesCommFilter = React.useCallback(
    (title: string, dest: string, daysCount: number) => {
      const q = commTripQuery.trim();
      if (q && scoreLikeSimilarity(q, `${title} ${dest}`) <= 0) {
        return false;
      }
      if (commDaysFilter === "short" && daysCount > 2) return false;
      if (commDaysFilter === "medium" && daysCount !== 3) return false;
      if (commDaysFilter === "long" && daysCount < 4) return false;
      return true;
    },
    [commTripQuery, commDaysFilter]
  );

  const filteredPublishedUserTrips = React.useMemo(() => {
    if (commSourceFilter !== "all" && commSourceFilter !== "community") return [];
    return publishedUserTrips.filter((t) =>
      matchesCommFilter(t.title, t.destination, t.days.length)
    );
  }, [publishedUserTrips, commSourceFilter, matchesCommFilter]);

  const filteredCuratedTrips = React.useMemo(() => {
    if (commSourceFilter !== "all" && commSourceFilter !== "official") return [];
    return curatedTrips.filter((r) =>
      matchesCommFilter(r.title, r.destination, r.days_count)
    );
  }, [curatedTrips, commSourceFilter, matchesCommFilter]);

  const filteredStarterTemplates = React.useMemo(() => {
    if (commSourceFilter !== "all" && commSourceFilter !== "starter") return [];
    return COMMUNITY_TEMPLATES.filter((tpl) =>
      matchesCommFilter(
        tpl.trip.title,
        tpl.trip.destination,
        tpl.trip.days.length
      )
    );
  }, [commSourceFilter, matchesCommFilter]);

  const handleCloneUserTrip = (src: Trip) => {
    const cloned: Trip = {
      ...src,
      id: `trip-clone-${Date.now()}`,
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
    };
    setConfettiKey((k) => k + 1);
    onCloneTrip(cloned);
  };

  const handleClone = (tpl: CommunityTripTemplate) => {
    const cloned: Trip = {
      ...tpl.trip,
      id: `trip-clone-${Date.now()}`,
      title: `${tpl.trip.title} (Bản Clone)`,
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
      days: tpl.trip.days.map((d, dIdx) => ({
        ...d,
        id: `day-${Date.now()}-${dIdx}`,
        stops: d.stops.map((s, sIdx) => ({
          ...s,
          stopId: `stop-${Date.now()}-${dIdx}-${sIdx}`,
          done: false,
        })),
      })),
    };
    setConfettiKey((k) => k + 1);
    onCloneTrip(cloned);
  };

  const handleCreateReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!placeName.trim() || !comment.trim()) return;

    const chosenBadge = allBadges.find((b) => b.id === selectedBadgeId);

    const newRev: WandrReview = {
      id: `rev-${Date.now()}`,
      placeId: `wandr_${Date.now()}`,
      placeName: placeName.trim(),
      destination: destination.trim() || "Việt Nam",
      authorName: currentUserName,
      authorHandle: currentUserHandle,
      authorAvatar: "😎",
      createdAt: new Date().toLocaleDateString("vi-VN"),
      comment: comment.trim(),
      photoUrl: photoDataUrl || undefined,
      badgeId: chosenBadge?.id,
      badgeLabel: chosenBadge
        ? isImageBadgeIcon(chosenBadge.emoji)
          ? `🏅 ${chosenBadge.title}`
          : `${chosenBadge.emoji} ${chosenBadge.title}`
        : undefined,
      tags: [scoreVibe >= 4.5 ? "Sống ảo đỉnh" : "Đáng thử"],
      ratingGoogle: 4.5,
      scores: {
        view: scoreView,
        price: scorePrice,
        food: scoreFood,
        service: 4.5,
        vibe: scoreVibe,
      },
      likes: 1,
      likedByMe: true,
    };

    onAddReview(newRev);
    setConfettiKey((k) => k + 1);
    setPlaceName("");
    setDestination("");
    setComment("");
    setPhotoDataUrl(null);
    setPhotoError(null);
    setSelectedBadgeId("");
    setBadgeSearchQuery("");
    setBadgePickerOpen(false);
    setShowReviewForm(false);
  };

  const allBadges = React.useMemo<TravelBadge[]>(() => {
    const mappedCustom: TravelBadge[] = customBadges.map((cb) => ({
      id: cb.id,
      emoji: cb.emoji || "🏅",
      title: cb.title,
      location: cb.location,
      group: cb.badge_group,
      rarity: cb.rarity,
      bg: cb.bg || "bg-[#EEF2FF] border-indigo-200",
      keywords: cb.keywords?.length ? cb.keywords : [cb.location],
      hint: `Đăng 1 bài review tại ${cb.location}`,
    }));
    return [...mappedCustom, ...TRAVEL_BADGES];
  }, [customBadges]);

  const selectableLocationBadges = React.useMemo(() => {
    const destNorm = normalizeBadgeText(destination.trim());
    if (!destNorm) return [];

    return allBadges.filter((b) => {
      if (b.group === "achievement") return false;
      const locNorm = normalizeBadgeText(b.location);
      const kwMatch = (b.keywords || []).some((kw) => {
        const k = normalizeBadgeText(kw);
        return k.length > 0 && (destNorm.includes(k) || k.includes(destNorm));
      });
      const locMatch = destNorm.includes(locNorm) || locNorm.includes(destNorm);
      return kwMatch || locMatch;
    });
  }, [allBadges, destination]);

  // Auto-sync selectedBadgeId when user changes destination city
  React.useEffect(() => {
    if (!destination.trim()) {
      setSelectedBadgeId("");
      return;
    }
    const stillValid = selectableLocationBadges.some(
      (b) => b.id === selectedBadgeId
    );
    if (!stillValid) {
      // Auto-pick if there is exactly 1 matching badge for this city, otherwise reset
      setSelectedBadgeId(
        selectableLocationBadges.length === 1
          ? selectableLocationBadges[0].id
          : ""
      );
    }
  }, [destination, selectableLocationBadges, selectedBadgeId]);

  const filteredPickerBadges = React.useMemo(() => {
    const q = normalizeBadgeText(badgeSearchQuery.trim());
    if (!q) return selectableLocationBadges;
    return selectableLocationBadges.filter(
      (b) =>
        normalizeBadgeText(b.title).includes(q) ||
        normalizeBadgeText(b.location).includes(q)
    );
  }, [selectableLocationBadges, badgeSearchQuery]);

  const selectedBadgeObj = selectableLocationBadges.find(
    (b) => b.id === selectedBadgeId
  );

  const unlockedSet = React.useMemo(
    () =>
      evaluateUnlockedBadges(
        trips,
        reviews,
        completedStopsCount,
        expensesCount,
        allBadges
      ),
    [trips, reviews, completedStopsCount, expensesCount, allBadges]
  );

  const unlockedCount = unlockedSet.size;
  const badgePct = Math.round((unlockedCount / Math.max(1, allBadges.length)) * 100);

  const visibleBadges = React.useMemo(() => {
    const list = allBadges.filter((b: TravelBadge) => {
      if (badgeFilter === "unlocked") return unlockedSet.has(b.id);
      if (badgeFilter === "vietnam") return b.group === "vietnam";
      if (badgeFilter === "world") return b.group === "world";
      return true;
    });
    return [...list].sort(
      (a, b) => Number(unlockedSet.has(b.id)) - Number(unlockedSet.has(a.id))
    );
  }, [badgeFilter, unlockedSet, allBadges]);

  const handleShareBadges = async () => {
    const unlockedList = allBadges.filter((b) => unlockedSet.has(b.id));
    const badgeLine =
      unlockedList.length > 0
        ? unlockedList.map((b) => `${b.emoji} ${b.title}`).join(" · ")
        : "Đang bắt đầu hành trình chinh phục!";
    const text = `🛂 Hộ chiếu Huy hiệu ViVu của ${currentUserName}\n🏆 Đã mở khoá ${unlockedCount}/${allBadges.length} huy hiệu (${badgePct}%)\n✨ Bộ sưu tập: ${badgeLine}\n#ViVu #TravelPassport`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignore
    }
    setCopiedPassport(true);
    setConfettiKey((k) => k + 1);
    setTimeout(() => setCopiedPassport(false), 2400);
  };

  return (
    <div className="space-y-7">
      <ConfettiBurst triggerKey={confettiKey} />

      {/* Section 1: Cloneable Community & Official Trips + Publish Your Own */}
      <div className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5B5CE6]">
              <Sparkles className="w-3.5 h-3.5" /> Lịch trình cộng đồng & Chính thức
            </div>
            <h2 className="font-display text-2xl font-extrabold text-zinc-900">
              Clone khung lịch trình hoặc chia sẻ chuyến đi của bạn
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowPublishPicker((v) => !v)}
            className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <Share2 className="w-3.5 h-3.5" />
            {showPublishPicker ? "Đóng bảng chia sẻ" : "Úp chuyến đi của bạn"}
          </button>
        </div>

        {/* Publish Your Trip Picker Drawer */}
        {showPublishPicker && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            className="clean-card rounded-3xl p-5 space-y-3 border-indigo-200 bg-[#EEF2FF]/40"
          >
            <div>
              <h3 className="font-display text-sm font-extrabold text-zinc-900">
                Chọn chuyến đi bạn muốn công khai cho mọi người Clone
              </h3>
              <p className="text-xs text-zinc-600 mt-0.5">
                Khi người khác bấm Clone, chỉ lịch trình & điểm dừng được nhân bản — tin nhắn chat, chi tiêu và thành viên của bạn luôn được giữ riêng tư!
              </p>
            </div>
            {trips.length === 0 ? (
              <p className="text-xs text-zinc-500">
                Bạn chưa có chuyến đi nào. Hãy bấm &ldquo;Lên kèo mới&rdquo; ở góc trên trước nhé!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {trips.map((t) => (
                  <div
                    key={t.id}
                    className="p-3.5 rounded-2xl bg-white border border-zinc-200/80 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-zinc-900 truncate">
                        {t.emoji} {t.title}
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {t.days.length} ngày ·{" "}
                        {t.days.reduce((s, d) => s + d.stops.length, 0)} điểm
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onTogglePublishTrip(t);
                        if (!t.isPublished) setConfettiKey((k) => k + 1);
                      }}
                      className={`shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                        t.isPublished
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
                          : "bg-[#5B5CE6] text-white hover:bg-[#4F46E5]"
                      }`}
                    >
                      {t.isPublished ? "Đang công khai ✓" : "Đăng công khai"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {/* Community Trips Search & Filter Bar */}
        <div className="clean-card rounded-2xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={commTripQuery}
              onChange={(e) => setCommTripQuery(e.target.value)}
              placeholder="Tìm lịch trình theo thành phố, tên chuyến đi..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {[
              { id: "all", label: "Tất cả" },
              { id: "official", label: "⭐ Chính thức" },
              { id: "community", label: "🌍 Cộng đồng" },
              { id: "starter", label: "✨ Gợi ý" },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  setCommSourceFilter(
                    s.id as "all" | "community" | "official" | "starter"
                  )
                }
                className={`px-2.5 py-1.5 rounded-xl font-bold border transition-colors cursor-pointer ${
                  commSourceFilter === s.id
                    ? "bg-zinc-900 text-white border-zinc-900"
                    : "bg-white text-zinc-600 border-zinc-200 hover:border-[#5B5CE6]"
                }`}
              >
                {s.label}
              </button>
            ))}

            <select
              value={commDaysFilter}
              onChange={(e) =>
                setCommDaysFilter(
                  e.target.value as "all" | "short" | "medium" | "long"
                )
              }
              className="px-2.5 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[11px] font-bold text-zinc-700"
            >
              <option value="all">Mọi số ngày</option>
              <option value="short">1–2 ngày</option>
              <option value="medium">3 ngày</option>
              <option value="long">4+ ngày</option>
            </select>
          </div>
        </div>

        {filteredPublishedUserTrips.length +
          filteredCuratedTrips.length +
          filteredStarterTemplates.length ===
        0 ? (
          <div className="clean-card rounded-3xl p-8 text-center text-xs text-zinc-500 border-dashed">
            Không tìm thấy lịch trình cộng đồng nào khớp bộ lọc.
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* User-published Community Trips */}
          {filteredPublishedUserTrips.map((ut) => (
            <TiltCard3D
              key={`pub-${ut.id}`}
              maxTilt={5}
              className="rounded-3xl p-5 border-[1.5px] border-emerald-200/80 bg-gradient-to-br from-[#ECFDF5] via-white to-[#F0FDF4] shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold uppercase tracking-wider">
                    🌍 Cộng đồng chia sẻ
                  </span>
                  <span className="text-[11px] font-bold text-zinc-500">
                    {ut.days.length} ngày
                  </span>
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base text-zinc-900 leading-snug">
                    {ut.emoji} {ut.title}
                  </h3>
                  <p className="text-xs text-zinc-600 mt-1">
                    Bởi <strong>{ut.publishedByName || ut.members[0]?.name || "Thành viên ViVu"}</strong> ·{" "}
                    {ut.days.reduce((s, d) => s + d.stops.length, 0)} điểm ·{" "}
                    <strong className="text-zinc-900">
                      {formatCompactVND(ut.totalBudget)}
                    </strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCloneUserTrip(ut)}
                className="tactile-btn w-full py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Clone chuyến đi này
              </button>
            </TiltCard3D>
          ))}
          {/* Official Trips Curated by Admin */}
          {filteredCuratedTrips.map((row) => (
            <TiltCard3D
              key={row.id}
              maxTilt={5}
              className="rounded-3xl p-5 border-[1.5px] border-indigo-300/80 bg-gradient-to-br from-[#EEF2FF] via-white to-[#FFF4EE] shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#5B5CE6] text-white text-[10px] font-extrabold uppercase tracking-wider">
                    ⭐ Chính thức từ ViVu
                  </span>
                  <span className="text-[11px] font-bold text-zinc-500">
                    {row.clones} lượt Clone
                  </span>
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base text-zinc-900 leading-snug">
                    {row.emoji} {row.title}
                  </h3>
                  <p className="text-xs text-zinc-600 mt-1">
                    {row.destination} · {row.days_count} ngày · Dự kiến{" "}
                    <strong className="text-zinc-900">
                      {formatCompactVND(row.budget)}
                    </strong>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleCloneCurated(row)}
                className="tactile-btn w-full py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4F46E5] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Clone lịch trình chính thức
              </button>
            </TiltCard3D>
          ))}

          {filteredStarterTemplates.map((tpl, idx) => {
            const bgClasses = [
              "from-[#EFF6FF] via-white to-[#F5F8FF] border-sky-200/70",
              "from-[#EEF2FF] via-white to-[#F5F7FF] border-indigo-200/70",
              "from-[#FFF4EE] via-white to-[#FFF9F5] border-orange-200/70",
            ];
            return (
              <TiltCard3D
                key={tpl.id}
                maxTilt={5}
                className={`rounded-3xl p-5 border-[1.5px] bg-gradient-to-br shadow-xs flex flex-col justify-between gap-4 ${
                  bgClasses[idx % bgClasses.length]
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-2xl">{tpl.trip.emoji}</span>
                    <span className="px-2.5 py-1 rounded-full bg-white border border-zinc-200/70 text-[11px] font-bold text-[#5B5CE6]">
                      {tpl.trip.days.length} ngày
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-base text-zinc-900 leading-snug">
                      {tpl.trip.title}
                    </h3>
                    <p className="text-xs text-zinc-600 mt-1">
                      {tpl.trip.days.reduce((s, d) => s + d.stops.length, 0)} điểm gợi ý · Dự kiến{" "}
                      <strong className="text-zinc-900">
                        {formatCompactVND(tpl.trip.totalBudget)}
                      </strong>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleClone(tpl)}
                  className="tactile-btn w-full py-2.5 rounded-2xl bg-[#FF6B4A] hover:bg-[#F25A38] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Clone chuyến này về chỉnh sửa
                </button>
              </TiltCard3D>
            );
          })}
        </div>
        )}
      </div>

      {/* Section 2: Real Cloud Reviews + Real User Stats/Badges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-extrabold text-zinc-900">
                Review thật trên ViVu ({filteredReviews.length}/{reviews.length})
              </h3>
              <p className="text-xs text-zinc-500">
                Lưu trực tiếp lên Supabase PostgreSQL · Chấm View, Giá, Đồ ăn, Độ sống ảo
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((v) => !v)}
              className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {showReviewForm ? "Đóng form" : "Viết Review"}
            </button>
          </div>

          {/* Review Search & Filter by Trip Destinations */}
          <div className="clean-card rounded-2xl p-3 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={reviewQuery}
                  onChange={(e) => setReviewQuery(e.target.value)}
                  placeholder="Tìm quán, địa danh, nội dung review..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
              </div>
              <button
                type="button"
                onClick={() => setReviewOnlyPhoto((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
                  reviewOnlyPhoto
                    ? "bg-[#EEF2FF] text-[#5B5CE6] border-indigo-300"
                    : "bg-white text-zinc-600 border-zinc-200 hover:border-zinc-300"
                }`}
              >
                📷 Chỉ xem có ảnh
              </button>
            </div>

            {reviewCityOptions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setReviewCityFilter("all")}
                  className={`px-2.5 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
                    reviewCityFilter === "all"
                      ? "bg-zinc-900 text-white border-zinc-900"
                      : "bg-white text-zinc-600 border-zinc-200 hover:border-[#5B5CE6]"
                  }`}
                >
                  Tất cả địa danh
                </button>
                {reviewCityOptions.map((city) => (
                  <button
                    key={city}
                    type="button"
                    onClick={() => setReviewCityFilter(city)}
                    className={`px-2.5 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
                      reviewCityFilter === city
                        ? "bg-[#5B5CE6] text-white border-[#5B5CE6]"
                        : "bg-white text-zinc-600 border-zinc-200 hover:border-[#5B5CE6]"
                    }`}
                  >
                    📍 {city}
                  </button>
                ))}
              </div>
            )}
          </div>

          {showReviewForm && (
            <motion.form
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              onSubmit={handleCreateReview}
              className="clean-card rounded-3xl p-5 space-y-3.5 border-indigo-200/80"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={placeName}
                  onChange={(e) => setPlaceName(e.target.value)}
                  placeholder="Tên quán / địa điểm..."
                  className="px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
                <CitySearchSelect
                  value={destination}
                  onChange={setDestination}
                  placeholder="Chọn thành phố (có tìm kiếm)..."
                />
              </div>

              {/* Badge Picker strictly linked to selected City/Destination */}
              <div className="relative">
                <button
                  type="button"
                  disabled={!destination.trim() || selectableLocationBadges.length === 0}
                  onClick={() => setBadgePickerOpen((v) => !v)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#EEF2FF]/60 hover:bg-[#EEF2FF] disabled:bg-zinc-50 disabled:border-zinc-200 disabled:cursor-not-allowed border border-indigo-200/80 text-xs text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Award
                      className={`w-4 h-4 shrink-0 ${
                        selectableLocationBadges.length > 0
                          ? "text-[#5B5CE6]"
                          : "text-zinc-400"
                      }`}
                    />
                    <span
                      className={`truncate font-bold ${
                        selectableLocationBadges.length > 0
                          ? "text-zinc-800"
                          : "text-zinc-400 font-medium"
                      }`}
                    >
                      {!destination.trim()
                        ? "Chọn Thành phố trước để xem huy hiệu của địa điểm đó"
                        : selectableLocationBadges.length === 0
                        ? `Chưa có huy hiệu riêng cho ${destination}`
                        : selectedBadgeObj
                        ? `${isImageBadgeIcon(selectedBadgeObj.emoji) ? "🏅" : selectedBadgeObj.emoji} Mở khoá: ${selectedBadgeObj.title} (${selectedBadgeObj.location})`
                        : `Chọn Huy hiệu tại ${destination} (${selectableLocationBadges.length} huy hiệu)`}
                    </span>
                  </span>
                  {selectableLocationBadges.length > 0 && (
                    <ChevronDown
                      className={`w-4 h-4 text-[#5B5CE6] shrink-0 transition-transform ${
                        badgePickerOpen ? "rotate-180" : ""
                      }`}
                    />
                  )}
                </button>

                {badgePickerOpen && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl bg-white border border-zinc-200 shadow-xl overflow-hidden">
                    <div className="p-2 border-b border-zinc-100">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          autoFocus
                          value={badgeSearchQuery}
                          onChange={(e) => setBadgeSearchQuery(e.target.value)}
                          placeholder="Tìm huy hiệu hoặc tên tỉnh thành..."
                          className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                        />
                      </div>
                    </div>
                    <div className="max-h-52 overflow-y-auto p-1 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBadgeId("");
                          setBadgePickerOpen(false);
                        }}
                        className="w-full px-3 py-2 rounded-xl text-xs text-left text-zinc-500 hover:bg-zinc-50 cursor-pointer"
                      >
                        Không gắn huy hiệu
                      </button>
                      {filteredPickerBadges.map((b) => {
                        const isPicked = b.id === selectedBadgeId;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => {
                              setSelectedBadgeId(b.id);
                              if (!destination) setDestination(b.location);
                              setBadgePickerOpen(false);
                              setBadgeSearchQuery("");
                            }}
                            className={`w-full px-3 py-2 rounded-xl text-xs text-left flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              isPicked
                                ? "bg-[#EEF2FF] text-[#5B5CE6] font-bold"
                                : "text-zinc-800 hover:bg-zinc-50"
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <BadgeIcon
                                icon={b.emoji}
                                alt={b.title}
                                imgClassName="w-5 h-5 rounded-md object-contain shrink-0"
                                emojiClassName="text-base"
                              />
                              <span className="truncate">
                                <strong>{b.title}</strong>{" "}
                                <span className="text-zinc-400 font-normal">
                                  · {b.location}
                                </span>
                              </span>
                            </span>
                            {isPicked && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <textarea
                required
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Chia sẻ trải nghiệm thật của bạn..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />

              {/* Single Photo Upload (Max 1 photo, auto-compressed) */}
              <div className="space-y-2">
                {photoDataUrl ? (
                  <div className="relative w-full max-w-xs rounded-2xl overflow-hidden border border-zinc-200 bg-zinc-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUrl}
                      alt="Ảnh review đính kèm"
                      className="w-full h-44 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl(null)}
                      title="Xoá ảnh này"
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-zinc-900/75 hover:bg-red-600 text-white cursor-pointer transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-50 hover:bg-[#EEF2FF] border border-dashed border-zinc-300 hover:border-[#5B5CE6] text-xs font-bold text-zinc-700 hover:text-[#5B5CE6] cursor-pointer transition-colors">
                    <ImagePlus className="w-4 h-4" />
                    Thêm 1 tấm ảnh check-in (tuỳ chọn)
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSelectPhoto}
                      className="hidden"
                    />
                  </label>
                )}
                {photoError && (
                  <p className="text-[11px] font-semibold text-red-600">
                    {photoError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                {[
                  { label: "View", val: scoreView, set: setScoreView },
                  { label: "Đồ ăn", val: scoreFood, set: setScoreFood },
                  { label: "Giá cả", val: scorePrice, set: setScorePrice },
                  { label: "Sống ảo", val: scoreVibe, set: setScoreVibe },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200/70 flex flex-col gap-1"
                  >
                    <span className="text-[11px] font-bold text-zinc-600">
                      {item.label}: {item.val}/5
                    </span>
                    <input
                      type="range"
                      min={1}
                      max={5}
                      step={0.5}
                      value={item.val}
                      onChange={(e) => item.set(Number(e.target.value))}
                      className="accent-[#5B5CE6]"
                    />
                  </label>
                ))}
              </div>

              <button
                type="submit"
                className="tactile-btn px-5 py-2.5 rounded-2xl bg-[#FF6B4A] text-white text-xs font-bold cursor-pointer"
              >
                Đăng Review với tên {currentUserName}
              </button>
            </motion.form>
          )}

          {filteredReviews.length === 0 ? (
            <div className="clean-card rounded-3xl p-8 text-center space-y-2 border-dashed">
              <p className="text-sm font-bold text-zinc-800">
                {reviews.length === 0
                  ? "Chưa có review nào trên hệ thống"
                  : "Không có review nào khớp địa danh / bộ lọc này"}
              </p>
              <p className="text-xs text-zinc-500">
                {reviews.length === 0
                  ? "Hãy là người đầu tiên chia sẻ review quán ngon hoặc điểm check-in yêu thích của bạn!"
                  : "Thử chọn 'Tất cả địa danh' hoặc viết ngay 1 review cho địa điểm này!"}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredReviews.map((rev) => {
                const avgWandr = (
                  (rev.scores.view +
                    rev.scores.price +
                    rev.scores.food +
                    rev.scores.service +
                    rev.scores.vibe) /
                  5
                ).toFixed(1);

                return (
                  <div key={rev.id} className="clean-card rounded-3xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-zinc-900">
                          {rev.placeName}{" "}
                          <span className="text-xs font-medium text-zinc-400">
                            · {rev.destination}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {rev.authorName} ({rev.authorHandle}) · {rev.createdAt}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-2.5 py-1 rounded-xl bg-[#EEF2FF] text-[#5B5CE6] text-xs font-extrabold">
                          ViVu {avgWandr}
                        </span>
                        <span className="px-2.5 py-1 rounded-xl bg-zinc-100 text-zinc-600 text-xs font-bold inline-flex items-center gap-1">
                          <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                          GG {rev.ratingGoogle}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-zinc-700 leading-relaxed">
                      {rev.comment}
                    </p>

                    {rev.photoUrl && (
                      <div className="rounded-2xl overflow-hidden border border-zinc-200/80 bg-zinc-50 max-w-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={rev.photoUrl}
                          alt={rev.placeName}
                          loading="lazy"
                          className="w-full max-h-64 object-cover"
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      {rev.badgeLabel && (
                        <span className="px-2.5 py-1 rounded-lg bg-[#EEF2FF] border border-indigo-200 text-[#5B5CE6] font-bold">
                          🏅 {rev.badgeLabel}
                        </span>
                      )}
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200/70 text-zinc-700 font-semibold">
                        View {rev.scores.view}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200/70 text-zinc-700 font-semibold">
                        Giá {rev.scores.price}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200/70 text-zinc-700 font-semibold">
                        Đồ ăn {rev.scores.food}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-[#FFF4EE] border border-orange-200/70 text-[#E04E2E] font-bold">
                        ✨ Sống ảo {rev.scores.vibe}/5
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-zinc-100">
                      <div className="flex flex-wrap gap-1.5">
                        {rev.tags.map((t) => (
                          <span
                            key={t}
                            className="text-[11px] font-medium text-zinc-500"
                          >
                            #{t}
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleLikeReview(rev.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                          rev.likedByMe
                            ? "bg-rose-50 text-rose-600 border border-rose-200"
                            : "bg-zinc-50 text-zinc-600 border border-zinc-200 hover:bg-rose-50"
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            rev.likedByMe ? "fill-rose-500 text-rose-500" : ""
                          }`}
                        />
                        {rev.likes}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Real Profile Stats & Unlocked Badges */}
        <div className="lg:col-span-4 space-y-4">
          <div className="clean-card rounded-3xl p-5 space-y-3">
            <h3 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#FF6B4A]" /> Hồ sơ {currentUserName}
            </h3>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                <div className="font-display text-lg font-extrabold text-[#5B5CE6]">
                  {tripsCount}
                </div>
                <div className="text-[10px] font-semibold text-zinc-500">
                  Chuyến đi
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                <div className="font-display text-lg font-extrabold text-emerald-600">
                  {completedStopsCount}
                </div>
                <div className="text-[10px] font-semibold text-zinc-500">
                  Check-in
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                <div className="font-display text-lg font-extrabold text-[#FF6B4A]">
                  {reviews.length}
                </div>
                <div className="text-[10px] font-semibold text-zinc-500">
                  Reviews
                </div>
              </div>
            </div>
          </div>

          <div className="clean-card rounded-3xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-[#5B5CE6]" /> Bộ sưu tập Huy hiệu
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Đã mở khoá <strong className="text-[#5B5CE6]">{unlockedCount}/{allBadges.length}</strong> ({badgePct}%) · Đăng review để mở khoá
                </p>
              </div>
              <button
                type="button"
                onClick={handleShareBadges}
                className="tactile-btn inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#FF6B4A] text-white text-[11px] font-bold cursor-pointer shrink-0"
              >
                {copiedPassport ? (
                  <>
                    <Check className="w-3 h-3" /> Đã copy!
                  </>
                ) : (
                  <>
                    <Share2 className="w-3 h-3" /> Khoe ngay
                  </>
                )}
              </button>
            </div>

            {/* Collection progress bar */}
            <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FF6B4A] via-[#5B5CE6] to-[#10B981] transition-all duration-500"
                style={{ width: `${badgePct}%` }}
              />
            </div>

            {/* Badge filter pills */}
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {[
                { id: "all", label: "Tất cả" },
                { id: "unlocked", label: `Đã mở (${unlockedCount})` },
                { id: "vietnam", label: "🇻🇳 Việt Nam" },
                { id: "world", label: "🌍 Quốc tế" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() =>
                    setBadgeFilter(
                      f.id as "all" | "unlocked" | "vietnam" | "world"
                    )
                  }
                  className={`px-2.5 py-1 rounded-full font-bold transition-colors cursor-pointer ${
                    badgeFilter === f.id
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {/* Scrollable Badges Grid */}
            <div className="grid grid-cols-2 gap-2 text-xs max-h-[380px] overflow-y-auto pr-1">
              {visibleBadges.map((b) => {
                const isUnlocked = unlockedSet.has(b.id);
                return (
                  <motion.div
                    key={b.id}
                    whileHover={isUnlocked ? { y: -2, scale: 1.02 } : undefined}
                    className={`p-3 rounded-2xl border relative transition-all ${
                      isUnlocked
                        ? `${b.bg} shadow-xs`
                        : "bg-zinc-50 border-zinc-200/70 opacity-60 grayscale"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <BadgeIcon
                        icon={b.emoji}
                        alt={b.title}
                        imgClassName="w-8 h-8 rounded-xl object-contain"
                        emojiClassName="text-xl"
                      />
                      {isUnlocked ? (
                        <span className="px-1.5 py-0.5 rounded-md bg-white/80 text-[9px] font-extrabold text-zinc-700">
                          {b.rarity}
                        </span>
                      ) : (
                        <Lock className="w-3 h-3 text-zinc-400" />
                      )}
                    </div>
                    <div className="font-bold text-zinc-900 mt-1 leading-tight">
                      {b.title}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5 leading-snug">
                      {isUnlocked ? b.location : b.hint}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
