"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Cloud,
  CloudOff,
  Compass,
  Globe2,
  LayoutGrid,
  List,
  Map as MapIcon,
  MoreHorizontal,
  Navigation,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import ViVuLogo from "@/components/ViVuLogo";
import WandrSplashLoader from "@/components/WandrSplashLoader";
import TiltCard3D from "@/components/TiltCard3D";
import Globe3D from "@/components/Globe3D";
import PlannerBoard from "@/components/PlannerBoard";
import TripMapCanvas from "@/components/TripMapCanvas";
import BudgetSplitter from "@/components/BudgetSplitter";
import CommunityHub from "@/components/CommunityHub";
import GroupCollab from "@/components/GroupCollab";
import TripModeView from "@/components/TripModeView";
import CreateTripModal from "@/components/CreateTripModal";
import AuthModal from "@/components/AuthModal";
import SponsoredAdSlot from "@/components/SponsoredAdSlot";
import HomeShowcase from "@/components/HomeShowcase";
import { DESTINATION_PINS, INITIAL_TRIPS } from "@/data/mockTrips";
import { INITIAL_REVIEWS } from "@/data/communityData";
import { DestinationPin, Trip, WandrReview } from "@/types/wandr";
import { formatCompactVND } from "@/lib/routeUtils";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";
import {
  AdRow,
  CuratedTripRow,
  CustomBadgeRow,
  fetchActiveAds,
  fetchActiveBadges,
  fetchActiveCuratedTrips,
  fetchSiteSettings,
  mergeSiteConfig,
  SiteSettingsRow,
} from "@/lib/adminServices";
import { isAdminEmail } from "@/lib/adminConfig";
import {
  deleteTripFromCloud,
  fetchReviewsFromCloud,
  fetchTripsByAccount,
  upsertReviewToCloud,
  upsertTripToCloud,
} from "@/lib/wandrStorage";

type TabId =
  | "explore"
  | "planner"
  | "map"
  | "budget"
  | "community"
  | "group"
  | "tripmode";

const STORAGE_PREFIX = "vivu_trips_account_";
const REVIEWS_STORAGE_KEY = "wandr_reviews_v1";

const TRIP_CARD_PASTELS = [
  "bg-gradient-to-br from-[#FFF4EE] via-white to-[#FFF9F5] border-orange-200/70",
  "bg-gradient-to-br from-[#EEF2FF] via-white to-[#F5F7FF] border-indigo-200/70",
  "bg-gradient-to-br from-[#ECFDF5] via-white to-[#F4FDF9] border-emerald-200/70",
];

export default function WandrHomePage() {
  const [activeTab, setActiveTab] = useState<TabId>("explore");
  const [trips, setTrips] = useState<Trip[]>([]);
  const [communityTrips, setCommunityTrips] = useState<Trip[]>([]);
  const [reviews, setReviews] = useState<WandrReview[]>(
    isSupabaseConfigured ? [] : INITIAL_REVIEWS
  );
  const [activeTripId, setActiveTripId] = useState<string>("");
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(0);
  const [selectedPin, setSelectedPin] = useState<DestinationPin | null>(
    DESTINATION_PINS[0]
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [modalPin, setModalPin] = useState<DestinationPin | null>(null);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [headerAvatarFailed, setHeaderAvatarFailed] = useState(false);
  const [activeAds, setActiveAds] = useState<AdRow[]>([]);
  const [curatedTrips, setCuratedTrips] = useState<CuratedTripRow[]>([]);
  const [customBadges, setCustomBadges] = useState<CustomBadgeRow[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsRow | null>(null);
  const [previewMaintenance, setPreviewMaintenance] = useState(false);

  // Your Trips search, filter & view mode
  const [tripSearch, setTripSearch] = useState("");
  const [tripFilter, setTripFilter] = useState<
    "all" | "published" | "private" | "short" | "long"
  >("all");
  const [tripViewMode, setTripViewMode] = useState<"grid" | "list">("grid");

  const filteredMyTrips = React.useMemo(() => {
    const norm = (s: string) =>
      s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase();
    const q = norm(tripSearch.trim());

    return trips.filter((t) => {
      if (q) {
        const hay = norm(`${t.title} ${t.destination} ${t.country}`);
        if (!hay.includes(q)) return false;
      }
      if (tripFilter === "published" && !t.isPublished) return false;
      if (tripFilter === "private" && t.isPublished) return false;
      if (tripFilter === "short" && t.days.length > 3) return false;
      if (tripFilter === "long" && t.days.length <= 3) return false;
      return true;
    });
  }, [trips, tripSearch, tripFilter]);

  const getAccountStorageKey = (uid?: string | null) =>
    `${STORAGE_PREFIX}${uid || "guest"}`;

  // 1. Auth listener + Public Reviews, Ads, Curated Trips, Badges & Realtime
  useEffect(() => {
    try {
      const savedReviews = localStorage.getItem(REVIEWS_STORAGE_KEY);
      if (savedReviews) {
        const parsedRev = JSON.parse(savedReviews) as WandrReview[];
        if (Array.isArray(parsedRev) && parsedRev.length > 0) {
          setReviews(parsedRev);
        }
      }
    } catch {
      // Ignore storage errors
    }

    if (!supabase || !isSupabaseConfigured) {
      try {
        const guestSaved = localStorage.getItem(getAccountStorageKey(null));
        const list = guestSaved
          ? (JSON.parse(guestSaved) as Trip[])
          : INITIAL_TRIPS;
        setTrips(list);
        setActiveTripId(list[0]?.id || "");
      } catch {
        setTrips(INITIAL_TRIPS);
        setActiveTripId(INITIAL_TRIPS[0].id);
      }
      return;
    }

    const syncProfile = async (u: User | null) => {
      setAuthUser(u);
      if (u && supabase) {
        const { data: existing } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", u.id)
          .maybeSingle();

        if (!existing) {
          const displayName =
            u.user_metadata?.full_name ||
            u.user_metadata?.name ||
            u.email?.split("@")[0] ||
            "ViVu Explorer";
          const avatar =
            u.user_metadata?.avatar_url || u.user_metadata?.picture || "😎";
          await supabase.from("profiles").insert({
            id: u.id,
            display_name: displayName,
            avatar,
            email: u.email || null,
          });
        }
      }
    };

    supabase.auth.getUser().then(({ data }) => {
      syncProfile(data.user ?? null);
    });
    const {
      data: { subscription: authSub },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      syncProfile(session?.user ?? null);
    });

    fetchReviewsFromCloud().then((cloudReviews) => {
      if (cloudReviews) {
        setReviews(cloudReviews);
      }
    });

    fetchActiveAds().then(setActiveAds);
    fetchActiveCuratedTrips().then(setCuratedTrips);
    fetchActiveBadges().then(setCustomBadges);
    fetchSiteSettings().then(setSiteSettings);

    const handleFocusRefresh = () => {
      fetchSiteSettings().then(setSiteSettings);
    };
    window.addEventListener("focus", handleFocusRefresh);

    const settingsChannel = supabase
      .channel("vivu-settings-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "vivu_settings" },
        () => {
          fetchSiteSettings().then(setSiteSettings);
        }
      )
      .subscribe();

    return () => {
      authSub.unsubscribe();
      window.removeEventListener("focus", handleFocusRefresh);
      supabase?.removeChannel(settingsChannel);
    };
  }, []);

  // 2. Account-scoped Trips Hydration + Supabase Realtime (re-runs whenever user logs in/out)
  useEffect(() => {
    const uid = authUser?.id || null;
    const localKey = getAccountStorageKey(uid);

    // Load account-specific local cache immediately
    try {
      const saved = localStorage.getItem(localKey);
      if (saved) {
        const parsed = JSON.parse(saved) as Trip[];
        if (Array.isArray(parsed)) {
          setTrips(parsed);
          setActiveTripId(parsed[0]?.id || "");
        }
      } else if (!uid && !isSupabaseConfigured) {
        setTrips(INITIAL_TRIPS);
        setActiveTripId(INITIAL_TRIPS[0].id);
      } else {
        setTrips([]);
        setActiveTripId("");
      }
    } catch {
      setTrips([]);
      setActiveTripId("");
    }

    if (!supabase || !isSupabaseConfigured) return;

    let cancelled = false;
    fetchTripsByAccount(uid).then((res) => {
      if (!res || cancelled) return;
      setTrips(res.myTrips);
      setCommunityTrips(res.communityTrips);
      setActiveTripId((prev) =>
        res.myTrips.some((t) => t.id === prev) ? prev : res.myTrips[0]?.id || ""
      );
      try {
        localStorage.setItem(localKey, JSON.stringify(res.myTrips));
      } catch {
        // Ignore
      }
    });

    const channel = supabase
      .channel(`vivu-realtime-${uid || "guest"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wandr_trips" },
        (payload) => {
          const row = payload.new as {
            owner_id?: string | null;
            is_public?: boolean;
            data?: Trip;
          };
          const nextTrip = row?.data;
          if (!nextTrip?.id) return;

          const belongsToMe = Boolean(
            uid &&
              (row.owner_id === uid ||
                nextTrip.members?.some((m) => m.id === uid))
          );

          if (belongsToMe) {
            setTrips((prev) => {
              const exists = prev.some((t) => t.id === nextTrip.id);
              return exists
                ? prev.map((t) => (t.id === nextTrip.id ? nextTrip : t))
                : [nextTrip, ...prev];
            });
          }

          if (row.is_public && nextTrip.isPublished) {
            setCommunityTrips((prev) => {
              const exists = prev.some((t) => t.id === nextTrip.id);
              return exists
                ? prev.map((t) => (t.id === nextTrip.id ? nextTrip : t))
                : [nextTrip, ...prev];
            });
          } else {
            setCommunityTrips((prev) =>
              prev.filter((t) => t.id !== nextTrip.id)
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wandr_reviews" },
        (payload) => {
          const nextRev = (payload.new as { data?: WandrReview })?.data;
          if (!nextRev?.id) return;
          setReviews((prev) => {
            const exists = prev.some((r) => r.id === nextRev.id);
            return exists
              ? prev.map((r) => (r.id === nextRev.id ? nextRev : r))
              : [nextRev, ...prev];
          });
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase?.removeChannel(channel);
    };
  }, [authUser?.id]);

  const persistTrips = (next: Trip[], changedTrip?: Trip) => {
    setTrips(next);
    try {
      localStorage.setItem(
        getAccountStorageKey(authUser?.id),
        JSON.stringify(next)
      );
    } catch {
      // Ignore storage quota errors
    }
    if (changedTrip && isSupabaseConfigured) {
      upsertTripToCloud(changedTrip, authUser?.id);
    }
  };

  const persistReviews = (next: WandrReview[], changedReview?: WandrReview) => {
    setReviews(next);
    try {
      localStorage.setItem(REVIEWS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
    if (changedReview && isSupabaseConfigured) {
      upsertReviewToCloud(changedReview, authUser?.id);
    }
  };

  const activeTrip = trips.find((t) => t.id === activeTripId) || trips[0];

  const handleUpdateActiveTrip = (updated: Trip) => {
    persistTrips(
      trips.map((t) => (t.id === updated.id ? updated : t)),
      updated
    );
  };

  const handleStartFromPin = (pin: DestinationPin) => {
    if (pin.tripTemplateId) {
      const existing = trips.find((t) => t.id === pin.tripTemplateId);
      if (existing) {
        setActiveTripId(existing.id);
        setSelectedDayIdx(0);
        setActiveTab("planner");
        return;
      }
    }
    setModalPin(pin);
    setCreateModalOpen(true);
  };

  const handleCreateTrip = (newTrip: Trip) => {
    persistTrips([newTrip, ...trips], newTrip);
    setActiveTripId(newTrip.id);
    setSelectedDayIdx(0);
    setActiveTab("planner");
  };

  const handleCloneTrip = (cloned: Trip) => {
    persistTrips([cloned, ...trips], cloned);
    setActiveTripId(cloned.id);
    setSelectedDayIdx(0);
    setActiveTab("planner");
  };

  const handleAddReview = (rev: WandrReview) => {
    persistReviews([rev, ...reviews], rev);
  };

  const handleDeleteTrip = (tripId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const remaining = trips.filter((t) => t.id !== tripId);
    setTrips(remaining);
    try {
      localStorage.setItem(
        getAccountStorageKey(authUser?.id),
        JSON.stringify(remaining)
      );
    } catch {
      // Ignore
    }
    if (isSupabaseConfigured) {
      deleteTripFromCloud(tripId);
    }
    if (activeTripId === tripId) {
      setActiveTripId(remaining[0]?.id || "");
      setSelectedDayIdx(0);
    }
  };

  const currentUserName =
    authUser?.user_metadata?.full_name ||
    authUser?.user_metadata?.name ||
    authUser?.email?.split("@")[0] ||
    "Chủ trip";
  const currentUserHandle = authUser?.email
    ? `@${authUser.email.split("@")[0]}`
    : "@vivu.user";

  const totalCompletedStops = trips.reduce(
    (sum, t) =>
      sum +
      t.days.reduce(
        (dSum, d) => dSum + d.stops.filter((s) => s.done).length,
        0
      ),
    0
  );
  const totalExpensesCount = trips.reduce((sum, t) => sum + t.expenses.length, 0);

  const handleTogglePublishTrip = (target: Trip) => {
    const nextPublished = !target.isPublished;
    const updated: Trip = {
      ...target,
      isPublished: nextPublished,
      publishedByName: nextPublished ? currentUserName : target.publishedByName,
      publishedByAvatar: nextPublished
        ? authUser?.user_metadata?.avatar_url ||
          authUser?.user_metadata?.picture ||
          "😎"
        : target.publishedByAvatar,
    };
    persistTrips(
      trips.map((t) => (t.id === updated.id ? updated : t)),
      updated
    );
  };

  const handleToggleLikeReview = (id: string) => {
    let updatedRev: WandrReview | undefined;
    const next = reviews.map((r) => {
      if (r.id !== id) return r;
      updatedRev = {
        ...r,
        likedByMe: !r.likedByMe,
        likes: r.likedByMe ? Math.max(0, r.likes - 1) : r.likes + 1,
      };
      return updatedRev;
    });
    persistReviews(next, updatedRev);
  };

  const NAV_ITEMS: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: "explore", label: "Khám phá", icon: <Compass className="w-3.5 h-3.5" /> },
    { id: "planner", label: "Lịch trình", icon: <CalendarDays className="w-3.5 h-3.5" /> },
    { id: "map", label: "Bản đồ", icon: <MapIcon className="w-3.5 h-3.5" /> },
    { id: "budget", label: "Tiền bạc", icon: <Wallet className="w-3.5 h-3.5" /> },
    { id: "group", label: "Nhóm", icon: <Users className="w-3.5 h-3.5" /> },
    { id: "community", label: "Cộng đồng", icon: <Globe2 className="w-3.5 h-3.5" /> },
    { id: "tripmode", label: "Trip Mode", icon: <Navigation className="w-3.5 h-3.5" /> },
  ];

  const showTripBanner =
    activeTab !== "explore" && activeTab !== "community" && Boolean(activeTrip);

  const siteConfig = React.useMemo(
    () => mergeSiteConfig(siteSettings?.config),
    [siteSettings]
  );

  useEffect(() => {
    if (siteConfig.seoTitle) {
      document.title = siteConfig.seoTitle;
    }
  }, [siteConfig.seoTitle]);

  const isOwnerAdmin = isAdminEmail(authUser?.email);

  if (siteConfig.maintenanceMode && (!isOwnerAdmin || previewMaintenance)) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-5 text-zinc-900">
        <div className="clean-card rounded-3xl p-8 max-w-md w-full text-center space-y-4">
          <div className="flex justify-center">
            <ViVuLogo size="md" showTagline />
          </div>
          <div className="text-4xl">🚧</div>
          <h1 className="font-display text-xl font-extrabold text-zinc-900">
            Hệ thống đang bảo trì nâng cấp
          </h1>
          <p className="text-xs text-zinc-600 leading-relaxed">
            {siteConfig.maintenanceMessage}
          </p>
          {siteConfig.supportEmail && (
            <p className="text-[11px] text-zinc-400">
              Liên hệ hỗ trợ: {siteConfig.supportEmail}
            </p>
          )}
          {isOwnerAdmin && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewMaintenance(false)}
                className="px-4 py-2 rounded-2xl bg-zinc-900 text-white text-xs font-bold cursor-pointer"
              >
                ← Quay lại xem web (Admin)
              </button>
              <a
                href="/admin"
                className="px-4 py-2 rounded-2xl bg-[#EEF2FF] text-[#5B5CE6] text-xs font-bold"
              >
                Mở /admin để tắt
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-28 lg:pb-14 text-zinc-900">
      {/* Smooth GenZ Splash Loading Screen */}
      <WandrSplashLoader />

      {/* Admin-only indicator when Maintenance Mode is active */}
      {siteConfig.maintenanceMode && isOwnerAdmin && (
        <div className="bg-red-600 text-white text-xs font-bold py-2 px-4 flex flex-wrap items-center justify-center gap-2.5 text-center">
          <span>
            🚧 Chế độ Bảo trì đang BẬT — Khách thường đang bị chặn vào web (Bạn xem được vì đang đăng nhập Admin).
          </span>
          <button
            type="button"
            onClick={() => setPreviewMaintenance(true)}
            className="px-2.5 py-0.5 rounded-full bg-white text-red-600 text-[11px] font-extrabold cursor-pointer"
          >
            Xem thử màn hình Bảo trì
          </button>
          <a
            href="/admin"
            className="px-2.5 py-0.5 rounded-full bg-red-800 hover:bg-red-900 text-white text-[11px] font-bold"
          >
            Mở /admin
          </a>
        </div>
      )}

      {/* Global Announcement Banner (managed from /admin) */}
      {siteSettings?.announcement_active && siteSettings.announcement_text && (
        <div className="bg-gradient-to-r from-[#5B5CE6] to-[#FF6B4A] text-white text-xs font-bold text-center py-2 px-4">
          {siteSettings.announcement_text}
        </div>
      )}

      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/90 backdrop-blur-xl border-b border-zinc-200/70">
        <div className="max-w-7xl mx-auto px-3 sm:px-4 h-15 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
          {/* Brand Logo ViVu */}
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => setActiveTab("explore")}
            className="cursor-pointer shrink-0"
          >
            <ViVuLogo size="md" showTagline />
          </motion.button>

          {/* Desktop Navigation Tabs (7 Modules) */}
          <nav className="hidden lg:flex items-center gap-1 p-1 rounded-2xl bg-white/90 border border-zinc-200/80 shadow-xs">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    active ? "text-white" : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="wandr-desktop-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 28 }}
                      className="absolute inset-0 rounded-xl bg-zinc-900"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    {item.icon}
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Actions: Supabase Auth + Create Trip */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              title="Tài khoản Google / Facebook & Supabase Cloud"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-bold border transition-colors cursor-pointer ${
                isSupabaseConfigured
                  ? authUser
                    ? "bg-[#ECFDF5] border-emerald-200 text-emerald-900"
                    : "bg-[#EEF2FF] border-indigo-200 text-[#5B5CE6]"
                  : "bg-white border-zinc-200 text-zinc-600 hover:border-zinc-400"
              }`}
            >
              {authUser ? (
                <>
                  {(authUser.user_metadata?.avatar_url ||
                    authUser.user_metadata?.picture) &&
                  !headerAvatarFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={
                        authUser.user_metadata.avatar_url ||
                        authUser.user_metadata.picture
                      }
                      alt="Avatar"
                      referrerPolicy="no-referrer"
                      onError={() => setHeaderAvatarFailed(true)}
                      className="w-5 h-5 rounded-full object-cover"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-gradient-to-br from-[#5B5CE6] to-[#FF6B4A] text-white text-[10px] font-bold flex items-center justify-center">
                      {(
                        authUser.user_metadata?.full_name ||
                        authUser.email ||
                        "W"
                      )
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[96px] truncate">
                    {authUser.user_metadata?.full_name ||
                      authUser.user_metadata?.name ||
                      authUser.email?.split("@")[0] ||
                      "Cloud Sync"}
                  </span>
                </>
              ) : isSupabaseConfigured ? (
                <>
                  <Cloud className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Đăng nhập</span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Local</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setModalPin(null);
                setCreateModalOpen(true);
              }}
              className="tactile-btn inline-flex items-center gap-1 px-3 sm:px-3.5 py-2 rounded-2xl bg-[#FF6B4A] hover:bg-[#F25A38] text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Lên kèo mới</span>
              <span className="sm:hidden">Mới</span>
            </button>
          </div>
        </div>
      </header>

      {/* Active Trip Context Banner */}
      {showTripBanner && activeTrip && (
        <div className="max-w-7xl w-full mx-auto px-4 pt-5">
          <div className="clean-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#FFF1E9] to-[#EEF2FF] border border-orange-200/50 flex items-center justify-center text-2xl shrink-0">
                {activeTrip.emoji}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-base sm:text-lg font-extrabold text-zinc-900">
                    {activeTrip.title}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2FF] text-[#5B5CE6] text-xs font-bold">
                    {activeTrip.days.length} ngày
                  </span>
                </div>
                <div className="text-xs text-zinc-500 flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#FF6B4A]" />
                    {activeTrip.members.length} thành viên (
                    {activeTrip.members.map((m) => m.name).join(", ")})
                  </span>
                  <span>
                    Ngân sách:{" "}
                    <strong className="text-zinc-900">
                      {formatCompactVND(activeTrip.totalBudget)}
                    </strong>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleTogglePublishTrip(activeTrip)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  activeTrip.isPublished
                    ? "bg-[#ECFDF5] border-emerald-200 text-emerald-800 hover:bg-red-50 hover:text-red-600 hover:border-red-200"
                    : "bg-[#EEF2FF] border-indigo-200 text-[#5B5CE6] hover:bg-[#5B5CE6] hover:text-white"
                }`}
              >
                <Globe2 className="w-3.5 h-3.5" />
                {activeTrip.isPublished
                  ? "Đang công khai cho Clone ✓"
                  : "Úp công khai cho Clone"}
              </button>

              {trips.length > 1 && (
                <select
                  value={activeTrip.id}
                  onChange={(e) => {
                    setActiveTripId(e.target.value);
                    setSelectedDayIdx(0);
                  }}
                  className="px-3.5 py-2 rounded-2xl bg-[#FAF8F5] border border-zinc-200 text-xs font-bold text-zinc-800 focus:outline-none focus:border-[#5B5CE6]"
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.emoji} {t.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl w-full mx-auto px-4 pt-6 flex-1">
        <AnimatePresence mode="wait">
          {activeTab === "explore" && (
            <motion.div
              key="explore"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25 }}
              className="space-y-7"
            >
              {/* Hero */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF1E9] border border-orange-200/80 text-[#E04E2E] text-xs font-bold">
                    <Sparkles className="w-3.5 h-3.5" />
                    {siteConfig.heroBadge}
                  </div>
                  <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-zinc-900 leading-[1.12]">
                    {siteConfig.heroTitle}{" "}
                    <span className="relative inline-block text-[#5B5CE6]">
                      {siteConfig.heroHighlight}
                      <span className="absolute left-0 -bottom-1 w-full h-2.5 bg-[#FBBF24]/35 -z-10 rounded-full" />
                    </span>
                  </h1>
                  <p className="text-sm text-zinc-600 max-w-xl leading-relaxed">
                    {siteConfig.heroSubtitle}
                  </p>
                </div>

                <div className="hidden md:flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab("community")}
                    className="animate-float px-4 py-2.5 rounded-2xl bg-[#ECFDF5] border border-emerald-200/80 text-xs font-bold text-emerald-800 shadow-xs cursor-pointer hover:bg-emerald-100"
                  >
                    ✨ Clone ngay lịch trình mẫu cộng đồng →
                  </button>
                </div>
              </div>

              {/* 3D Interactive Globe */}
              {siteConfig.showGlobe3D && (
                <Globe3D
                  pins={DESTINATION_PINS}
                  selectedPin={selectedPin}
                  defaultVehicle={siteConfig.defaultVehicle}
                  onSelectPin={setSelectedPin}
                  onStartTrip={handleStartFromPin}
                />
              )}

              {/* Admin-Managed Sponsored Ad Banner (Home) */}
              <SponsoredAdSlot ads={activeAds} placement="home_banner" />

              {/* Quick Destination Selector */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {DESTINATION_PINS.map((pin) => {
                  const active = selectedPin?.id === pin.id;
                  return (
                    <motion.button
                      key={pin.id}
                      whileHover={{ y: -2 }}
                      whileTap={{ scale: 0.95 }}
                      type="button"
                      onClick={() => setSelectedPin(pin)}
                      className={`shrink-0 px-4 py-2 rounded-full text-xs font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                        active
                          ? "bg-zinc-900 text-white border-zinc-900 shadow-sm"
                          : "bg-white text-zinc-700 border-zinc-200 hover:border-[#5B5CE6]"
                      }`}
                    >
                      <span>{pin.emoji}</span>
                      <span>{pin.name}</span>
                    </motion.button>
                  );
                })}
              </div>

              {/* Your Trips with Search, Filter & Grid/List View */}
              <div className="space-y-3.5 pt-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <h2 className="font-display text-lg font-extrabold text-zinc-900">
                    Chuyến đi của bạn ({filteredMyTrips.length}/{trips.length})
                  </h2>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative flex-1 sm:flex-none sm:w-56">
                      <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={tripSearch}
                        onChange={(e) => setTripSearch(e.target.value)}
                        placeholder="Tìm tên chuyến, thành phố..."
                        className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-white border border-zinc-200 text-xs text-zinc-900 focus:outline-none focus:border-[#5B5CE6]"
                      />
                    </div>

                    <div className="inline-flex items-center p-0.5 rounded-xl bg-white border border-zinc-200">
                      <button
                        type="button"
                        onClick={() => setTripViewMode("grid")}
                        title="Xem dạng Lưới"
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          tripViewMode === "grid"
                            ? "bg-zinc-900 text-white"
                            : "text-zinc-500 hover:text-zinc-900"
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setTripViewMode("list")}
                        title="Xem dạng Danh sách"
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          tripViewMode === "list"
                            ? "bg-zinc-900 text-white"
                            : "text-zinc-500 hover:text-zinc-900"
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  {[
                    { id: "all", label: "Tất cả" },
                    { id: "published", label: "🌍 Đang công khai" },
                    { id: "private", label: "🔒 Riêng tư" },
                    { id: "short", label: "Ngắn ngày (≤3N)" },
                    { id: "long", label: "Dài ngày (4N+)" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setTripFilter(
                          f.id as
                            | "all"
                            | "published"
                            | "private"
                            | "short"
                            | "long"
                        )
                      }
                      className={`px-3 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
                        tripFilter === f.id
                          ? "bg-zinc-900 text-white border-zinc-900"
                          : "bg-white text-zinc-600 border-zinc-200 hover:border-[#5B5CE6]"
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {filteredMyTrips.length === 0 ? (
                  <div className="clean-card rounded-3xl p-8 text-center text-xs text-zinc-500 border-dashed">
                    Không tìm thấy chuyến đi nào khớp bộ lọc hiện tại.
                  </div>
                ) : tripViewMode === "list" ? (
                  <div className="clean-card rounded-3xl divide-y divide-zinc-100 overflow-hidden">
                    {filteredMyTrips.map((trip) => (
                      <div
                        key={trip.id}
                        onClick={() => {
                          setActiveTripId(trip.id);
                          setSelectedDayIdx(0);
                          setActiveTab("planner");
                        }}
                        className="p-4 hover:bg-zinc-50/80 transition-colors cursor-pointer flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-2xl bg-[#FAF8F5] border border-zinc-200/80 flex items-center justify-center text-xl shrink-0">
                            {trip.emoji}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <h3 className="font-bold text-sm text-zinc-900 truncate">
                                {trip.title}
                              </h3>
                              {trip.isPublished && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold shrink-0">
                                  Công khai
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-zinc-500 truncate">
                              {trip.destination} · {trip.days.length} ngày ·{" "}
                              {trip.days.reduce((s, d) => s + d.stops.length, 0)} điểm ·{" "}
                              {formatCompactVND(trip.totalBudget)}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => handleDeleteTrip(trip.id, e)}
                            title="Xoá chuyến đi"
                            className="p-1.5 rounded-xl text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <ArrowRight className="w-4 h-4 text-zinc-400" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredMyTrips.map((trip, idx) => (
                      <TiltCard3D
                        key={trip.id}
                        onClick={() => {
                          setActiveTripId(trip.id);
                          setSelectedDayIdx(0);
                          setActiveTab("planner");
                        }}
                        className={`group cursor-pointer rounded-3xl p-5 border-[1.5px] shadow-sm hover:shadow-md transition-shadow space-y-3.5 ${
                          TRIP_CARD_PASTELS[idx % TRIP_CARD_PASTELS.length]
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="w-11 h-11 rounded-2xl bg-white border border-zinc-200/70 flex items-center justify-center text-2xl shadow-xs">
                            {trip.emoji}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="px-3 py-1 rounded-full bg-white/90 border border-zinc-200/70 text-xs font-bold text-[#5B5CE6]">
                              {trip.days.length} ngày · {trip.members.length} người
                            </span>
                            <button
                              type="button"
                              onClick={(e) => handleDeleteTrip(trip.id, e)}
                              title="Xoá chuyến đi này"
                              className="p-1.5 rounded-full bg-white/90 border border-zinc-200/70 text-zinc-400 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div>
                          <h3 className="font-display font-extrabold text-base text-zinc-900 group-hover:text-[#FF6B4A] transition-colors">
                            {trip.title}
                          </h3>
                          <p className="text-xs text-zinc-600 mt-1">
                            {trip.destination}, {trip.country} · Ngân sách{" "}
                            <strong className="text-zinc-900">
                              {formatCompactVND(trip.totalBudget)}
                            </strong>
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-zinc-900/6 text-xs">
                          <span className="text-zinc-500 font-medium">
                            {trip.days.reduce((sum, d) => sum + d.stops.length, 0)} điểm dừng
                          </span>
                          <span className="font-bold text-zinc-900 inline-flex items-center gap-1 group-hover:translate-x-1 group-hover:text-[#FF6B4A] transition-all">
                            Mở kế hoạch <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </TiltCard3D>
                    ))}
                  </div>
                )}
              </div>

              {/* Rich Homepage Showcase: Live Stats, Hot Destinations, Featured Trips & Photo Wall */}
              <HomeShowcase
                myTrips={trips}
                communityTrips={communityTrips}
                curatedTrips={curatedTrips}
                reviews={reviews}
                currentUserName={
                  authUser?.user_metadata?.full_name ||
                  authUser?.user_metadata?.name ||
                  authUser?.email?.split("@")[0] ||
                  "Bạn"
                }
                showHotDestinations={siteConfig.showHotDestinations}
                showFeaturedTrips={siteConfig.showFeaturedTrips}
                showPhotoWall={siteConfig.showPhotoWall}
                onStartFromPin={handleStartFromPin}
                onCloneTrip={handleCloneTrip}
                onOpenCommunity={() => setActiveTab("community")}
              />

              {/* 6 Completed Modules Quick Launcher */}
              <div className="clean-card rounded-3xl p-5 space-y-3.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">
                  Trọn bộ 6 tính năng ViVu đã sẵn sàng sử dụng
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  {[
                    {
                      tab: "planner" as TabId,
                      title: "A. Lập kế hoạch thông minh",
                      desc: "Kéo thả lịch trình, chỉnh giờ, dán link Google Maps ghim chuẩn vị trí & tối ưu 4 chế độ.",
                      bg: "bg-[#EEF2FF] border-indigo-200/70 text-[#5B5CE6]",
                    },
                    {
                      tab: "budget" as TabId,
                      title: "B. Tiền bạc & Splitwise",
                      desc: "Đa tiền tệ (VND, USD, JPY, THB, KRW), chọn người chia chi tiết & chốt nợ tối giản.",
                      bg: "bg-[#FFF4EE] border-orange-200/70 text-[#E04E2E]",
                    },
                    {
                      tab: "map" as TabId,
                      title: "C. Bản đồ thật & GPS trực tuyến",
                      desc: "CARTO Voyager + OSRM vẽ tuyến đường phố thật, định vị GPS realtime & chỉ đường.",
                      bg: "bg-[#ECFDF5] border-emerald-200/70 text-emerald-700",
                    },
                    {
                      tab: "community" as TabId,
                      title: "D. Review & Clone chuyến mẫu",
                      desc: "Chấm 5 tiêu chí (có độ sống ảo), so sánh Google, Travel Streak & 1 chạm Clone lịch trình.",
                      bg: "bg-[#FEFCE8] border-amber-200/80 text-amber-700",
                    },
                    {
                      tab: "group" as TabId,
                      title: "E. Đi cùng nhau",
                      desc: "Copy link mời, bình chọn địa điểm (Vote), chat nhóm, checklist đồ đạc & xuất PDF/JSON.",
                      bg: "bg-[#F5F3FF] border-violet-200/70 text-violet-700",
                    },
                    {
                      tab: "tripmode" as TabId,
                      title: "F. Trip Mode & Spotify Recap",
                      desc: "Chỉ hiện điểm tiếp theo, gợi ý Plan B khi trời mưa & Story Recap tổng kết chuyến đi.",
                      bg: "bg-[#FDF2F8] border-pink-200/70 text-pink-700",
                    },
                  ].map((mod) => (
                    <TiltCard3D
                      key={mod.tab}
                      maxTilt={4}
                      onClick={() => setActiveTab(mod.tab)}
                      className={`p-4 rounded-2xl border cursor-pointer ${mod.bg}`}
                    >
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" /> {mod.title}
                      </div>
                      <p className="text-zinc-700 mt-1.5 leading-relaxed">
                        {mod.desc}
                      </p>
                    </TiltCard3D>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "planner" && activeTrip && (
            <motion.div
              key="planner"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <PlannerBoard
                trip={activeTrip}
                selectedDayIdx={selectedDayIdx}
                onSelectDay={setSelectedDayIdx}
                onUpdateTrip={handleUpdateActiveTrip}
              />
              <div className="mt-5">
                <SponsoredAdSlot ads={activeAds} placement="planner_card" />
              </div>
            </motion.div>
          )}

          {activeTab === "map" && activeTrip && (
            <motion.div
              key="map"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <TripMapCanvas trip={activeTrip} />
            </motion.div>
          )}

          {activeTab === "budget" && activeTrip && (
            <motion.div
              key="budget"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <BudgetSplitter
                trip={activeTrip}
                onUpdateTrip={handleUpdateActiveTrip}
              />
            </motion.div>
          )}

          {activeTab === "group" && activeTrip && (
            <motion.div
              key="group"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <GroupCollab
                trip={activeTrip}
                authUser={authUser}
                onUpdateTrip={handleUpdateActiveTrip}
              />
            </motion.div>
          )}

          {activeTab === "community" && (
            <motion.div
              key="community"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <div className="mb-5">
                <SponsoredAdSlot ads={activeAds} placement="community_banner" />
              </div>
              <CommunityHub
                trips={trips}
                publicCommunityTrips={communityTrips}
                reviews={reviews}
                curatedTrips={curatedTrips}
                customBadges={customBadges}
                currentUserName={currentUserName}
                currentUserHandle={currentUserHandle}
                tripsCount={trips.length}
                completedStopsCount={totalCompletedStops}
                expensesCount={totalExpensesCount}
                onAddReview={handleAddReview}
                onToggleLikeReview={handleToggleLikeReview}
                onCloneTrip={handleCloneTrip}
                onTogglePublishTrip={handleTogglePublishTrip}
              />
            </motion.div>
          )}

          {activeTab === "tripmode" && activeTrip && (
            <motion.div
              key="tripmode"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
            >
              <TripModeView
                trip={activeTrip}
                onUpdateTrip={handleUpdateActiveTrip}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile / Tablet Bottom Navigation (5 crisp buttons, zero clipping) */}
      {mobileMoreOpen && (
        <div
          onClick={() => setMobileMoreOpen(false)}
          className="lg:hidden fixed inset-0 z-30 bg-zinc-950/20 backdrop-blur-[1px]"
        />
      )}
      <div className="lg:hidden fixed mobile-safe-bottom left-3 right-3 z-40">
        <AnimatePresence>
          {mobileMoreOpen && (
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.16 }}
              className="mb-2 rounded-3xl bg-white/98 backdrop-blur-xl border border-zinc-200/90 p-2 grid grid-cols-3 gap-1.5 shadow-2xl"
            >
              {NAV_ITEMS.slice(4).map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMoreOpen(false);
                    }}
                    className={`py-2.5 px-2 rounded-2xl flex flex-col items-center gap-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      active
                        ? "bg-zinc-900 text-white"
                        : "bg-zinc-50 text-zinc-700 hover:bg-[#EEF2FF] hover:text-[#5B5CE6]"
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>

        <nav className="rounded-3xl bg-white/95 backdrop-blur-xl border border-zinc-200/80 p-1.5 grid grid-cols-5 gap-1 shadow-xl">
          {NAV_ITEMS.slice(0, 4).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMoreOpen(false);
                }}
                className={`relative py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                  active ? "text-white" : "text-zinc-500"
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="wandr-mobile-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 28 }}
                    className="absolute inset-0 rounded-2xl bg-zinc-900"
                  />
                )}
                <span className="relative z-10 flex flex-col items-center gap-0.5">
                  {item.icon}
                  <span className="truncate max-w-full">{item.label}</span>
                </span>
              </button>
            );
          })}

          {/* 5th Button: More (Nhóm · Cộng đồng · Trip Mode) */}
          {(() => {
            const isMoreActive =
              activeTab === "group" ||
              activeTab === "community" ||
              activeTab === "tripmode";
            return (
              <button
                type="button"
                onClick={() => setMobileMoreOpen((v) => !v)}
                className={`relative py-2 px-1 rounded-2xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
                  isMoreActive || mobileMoreOpen
                    ? "text-white"
                    : "text-zinc-500"
                }`}
              >
                {(isMoreActive || mobileMoreOpen) && (
                  <motion.div
                    layoutId="wandr-mobile-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 28 }}
                    className="absolute inset-0 rounded-2xl bg-[#5B5CE6]"
                  />
                )}
                <span className="relative z-10 flex flex-col items-center gap-0.5">
                  <MoreHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {activeTab === "group"
                      ? "Nhóm"
                      : activeTab === "community"
                      ? "Cộng đồng"
                      : activeTab === "tripmode"
                      ? "Trip Mode"
                      : "Thêm"}
                  </span>
                </span>
              </button>
            );
          })()}
        </nav>
      </div>

      {/* Create Trip Modal */}
      <CreateTripModal
        open={createModalOpen}
        initialPin={modalPin}
        ownerName={currentUserName}
        onClose={() => setCreateModalOpen(false)}
        onCreate={handleCreateTrip}
      />

      {/* Supabase Auth & Cloud Sync Modal */}
      <AuthModal
        open={authModalOpen}
        user={authUser}
        onClose={() => setAuthModalOpen(false)}
      />
    </div>
  );
}
