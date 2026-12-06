"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Award,
  Ban,
  BarChart3,
  Bell,
  CheckCircle2,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  Gauge,
  Globe,
  Loader2,
  Lock,
  MapPin,
  Megaphone,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import ViVuLogo from "@/components/ViVuLogo";
import CitySearchSelect from "@/components/CitySearchSelect";
import BadgeIcon, { isImageBadgeIcon } from "@/components/BadgeIcon";
import AdminAnalyticsPanel from "@/components/admin/AdminAnalyticsPanel";
import AdminSettingsPanel from "@/components/admin/AdminSettingsPanel";
import AdminUsersPanel from "@/components/admin/AdminUsersPanel";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";
import { isAdminEmail } from "@/lib/adminConfig";
import {
  AdPlacement,
  AdRow,
  AdminProfileRow,
  AuditLogEntry,
  CuratedTripRow,
  CustomBadgeRow,
  DEFAULT_SITE_CONFIG,
  mergeSiteConfig,
  saveGlobalSiteSettings,
  SiteConfig,
} from "@/lib/adminServices";
import { Trip, WandrReview } from "@/types/wandr";
import { formatCompactVND } from "@/lib/routeUtils";

interface TripRow {
  id: string;
  title: string;
  destination: string;
  is_public: boolean;
  owner_id?: string | null;
  updated_at: string;
  data: Trip;
}

interface ReviewRow {
  id: string;
  place_name: string;
  destination: string;
  likes: number;
  created_at: string;
  data: WandrReview;
}

interface HealthCheckResult {
  name: string;
  status: "ok" | "error" | "checking";
  latencyMs: number | null;
  detail: string;
}

interface BrowserPerfMetrics {
  ttfbMs: number;
  domReadyMs: number;
  loadMs: number;
  online: boolean;
  memoryMb: number | null;
}

type AdminSection =
  | "overview"
  | "analytics"
  | "users"
  | "curated"
  | "badges"
  | "ads"
  | "trips"
  | "reviews"
  | "settings"
  | "seo";

const AD_BG_PRESETS = [
  { label: "Đào pastel", hex: "#FFF4EE" },
  { label: "Lavender", hex: "#EEF2FF" },
  { label: "Mint dịu", hex: "#ECFDF5" },
  { label: "Vàng bơ", hex: "#FEFCE8" },
];

const BADGE_ICON_PRESETS = [
  "🏅", "🏆", "🥇", "🎖️", "👑", "💎", "⭐", "✨",
  "🏔️", "⛰️", "🌋", "🏕️", "🌲", "🌴", "🌸", "🌻",
  "🏖️", "🏝️", "🌊", "⛵", "🛶", "🌅", "🌄", "🌉",
  "🏯", "🗼", "🗽", "🛕", "⛩️", "🕌", "🏛️", "🏮",
  "🍜", "☕", "🧋", "🍲", "🍣", "🥐", "🥥", "🍻",
  "✈️", "🚗", "🛵", "🚂", "📸", "🧭", "🎒", "🔥",
];

export default function ViVuAdminPage() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authorizedEmail, setAuthorizedEmail] = useState<string | null>(null);
  const [currentEmail, setCurrentEmail] = useState<string | null>(null);
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AdminSection>("overview");
  const [loadingData, setLoadingData] = useState(true);
  const [missingAdminTables, setMissingAdminTables] = useState(false);

  // Real Supabase Tables
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [curatedTrips, setCuratedTrips] = useState<CuratedTripRow[]>([]);
  const [customBadges, setCustomBadges] = useState<CustomBadgeRow[]>([]);
  const [ads, setAds] = useState<AdRow[]>([]);

  // Badge Creator Form
  const [bTitle, setBTitle] = useState("");
  const [bEmoji, setBEmoji] = useState("🏅");
  const [bIconMode, setBIconMode] = useState<"preset" | "upload">("preset");
  const [bUploadError, setBUploadError] = useState<string | null>(null);
  const [bLocation, setBLocation] = useState("");
  const [bKeywords, setBKeywords] = useState("");
  const [bGroup, setBGroup] = useState<"vietnam" | "world">("vietnam");
  const [bRarity, setBRarity] = useState<"Phổ thông" | "Hiếm" | "Cực hiếm">("Hiếm");
  const [bBg, setBBg] = useState("bg-[#EEF2FF] border-indigo-200");

  // Site announcement banner & full website settings
  const [announcementText, setAnnouncementText] = useState("");
  const [announcementActive, setAnnouncementActive] = useState(false);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [saveSettingsStatus, setSaveSettingsStatus] = useState<{
    type: "ok" | "warn" | "error";
    text: string;
  } | null>(null);

  // Curated Trip Creator Form
  const [cTitle, setCTitle] = useState("");
  const [cDest, setCDest] = useState("Đà Lạt");
  const [cCountry, setCCountry] = useState("Việt Nam");
  const [cEmoji, setCEmoji] = useState("🌲");
  const [cDays, setCDays] = useState(3);
  const [cBudgetMillion, setCBudgetMillion] = useState(5);
  const [cStopsInput, setCStopsInput] = useState(
    "Hồ Xuân Hương, Tiệm Cà Phê Túi Mơ To, Chợ Đêm Đà Lạt"
  );

  // Ad Creator Form
  const [adTitle, setAdTitle] = useState("");
  const [adSubtitle, setAdSubtitle] = useState("");
  const [adCta, setAdCta] = useState("Xem ưu đãi");
  const [adUrl, setAdUrl] = useState("https://");
  const [adPlacement, setAdPlacement] = useState<AdPlacement>("home_banner");
  const [adBadge, setAdBadge] = useState("Tài trợ · Đối tác ViVu");
  const [adBg, setAdBg] = useState("#FFF4EE");

  // Filters & Telemetry
  const [searchTerm, setSearchTerm] = useState("");
  const [healthChecks, setHealthChecks] = useState<HealthCheckResult[]>([]);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [perfMetrics, setPerfMetrics] = useState<BrowserPerfMetrics | null>(
    null
  );

  // Measure real browser navigation performance
  useEffect(() => {
    try {
      const nav = performance.getEntriesByType(
        "navigation"
      )[0] as PerformanceNavigationTiming | undefined;
      const mem = (
        performance as Performance & {
          memory?: { usedJSHeapSize: number };
        }
      ).memory;

      setPerfMetrics({
        ttfbMs: nav
          ? Math.max(1, Math.round(nav.responseStart - nav.requestStart))
          : 0,
        domReadyMs: nav
          ? Math.max(1, Math.round(nav.domContentLoadedEventEnd - nav.startTime))
          : 0,
        loadMs: nav
          ? Math.max(1, Math.round(nav.loadEventEnd - nav.startTime))
          : 0,
        online: navigator.onLine,
        memoryMb: mem ? Math.round(mem.usedJSHeapSize / (1024 * 1024)) : null,
      });
    } catch {
      // Ignore
    }
  }, []);

  // Load all real tables from Supabase
  const loadAdminData = useCallback(async () => {
    setLoadingData(true);
    if (!supabase || !isSupabaseConfigured) {
      setLoadingData(false);
      return;
    }

    try {
      const [
        tripsRes,
        reviewsRes,
        profilesRes,
        curatedRes,
        adsRes,
        badgesRes,
        settingsRes,
      ] = await Promise.all([
        supabase
          .from("wandr_trips")
          .select("id,title,destination,is_public,owner_id,updated_at,data")
          .order("updated_at", { ascending: false }),
        supabase
          .from("wandr_reviews")
          .select("id,place_name,destination,likes,created_at,data")
          .order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("vivu_curated_trips")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("vivu_ads")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("vivu_badges")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("vivu_settings")
          .select("*")
          .eq("id", "global")
          .single(),
      ]);

      if (tripsRes.data) setTrips(tripsRes.data as TripRow[]);
      if (reviewsRes.data) setReviews(reviewsRes.data as ReviewRow[]);
      if (profilesRes.data) setProfiles(profilesRes.data as AdminProfileRow[]);

      if (curatedRes.error || adsRes.error || badgesRes.error) {
        setMissingAdminTables(true);
      } else {
        setMissingAdminTables(false);
        if (curatedRes.data) setCuratedTrips(curatedRes.data as CuratedTripRow[]);
        if (adsRes.data) setAds(adsRes.data as AdRow[]);
        if (badgesRes.data) setCustomBadges(badgesRes.data as CustomBadgeRow[]);
      }

      if (settingsRes.data) {
        setAnnouncementText(settingsRes.data.announcement_text || "");
        setAnnouncementActive(Boolean(settingsRes.data.announcement_active));
        setSiteConfig(mergeSiteConfig(settingsRes.data.config));
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Live API Latency Checks
  const runHealthChecks = useCallback(async () => {
    setCheckingHealth(true);
    const measure = async (
      name: string,
      fn: () => Promise<string>
    ): Promise<HealthCheckResult> => {
      const t0 = performance.now();
      try {
        const detail = await fn();
        return {
          name,
          status: "ok",
          latencyMs: Math.round(performance.now() - t0),
          detail,
        };
      } catch (err) {
        return {
          name,
          status: "error",
          latencyMs: Math.round(performance.now() - t0),
          detail: err instanceof Error ? err.message : "Lỗi kết nối",
        };
      }
    };

    const results = await Promise.all([
      measure("Supabase PostgreSQL", async () => {
        if (!supabase) throw new Error("Chưa cấu hình Supabase");
        const { error } = await supabase.from("wandr_trips").select("id").limit(1);
        if (error) throw new Error(error.message);
        return "Cloud DB & Realtime ổn định";
      }),
      measure("OpenStreetMap Search API", async () => {
        const res = await fetch("/api/places/search?q=Da+Lat");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const j = await res.json();
        return `Trả về ${j.results?.length || 0} địa điểm thật`;
      }),
      measure("OSRM Street Routing", async () => {
        const res = await fetch(
          "https://router.project-osrm.org/route/v1/driving/108.445,11.940;108.481,11.950?overview=false"
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return "Vẽ đường phố thực tế hoạt động";
      }),
      measure("SEO Sitemap & Robots", async () => {
        const [s, r] = await Promise.all([
          fetch("/sitemap.xml"),
          fetch("/robots.txt"),
        ]);
        if (!s.ok || !r.ok) throw new Error("Thiếu file SEO");
        return "sitemap.xml & robots.txt sẵn sàng";
      }),
    ]);

    setHealthChecks(results);
    setCheckingHealth(false);
  }, []);

  // Verify site owner admin privilege before loading admin data
  const verifyOwner = useCallback(async () => {
    if (!supabase || !isSupabaseConfigured) {
      setAuthChecking(false);
      return;
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      if (code) {
        await supabase.auth.exchangeCodeForSession(code);
        window.history.replaceState({}, "", "/admin");
      }
    } catch {
      // Ignore if code was already exchanged
    }
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    const email = user?.email || null;
    let hasDbAdminRole = false;

    if (user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("role,is_banned")
        .eq("id", user.id)
        .single();
      if (prof && prof.role === "admin" && !prof.is_banned) {
        hasDbAdminRole = true;
      }
    }

    setCurrentEmail(email);
    if (isAdminEmail(email) || hasDbAdminRole) {
      setAuthorizedEmail(email || user?.id || "admin");
    } else {
      setAuthorizedEmail(null);
    }
    setAuthChecking(false);
  }, []);

  useEffect(() => {
    verifyOwner();
    if (!supabase || !isSupabaseConfigured) return;
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      verifyOwner();
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [verifyOwner]);

  const handleAdminGoogleLogin = async () => {
    if (!supabase) return;
    setLoginError(null);
    setLoginLoading(true);
    try {
      try {
        sessionStorage.setItem("vivu_post_auth_redirect", "/admin");
      } catch {
        // Ignore
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) setLoginError(error.message);
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !loginEmail.trim() || !loginPassword) return;
    setLoginError(null);
    setLoginLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) {
        setLoginError(error.message);
      } else {
        await verifyOwner();
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleAdminLogout = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setAuthorizedEmail(null);
    setCurrentEmail(null);
    setLoginEmail("");
    setLoginPassword("");
    setLoginError(null);
  };

  useEffect(() => {
    if (!authorizedEmail) return;
    loadAdminData();
    runHealthChecks();
  }, [authorizedEmail, loadAdminData, runHealthChecks]);

  // --- ADMIN ACTIONS ---

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSavingAnnouncement(true);
    await supabase.from("vivu_settings").upsert({
      id: "global",
      announcement_text: announcementText.trim(),
      announcement_active: announcementActive,
      updated_at: new Date().toISOString(),
    });
    setSavingAnnouncement(false);
  };

  const handleToggleBanUser = async (p: AdminProfileRow) => {
    if (!supabase) return;
    const nextBanned = !p.is_banned;
    const { error } = await supabase
      .from("profiles")
      .update({ is_banned: nextBanned })
      .eq("id", p.id);
    if (!error) {
      setProfiles((prev) =>
        prev.map((row) =>
          row.id === p.id ? { ...row, is_banned: nextBanned } : row
        )
      );
    }
  };

  const handleChangeUserRole = async (p: AdminProfileRow, nextRole: string) => {
    if (!supabase) return;
    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", p.id);
    if (!error) {
      setProfiles((prev) =>
        prev.map((row) => (row.id === p.id ? { ...row, role: nextRole } : row))
      );
    }
  };

  const handleCreateCuratedTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !cTitle.trim() || !cDest.trim()) return;

    const id = `curated-${Date.now()}`;
    const budget = cBudgetMillion * 1_000_000;
    const stopNames = cStopsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const dayColors = ["#0284c7", "#ea580c", "#059669", "#7c3aed", "#d97706"];

    const days = Array.from({ length: cDays }, (_, dIdx) => {
      const dateObj = new Date();
      dateObj.setDate(dateObj.getDate() + dIdx + 7);
      const stopsForDay = stopNames
        .filter((_, sIdx) => sIdx % cDays === dIdx)
        .map((name, idx) => ({
          id: `st-${Date.now()}-${dIdx}-${idx}`,
          stopId: `stop-${Date.now()}-${dIdx}-${idx}`,
          placeId: `vivu_admin_${Date.now()}_${idx}`,
          name,
          category: "sightseeing" as const,
          address: `${cDest}, ${cCountry}`,
          lat: 11.9404 + dIdx * 0.01 + idx * 0.005,
          lng: 108.4583 + idx * 0.008,
          openHours: "08:00 - 21:00",
          estimatedCost: 100000,
          durationMin: 90,
          ratingGoogle: 4.6,
          ratingWandr: 4.8,
          vibeScore: 4.8,
          tags: ["Admin chọn lọc"],
          emoji: cEmoji || "📍",
          startTime: `${String(9 + idx * 3).padStart(2, "0")}:00`,
        }));

      return {
        id: `cday-${Date.now()}-${dIdx}`,
        dayNumber: dIdx + 1,
        date: dateObj.toISOString().slice(0, 10),
        weekday: dateObj.getDay(),
        title: `Ngày ${dIdx + 1} khám phá ${cDest}`,
        color: dayColors[dIdx % dayColors.length],
        stops: stopsForDay,
      };
    });

    const tripData: Trip = {
      id,
      title: cTitle.trim(),
      destination: cDest.trim(),
      country: cCountry.trim() || "Việt Nam",
      coverGradient: "from-sky-50 to-white",
      emoji: cEmoji || "✨",
      startDate: days[0].date,
      endDate: days[days.length - 1].date,
      totalBudget: budget,
      categoryBudgets: {
        food: Math.round(budget * 0.35),
        stay: Math.round(budget * 0.3),
        transport: Math.round(budget * 0.2),
        ticket: Math.round(budget * 0.1),
        shopping: Math.round(budget * 0.05),
      },
      styles: ["chill", "food_tour"],
      members: [],
      days,
      expenses: [],
      polls: [],
      messages: [],
      checklist: [],
      routeMode: "save_time",
      lat: 11.9404,
      lng: 108.4583,
    };

    const row: Omit<CuratedTripRow, "created_at"> = {
      id,
      title: cTitle.trim(),
      destination: cDest.trim(),
      country: cCountry.trim() || "Việt Nam",
      emoji: cEmoji || "✨",
      days_count: cDays,
      budget,
      is_active: true,
      is_featured: true,
      clones: 0,
      trip_data: tripData,
    };

    const { error } = await supabase.from("vivu_curated_trips").insert(row);
    if (!error) {
      setCuratedTrips((prev) => [
        { ...row, created_at: new Date().toISOString() },
        ...prev,
      ]);
      setCTitle("");
      setCStopsInput("");
    }
  };

  const handleToggleCurated = async (row: CuratedTripRow) => {
    if (!supabase) return;
    const next = !row.is_active;
    const { error } = await supabase
      .from("vivu_curated_trips")
      .update({ is_active: next })
      .eq("id", row.id);
    if (!error) {
      setCuratedTrips((prev) =>
        prev.map((c) => (c.id === row.id ? { ...c, is_active: next } : c))
      );
    }
  };

  const handleBadgeImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setBUploadError("Vui lòng chọn file ảnh định dạng PNG, WebP hoặc JPG.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setBUploadError("Ảnh quá lớn (>2MB). Vui lòng chọn ảnh nhẹ hơn 2MB nhé.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const SIZE = 128;
        const canvas = document.createElement("canvas");
        canvas.width = SIZE;
        canvas.height = SIZE;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Fit image centered inside 128x128 preserving aspect ratio & transparency
        const scale = Math.min(SIZE / img.width, SIZE / img.height);
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const x = Math.round((SIZE - w) / 2);
        const y = Math.round((SIZE - h) / 2);
        ctx.clearRect(0, 0, SIZE, SIZE);
        ctx.drawImage(img, x, y, w, h);

        const dataUrl = canvas.toDataURL("image/png");
        setBEmoji(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleDeleteCurated = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase
      .from("vivu_curated_trips")
      .delete()
      .eq("id", id);
    if (!error) {
      setCuratedTrips((prev) => prev.filter((c) => c.id !== id));
    }
  };

  const handleCreateBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !bTitle.trim() || !bLocation.trim()) return;

    const kwList = (bKeywords.trim() || bLocation.trim())
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const row: Omit<CustomBadgeRow, "created_at"> = {
      id: `badge-${Date.now()}`,
      emoji: bEmoji.trim() || "🏅",
      title: bTitle.trim(),
      location: bLocation.trim(),
      badge_group: bGroup,
      rarity: bRarity,
      bg: bBg,
      keywords: kwList,
      is_active: true,
    };

    const { error } = await supabase.from("vivu_badges").insert(row);
    if (!error) {
      setCustomBadges((prev) => [
        { ...row, created_at: new Date().toISOString() },
        ...prev,
      ]);
      setBTitle("");
      setBLocation("");
      setBKeywords("");
    }
  };

  const handleToggleBadge = async (row: CustomBadgeRow) => {
    if (!supabase) return;
    const next = !row.is_active;
    const { error } = await supabase
      .from("vivu_badges")
      .update({ is_active: next })
      .eq("id", row.id);
    if (!error) {
      setCustomBadges((prev) =>
        prev.map((b) => (b.id === row.id ? { ...b, is_active: next } : b))
      );
    }
  };

  const handleDeleteBadge = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from("vivu_badges").delete().eq("id", id);
    if (!error) {
      setCustomBadges((prev) => prev.filter((b) => b.id !== id));
    }
  };

  const handleCreateAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase || !adTitle.trim() || !adUrl.trim()) return;

    const row: Omit<AdRow, "created_at"> = {
      id: `ad-${Date.now()}`,
      title: adTitle.trim(),
      subtitle: adSubtitle.trim(),
      cta_label: adCta.trim() || "Xem ưu đãi",
      target_url: adUrl.trim(),
      placement: adPlacement,
      badge: adBadge.trim() || "Tài trợ",
      accent_bg: adBg,
      is_active: true,
      clicks: 0,
    };

    const { error } = await supabase.from("vivu_ads").insert(row);
    if (!error) {
      setAds((prev) => [
        { ...row, created_at: new Date().toISOString() },
        ...prev,
      ]);
      setAdTitle("");
      setAdSubtitle("");
      setAdUrl("https://");
    }
  };

  const handleToggleAd = async (ad: AdRow) => {
    if (!supabase) return;
    const next = !ad.is_active;
    const { error } = await supabase
      .from("vivu_ads")
      .update({ is_active: next })
      .eq("id", ad.id);
    if (!error) {
      setAds((prev) =>
        prev.map((a) => (a.id === ad.id ? { ...a, is_active: next } : a))
      );
    }
  };

  const handleDeleteAd = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from("vivu_ads").delete().eq("id", id);
    if (!error) {
      setAds((prev) => prev.filter((a) => a.id !== id));
    }
  };

  const handleToggleTripVisibility = async (row: TripRow) => {
    if (!supabase) return;
    const nextPublic = !row.is_public;
    const { error } = await supabase
      .from("wandr_trips")
      .update({ is_public: nextPublic })
      .eq("id", row.id);
    if (!error) {
      setTrips((prev) =>
        prev.map((t) =>
          t.id === row.id ? { ...t, is_public: nextPublic } : t
        )
      );
    }
  };

  const handleDeleteTrip = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase.from("wandr_trips").delete().eq("id", id);
    if (!error) {
      setTrips((prev) => prev.filter((t) => t.id !== id));
    }
  };

  const appendAuditLog = useCallback(
    (action: string, target: string) => {
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actor: authorizedEmail || "Admin",
        action,
        target,
        timestamp: new Date().toISOString(),
      };
      setSiteConfig((prev) => {
        const next: SiteConfig = {
          ...prev,
          auditLog: [entry, ...(prev.auditLog || [])].slice(0, 30),
        };
        // Persist audit log asynchronously
        void saveGlobalSiteSettings({
          announcement_text: announcementText,
          announcement_active: announcementActive,
          config: next,
        });
        return next;
      });
    },
    [authorizedEmail, announcementText, announcementActive]
  );

  const handleSaveFullSettings = async () => {
    setSavingAnnouncement(true);
    setSaveSettingsStatus(null);
    try {
      const entry: AuditLogEntry = {
        id: `log-${Date.now()}`,
        actor: authorizedEmail || "Admin",
        action: "Cập nhật Cài đặt Website",
        target: siteConfig.maintenanceMode ? "Bật chế độ Bảo trì" : "Hoạt động bình thường",
        timestamp: new Date().toISOString(),
      };
      const nextConfig: SiteConfig = {
        ...siteConfig,
        auditLog: [entry, ...(siteConfig.auditLog || [])].slice(0, 30),
      };
      setSiteConfig(nextConfig);

      const res = await saveGlobalSiteSettings({
        announcement_text: announcementText.trim(),
        announcement_active: announcementActive,
        config: nextConfig,
      });

      if (res.ok && res.needsConfigColumn) {
        setSaveSettingsStatus({
          type: "warn",
          text: res.error || "Cần chạy thêm 1 dòng SQL cho cột config.",
        });
      } else if (res.ok) {
        setSaveSettingsStatus({
          type: "ok",
          text: "Đã lưu toàn bộ cài đặt website lên Supabase thành công!",
        });
      } else {
        setSaveSettingsStatus({
          type: "error",
          text: res.error || "Không thể lưu cài đặt.",
        });
      }
    } finally {
      setSavingAnnouncement(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    if (!supabase) return;
    const { error } = await supabase
      .from("wandr_reviews")
      .delete()
      .eq("id", id);
    if (!error) {
      setReviews((prev) => prev.filter((r) => r.id !== id));
      appendAuditLog("Xoá bài Review", id);
    }
  };

  // Aggregated real stats
  const summary = useMemo(() => {
    const totalStops = trips.reduce(
      (sum, row) =>
        sum +
        (row.data?.days?.reduce((dSum, d) => dSum + (d.stops?.length || 0), 0) ||
          0),
      0
    );
    const totalBudget = trips.reduce(
      (sum, row) => sum + (row.data?.totalBudget || 0),
      0
    );
    const totalAdClicks = ads.reduce((sum, a) => sum + (a.clicks || 0), 0);
    const destMap: Record<string, number> = {};
    for (const t of trips) {
      const dest = t.destination || "Khác";
      destMap[dest] = (destMap[dest] || 0) + 1;
    }
    const topDestinations = Object.entries(destMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return { totalStops, totalBudget, totalAdClicks, topDestinations };
  }, [trips, ads]);

  const filteredTrips = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return trips;
    return trips.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q)
    );
  }, [trips, searchTerm]);

  // --- AUTH GUARD ---
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4">
        <div className="clean-card rounded-3xl p-8 text-center space-y-3 max-w-sm w-full">
          <Loader2 className="w-8 h-8 animate-spin text-[#5B5CE6] mx-auto" />
          <p className="text-xs font-bold text-zinc-600">
            Đang xác thực quyền Chủ Website...
          </p>
        </div>
      </div>
    );
  }

  if (!authorizedEmail) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4">
        <div className="clean-card rounded-3xl p-7 sm:p-8 space-y-5 max-w-md w-full bg-white shadow-xl">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#EEF2FF] border border-indigo-200 text-[#5B5CE6] flex items-center justify-center mx-auto">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="font-display text-xl font-extrabold text-zinc-900">
              Đăng nhập ViVu Admin Studio
            </h1>
            <p className="text-xs text-zinc-500 leading-relaxed">
              {currentEmail
                ? `Tài khoản ${currentEmail} không có quyền quản trị. Hãy đăng xuất và dùng tài khoản Admin.`
                : "Khu vực dành riêng cho Quản trị viên. Vui lòng đăng nhập bằng tài khoản Admin đã được cấp quyền."}
            </p>
          </div>

          {currentEmail ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleAdminLogout}
                className="tactile-btn w-full py-2.5 px-4 rounded-2xl bg-[#FF6B4A] hover:bg-[#e85a39] text-white text-xs font-bold cursor-pointer"
              >
                Đăng xuất &amp; Đổi tài khoản Admin
              </button>
              <Link
                href="/"
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-2xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-bold transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Quay lại trang chủ ViVu
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                disabled={loginLoading || !isSupabaseConfigured}
                onClick={handleAdminGoogleLogin}
                className="tactile-btn w-full py-2.5 px-4 rounded-2xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span className="text-base">G</span>
                <span>Đăng nhập nhanh bằng Google Admin</span>
              </button>

              <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                <div className="h-px bg-zinc-200 flex-1" />
                <span>hoặc Email &amp; Mật khẩu</span>
                <div className="h-px bg-zinc-200 flex-1" />
              </div>

              <form onSubmit={handleAdminPasswordLogin} className="space-y-2.5">
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email tài khoản Admin..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Mật khẩu..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
                {loginError && (
                  <p className="text-[11px] font-semibold text-red-600">
                    ⚠️ {loginError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={loginLoading || !isSupabaseConfigured}
                  className="tactile-btn w-full py-2.5 px-4 rounded-2xl bg-[#5B5CE6] hover:bg-[#4A4BD4] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {loginLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang đăng nhập...
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5" /> Đăng nhập vào Admin Studio
                    </>
                  )}
                </button>
              </form>

              <div className="text-center pt-1">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-zinc-500 hover:text-zinc-900"
                >
                  <ArrowLeft className="w-3 h-3" /> Quay lại trang chủ ViVu
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 pb-16">
      {/* Top Admin Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-zinc-200/80">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <Link href="/" className="hover:opacity-90 transition-opacity">
              <ViVuLogo size="sm" showTagline={false} />
            </Link>
            <span className="h-5 w-px bg-zinc-200" />
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#5B5CE6] bg-[#EEF2FF] px-3 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin Studio · {authorizedEmail}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                loadAdminData();
                runHealthChecks();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  loadingData || checkingHealth ? "animate-spin" : ""
                }`}
              />
              Làm mới
            </button>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold cursor-pointer transition-colors"
            >
              Đăng xuất
            </button>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Về ViVu
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 pt-6 space-y-6">
        {/* Notice if admin_schema.sql hasn't been executed yet */}
        {missingAdminTables && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
            <div className="font-bold">
              ⚠️ Chưa tạo các bảng Admin mở rộng (`vivu_curated_trips`, `vivu_ads`, `vivu_settings`)
            </div>
            <p>
              Hãy mở Supabase SQL Editor và chạy file{" "}
              <code>wandr/supabase/admin_schema.sql</code> để bật lưu Chuyến đi mẫu Admin, Quảng cáo & Thông báo toàn hệ thống!
            </p>
          </div>
        )}

        {/* Maintenance Mode Active Warning Banner */}
        {siteConfig.maintenanceMode && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-800 font-semibold flex flex-wrap items-center justify-between gap-2">
            <span>
              🚧 Chế độ <strong>Bảo trì (Maintenance Mode)</strong> đang BẬT — người dùng thường tạm thời không thể truy cập trang chủ.
            </span>
            <button
              type="button"
              onClick={() => setActiveSection("settings")}
              className="px-3 py-1 rounded-xl bg-red-600 text-white text-[11px] font-bold cursor-pointer"
            >
              Mở Cài đặt để tắt
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap">
          {[
            { id: "overview", label: "Tổng quan & Hiệu suất", icon: <Gauge className="w-3.5 h-3.5" /> },
            { id: "analytics", label: "Phân tích & Backup", icon: <BarChart3 className="w-3.5 h-3.5" /> },
            { id: "settings", label: "Cài đặt Website", icon: <Settings className="w-3.5 h-3.5" /> },
            { id: "users", label: `Người dùng (${profiles.length})`, icon: <Users className="w-3.5 h-3.5" /> },
            { id: "curated", label: `Trip Admin (${curatedTrips.length})`, icon: <Sparkles className="w-3.5 h-3.5" /> },
            { id: "badges", label: `Huy hiệu (${customBadges.length})`, icon: <Award className="w-3.5 h-3.5" /> },
            { id: "ads", label: `Quảng cáo (${ads.length})`, icon: <Megaphone className="w-3.5 h-3.5" /> },
            { id: "trips", label: `Trip User (${trips.length})`, icon: <MapPin className="w-3.5 h-3.5" /> },
            { id: "reviews", label: `Reviews (${reviews.length})`, icon: <MessageSquare className="w-3.5 h-3.5" /> },
            { id: "seo", label: "SEO & Hạ tầng", icon: <Globe className="w-3.5 h-3.5" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id as AdminSection)}
              className={`shrink-0 px-3.5 py-2 rounded-2xl text-xs font-bold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                activeSection === tab.id
                  ? "bg-zinc-900 text-white border-zinc-900"
                  : "bg-white text-zinc-700 border-zinc-200 hover:border-[#5B5CE6]"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* NEW: ANALYTICS, BACKUP & AUDIT LOG */}
        {activeSection === "analytics" && (
          <AdminAnalyticsPanel
            profiles={profiles}
            trips={trips}
            reviews={reviews}
            curatedTrips={curatedTrips}
            badges={customBadges}
            ads={ads}
            siteConfig={siteConfig}
            onLogAction={appendAuditLog}
          />
        )}

        {/* NEW: WEBSITE SETTINGS, FEATURE FLAGS & MAINTENANCE */}
        {activeSection === "settings" && (
          <AdminSettingsPanel
            announcementText={announcementText}
            announcementActive={announcementActive}
            setAnnouncementText={setAnnouncementText}
            setAnnouncementActive={setAnnouncementActive}
            config={siteConfig}
            setConfig={setSiteConfig}
            saving={savingAnnouncement}
            saveStatus={saveSettingsStatus}
            onSaveAll={handleSaveFullSettings}
          />
        )}

        {/* 1. OVERVIEW, PERFORMANCE & GLOBAL ANNOUNCEMENT */}
        {activeSection === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="clean-card rounded-3xl p-5 space-y-1">
                <div className="text-xs font-bold text-zinc-500 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-[#5B5CE6]" /> Chuyến đi Cloud
                </div>
                <div className="font-display text-3xl font-extrabold text-zinc-900">
                  {trips.length}
                </div>
                <div className="text-[11px] text-zinc-500">
                  {summary.totalStops} điểm dừng · {curatedTrips.length} mẫu Admin
                </div>
              </div>

              <div className="clean-card rounded-3xl p-5 space-y-1">
                <div className="text-xs font-bold text-zinc-500 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-emerald-600" /> Người dùng
                </div>
                <div className="font-display text-3xl font-extrabold text-zinc-900">
                  {profiles.length}
                </div>
                <div className="text-[11px] text-zinc-500">
                  {profiles.filter((p) => p.is_banned).length} tài khoản đang bị khoá
                </div>
              </div>

              <div className="clean-card rounded-3xl p-5 space-y-1">
                <div className="text-xs font-bold text-zinc-500 flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4 text-[#FF6B4A]" /> Lượt click QC
                </div>
                <div className="font-display text-3xl font-extrabold text-[#FF6B4A]">
                  {summary.totalAdClicks}
                </div>
                <div className="text-[11px] text-zinc-500">
                  Từ {ads.filter((a) => a.is_active).length} chiến dịch đang chạy
                </div>
              </div>

              <div className="clean-card rounded-3xl p-5 space-y-1">
                <div className="text-xs font-bold text-zinc-500 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-amber-600" /> Ngân sách quản lý
                </div>
                <div className="font-display text-3xl font-extrabold text-[#5B5CE6]">
                  {formatCompactVND(summary.totalBudget)}
                </div>
                <div className="text-[11px] text-zinc-500">
                  {reviews.length} review cộng đồng
                </div>
              </div>
            </div>

            {/* Global Announcement Bar Editor */}
            <form
              onSubmit={handleSaveAnnouncement}
              className="clean-card rounded-3xl p-5 flex flex-col md:flex-row md:items-center gap-3"
            >
              <div className="flex items-center gap-2 shrink-0 text-xs font-extrabold text-zinc-900">
                <Bell className="w-4 h-4 text-[#FF6B4A]" /> Thông báo toàn web:
              </div>
              <input
                type="text"
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="VD: 🎉 ViVu vừa cập nhật lịch trình Đà Lạt mùa hoa dã quỳ!"
                className="flex-1 px-3.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />
              <label className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-700 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={announcementActive}
                  onChange={(e) => setAnnouncementActive(e.target.checked)}
                  className="accent-[#5B5CE6]"
                />
                Hiển thị
              </label>
              <button
                type="submit"
                disabled={savingAnnouncement}
                className="tactile-btn px-4 py-2 rounded-xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                {savingAnnouncement ? "Đang lưu..." : "Lưu thông báo"}
              </button>
            </form>

            {/* Live API Health + Web Vitals */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 clean-card rounded-3xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-2">
                    <Activity className="w-4 h-4 text-[#5B5CE6]" />
                    Giám sát độ trễ API (Realtime)
                  </h2>
                  <button
                    type="button"
                    disabled={checkingHealth}
                    onClick={runHealthChecks}
                    className="px-3 py-1.5 rounded-xl bg-[#EEF2FF] text-[#5B5CE6] text-xs font-bold hover:bg-[#5B5CE6] hover:text-white transition-colors cursor-pointer"
                  >
                    {checkingHealth ? "Đang đo..." : "Đo lại"}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {healthChecks.map((hc) => (
                    <div
                      key={hc.name}
                      className="p-3.5 rounded-2xl bg-zinc-50/80 border border-zinc-200/70 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {hc.status === "ok" ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-zinc-900">
                            {hc.name}
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {hc.detail}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                          hc.status === "ok"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {hc.latencyMs !== null ? `${hc.latencyMs} ms` : "..."}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 clean-card rounded-3xl p-5 space-y-3.5">
                <h2 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-[#FF6B4A]" />
                  Hiệu suất tải trang (Web Vitals)
                </h2>
                {perfMetrics && (
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                      <div className="text-zinc-500 text-[11px]">TTFB</div>
                      <div className="font-display text-lg font-extrabold text-emerald-600 mt-0.5">
                        {perfMetrics.ttfbMs} ms
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                      <div className="text-zinc-500 text-[11px]">DOM Ready</div>
                      <div className="font-display text-lg font-extrabold text-[#5B5CE6] mt-0.5">
                        {perfMetrics.domReadyMs} ms
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                      <div className="text-zinc-500 text-[11px]">Kết nối</div>
                      <div className="font-bold text-zinc-900 mt-1">
                        {perfMetrics.online ? "🟢 Online" : "🔴 Offline"}
                      </div>
                    </div>
                    <div className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70">
                      <div className="text-zinc-500 text-[11px]">JS Heap RAM</div>
                      <div className="font-display text-lg font-extrabold text-zinc-900 mt-0.5">
                        {perfMetrics.memoryMb !== null
                          ? `${perfMetrics.memoryMb} MB`
                          : "N/A"}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 2. USER MODERATION & PER-USER STATISTICS */}
        {activeSection === "users" && (
          <AdminUsersPanel
            profiles={profiles}
            trips={trips}
            reviews={reviews}
            onChangeRole={handleChangeUserRole}
            onToggleBan={handleToggleBanUser}
          />
        )}

        {/* 3. CURATED OFFICIAL TRIPS BY ADMIN */}
        {activeSection === "curated" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreateCuratedTrip}
              className="lg:col-span-5 clean-card rounded-3xl p-5 space-y-3 h-fit"
            >
              <h2 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#5B5CE6]" />
                Đăng Chuyến đi Admin soạn sẵn
              </h2>
              <p className="text-xs text-zinc-500">
                Sẽ hiển thị nổi bật với huy hiệu <strong>Chính thức từ ViVu</strong> ở mục Cộng đồng để người dùng bấm Clone ngay.
              </p>

              <input
                type="text"
                required
                value={cTitle}
                onChange={(e) => setCTitle(e.target.value)}
                placeholder="Tiêu đề (vd: Đà Lạt Mùa Dã Quỳ 3N2Đ)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  value={cDest}
                  onChange={(e) => setCDest(e.target.value)}
                  placeholder="Điểm đến"
                  className="col-span-2 px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                />
                <input
                  type="text"
                  value={cEmoji}
                  onChange={(e) => setCEmoji(e.target.value)}
                  placeholder="Emoji"
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-center"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={cCountry}
                  onChange={(e) => setCCountry(e.target.value)}
                  placeholder="Quốc gia"
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={cDays}
                  onChange={(e) => setCDays(Number(e.target.value))}
                  placeholder="Ngày"
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-center font-bold"
                />
                <input
                  type="number"
                  min={1}
                  value={cBudgetMillion}
                  onChange={(e) => setCBudgetMillion(Number(e.target.value))}
                  placeholder="Triệu đ"
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-center font-bold"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-zinc-600 mb-1">
                  Các điểm dừng nổi bật (cách nhau bằng dấu phẩy)
                </label>
                <textarea
                  rows={3}
                  value={cStopsInput}
                  onChange={(e) => setCStopsInput(e.target.value)}
                  placeholder="Hồ Xuân Hương, Quán Cafe A, Chợ Đêm..."
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
              </div>

              <button
                type="submit"
                className="tactile-btn w-full py-2.5 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Đăng chuyến đi chính thức
              </button>
            </form>

            <div className="lg:col-span-7 clean-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-base font-extrabold text-zinc-900">
                Danh sách Trip Admin đã đăng ({curatedTrips.length})
              </h2>
              {curatedTrips.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center">
                  Chưa có chuyến đi chính thức nào. Soạn ở form bên trái để xuất bản lên ViVu!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {curatedTrips.map((row) => (
                    <div
                      key={row.id}
                      className="p-4 rounded-2xl bg-zinc-50/80 border border-zinc-200/70 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-zinc-900 truncate">
                          {row.emoji} {row.title}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          {row.destination} · {row.days_count} ngày ·{" "}
                          {formatCompactVND(row.budget)} · {row.clones} lượt Clone
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleCurated(row)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                            row.is_active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-zinc-200 text-zinc-600"
                          }`}
                        >
                          {row.is_active ? "Đang hiện" : "Đang ẩn"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCurated(row.id)}
                          className="p-1.5 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3B. BADGES MANAGEMENT */}
        {activeSection === "badges" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreateBadge}
              className="lg:col-span-5 clean-card rounded-3xl p-5 space-y-3 h-fit"
            >
              <h2 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[#5B5CE6]" />
                Tạo Huy hiệu Tỉnh thành / Địa danh mới
              </h2>
              <p className="text-xs text-zinc-500">
                Người dùng đăng <strong>1 bài review</strong> có địa danh khớp từ khoá sẽ tự động mở khoá huy hiệu này!
              </p>

              <div className="flex items-center gap-2.5">
                <div className="w-12 h-12 rounded-2xl bg-[#EEF2FF] border border-indigo-200 flex items-center justify-center shrink-0">
                  <BadgeIcon
                    icon={bEmoji}
                    alt={bTitle || "Badge preview"}
                    imgClassName="w-9 h-9 rounded-xl object-contain"
                    emojiClassName="text-2xl"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={bTitle}
                  onChange={(e) => setBTitle(e.target.value)}
                  placeholder="Tên huy hiệu (vd: Chinh Phục Cà Mau)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
              </div>

              {/* Icon Picker: 48+ Preset Icons OR Upload Custom Badge Image */}
              <div className="p-3 rounded-2xl bg-zinc-50/90 border border-zinc-200/80 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-zinc-700">
                    Biểu tượng Huy hiệu
                  </span>
                  <div className="inline-flex p-0.5 rounded-xl bg-white border border-zinc-200 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => setBIconMode("preset")}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                        bIconMode === "preset"
                          ? "bg-zinc-900 text-white"
                          : "text-zinc-600 hover:text-zinc-900"
                      }`}
                    >
                      ✨ Chọn Icon ({BADGE_ICON_PRESETS.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBIconMode("upload")}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                        bIconMode === "upload"
                          ? "bg-[#5B5CE6] text-white"
                          : "text-zinc-600 hover:text-zinc-900"
                      }`}
                    >
                      🖼️ Úp ảnh riêng
                    </button>
                  </div>
                </div>

                {bIconMode === "preset" ? (
                  <div className="grid grid-cols-8 gap-1 max-h-36 overflow-y-auto pr-0.5">
                    {BADGE_ICON_PRESETS.map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => {
                          setBEmoji(ic);
                          setBUploadError(null);
                        }}
                        className={`h-8 rounded-lg text-lg flex items-center justify-center cursor-pointer transition-all ${
                          bEmoji === ic
                            ? "bg-[#5B5CE6] ring-2 ring-indigo-300 scale-105"
                            : "bg-white hover:bg-[#EEF2FF] border border-zinc-200/60"
                        }`}
                      >
                        {ic}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <label className="flex-1 py-2.5 px-3 rounded-xl bg-white hover:bg-[#EEF2FF] border border-dashed border-indigo-300 text-[#5B5CE6] text-xs font-bold text-center cursor-pointer transition-colors">
                        {isImageBadgeIcon(bEmoji)
                          ? "Đổi ảnh huy hiệu khác..."
                          : "📤 Chọn ảnh huy hiệu từ máy..."}
                        <input
                          type="file"
                          accept="image/png,image/webp,image/jpeg"
                          onChange={handleBadgeImageUpload}
                          className="hidden"
                        />
                      </label>
                      {isImageBadgeIcon(bEmoji) && (
                        <button
                          type="button"
                          onClick={() => setBEmoji("🏅")}
                          className="px-2.5 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-[11px] font-bold cursor-pointer shrink-0"
                        >
                          Xoá ảnh
                        </button>
                      )}
                    </div>
                    {bUploadError && (
                      <p className="text-[11px] font-semibold text-red-600">
                        ⚠️ {bUploadError}
                      </p>
                    )}
                    <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-100 text-[11px] text-indigo-900 space-y-0.5">
                      <div className="font-bold">📐 Yêu cầu kích thước ảnh huy hiệu:</div>
                      <div>
                        • Tỷ lệ chuẩn: <strong>Vuông 1:1</strong> (khuyến nghị{" "}
                        <strong>256×256px</strong> hoặc <strong>512×512px</strong>)
                      </div>
                      <div>
                        • Định dạng: <strong>PNG nền trong suốt</strong>, WebP hoặc JPG · Tối đa{" "}
                        <strong>2MB</strong> (tự nén nét về 128×128px)
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <CitySearchSelect
                value={bLocation}
                onChange={(city) => {
                  setBLocation(city);
                  if (!bKeywords) setBKeywords(city.split("(")[0].trim());
                }}
                placeholder="Chọn tỉnh thành / địa danh..."
              />

              <input
                type="text"
                value={bKeywords}
                onChange={(e) => setBKeywords(e.target.value)}
                placeholder="Từ khoá nhận diện trong Review (cách nhau dấu phẩy, vd: ca mau, dat mui)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={bGroup}
                  onChange={(e) =>
                    setBGroup(e.target.value as "vietnam" | "world")
                  }
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
                >
                  <option value="vietnam">🇻🇳 Việt Nam</option>
                  <option value="world">🌍 Quốc tế</option>
                </select>
                <select
                  value={bRarity}
                  onChange={(e) =>
                    setBRarity(
                      e.target.value as "Phổ thông" | "Hiếm" | "Cực hiếm"
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
                >
                  <option value="Phổ thông">Phổ thông</option>
                  <option value="Hiếm">Hiếm</option>
                  <option value="Cực hiếm">Cực hiếm</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  { label: "Lavender", cls: "bg-[#EEF2FF] border-indigo-200" },
                  { label: "Mint", cls: "bg-[#ECFDF5] border-emerald-200" },
                  { label: "Đào", cls: "bg-[#FFF4EE] border-orange-200" },
                  { label: "Vàng", cls: "bg-[#FEFCE8] border-amber-200" },
                  { label: "Hồng", cls: "bg-[#FDF2F8] border-pink-200" },
                ].map((c) => (
                  <button
                    key={c.label}
                    type="button"
                    onClick={() => setBBg(c.cls)}
                    className={`px-2.5 py-1 rounded-lg border font-bold cursor-pointer ${c.cls} ${
                      bBg === c.cls ? "ring-2 ring-zinc-900" : ""
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="tactile-btn w-full py-2.5 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Phát hành Huy hiệu mới
              </button>
            </form>

            <div className="lg:col-span-7 clean-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-base font-extrabold text-zinc-900">
                Huy hiệu Admin đã tạo thêm ({customBadges.length})
              </h2>
              {customBadges.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center">
                  Chưa có huy hiệu tuỳ chỉnh nào (hệ thống đang có sẵn 24 huy hiệu mặc định). Tạo thêm huy hiệu mới ở bên trái!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {customBadges.map((b) => (
                    <div
                      key={b.id}
                      className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${b.bg}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BadgeIcon
                          icon={b.emoji}
                          alt={b.title}
                          imgClassName="w-9 h-9 rounded-xl object-contain shrink-0"
                          emojiClassName="text-2xl shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-zinc-900 truncate">
                            {b.title}{" "}
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/80 text-zinc-700">
                              {b.rarity}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-600 truncate">
                            {b.location} · Từ khoá: {(b.keywords || []).join(", ")}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleBadge(b)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                            b.is_active
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-zinc-600 border border-zinc-200"
                          }`}
                        >
                          {b.is_active ? "Đang bật" : "Đang ẩn"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteBadge(b.id)}
                          className="p-1.5 rounded-xl bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 4. ADS & SPONSORED PARTNERS */}
        {activeSection === "ads" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleCreateAd}
              className="lg:col-span-5 clean-card rounded-3xl p-5 space-y-3 h-fit"
            >
              <h2 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-[#FF6B4A]" />
                Tạo Quảng cáo / Đối tác tài trợ
              </h2>
              <p className="text-xs text-zinc-500">
                Hiển thị đẹp mắt kèm nhãn tài trợ rõ ràng và tự đếm lượt click thực tế.
              </p>

              <input
                type="text"
                required
                value={adTitle}
                onChange={(e) => setAdTitle(e.target.value)}
                placeholder="Tiêu đề QC (vd: Giảm 20% Homestay Gỗ Thông Đà Lạt)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#FF6B4A]"
              />
              <input
                type="text"
                required
                value={adSubtitle}
                onChange={(e) => setAdSubtitle(e.target.value)}
                placeholder="Mô tả ngắn ưu đãi hoặc quán địa phương..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#FF6B4A]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={adCta}
                  onChange={(e) => setAdCta(e.target.value)}
                  placeholder="Chữ trên nút CTA"
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                />
                <input
                  type="text"
                  value={adBadge}
                  onChange={(e) => setAdBadge(e.target.value)}
                  placeholder="Nhãn (Tài trợ)"
                  className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                />
              </div>
              <input
                type="url"
                required
                value={adUrl}
                onChange={(e) => setAdUrl(e.target.value)}
                placeholder="Link đích (https://...)"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
              />
              <select
                value={adPlacement}
                onChange={(e) => setAdPlacement(e.target.value as AdPlacement)}
                className="w-full px-3 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs font-semibold"
              >
                <option value="home_banner">Vị trí: Banner Trang chủ (Khám phá)</option>
                <option value="planner_card">Vị trí: Trong Tab Lịch trình</option>
                <option value="community_banner">Vị trí: Trong Tab Cộng đồng</option>
              </select>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-zinc-500">Màu nền:</span>
                {AD_BG_PRESETS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setAdBg(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      adBg === c.hex ? "border-zinc-900 scale-110" : "border-zinc-300"
                    }`}
                    title={c.label}
                  />
                ))}
              </div>

              <button
                type="submit"
                className="tactile-btn w-full py-2.5 rounded-2xl bg-[#FF6B4A] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Phát hành Quảng cáo ngay
              </button>
            </form>

            <div className="lg:col-span-7 clean-card rounded-3xl p-5 space-y-3">
              <h2 className="font-display text-base font-extrabold text-zinc-900">
                Chiến dịch Quảng cáo ({ads.length}) · Tổng {summary.totalAdClicks} clicks
              </h2>
              {ads.length === 0 ? (
                <p className="text-xs text-zinc-500 py-8 text-center">
                  Chưa có chiến dịch quảng cáo nào. Tạo ở khung bên trái để gắn lên web!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {ads.map((ad) => (
                    <div
                      key={ad.id}
                      style={{ backgroundColor: ad.accent_bg || "#FFF4EE" }}
                      className="p-4 rounded-2xl border border-zinc-200/80 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[10px] font-extrabold uppercase text-zinc-600">
                          {ad.badge} · Vị trí: {ad.placement} · 👆 {ad.clicks} clicks
                        </div>
                        <div className="text-sm font-bold text-zinc-900 truncate">
                          {ad.title}
                        </div>
                        <div className="text-xs text-zinc-600 truncate">
                          {ad.subtitle}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleAd(ad)}
                          className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                            ad.is_active
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-zinc-600 border border-zinc-200"
                          }`}
                        >
                          {ad.is_active ? "Đang chạy" : "Tạm tắt"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAd(ad.id)}
                          className="p-1.5 rounded-xl bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. USER TRIPS MANAGEMENT */}
        {activeSection === "trips" && (
          <div className="clean-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-base font-extrabold text-zinc-900">
                Chuyến đi của người dùng ({filteredTrips.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Lọc theo tên hoặc điểm đến..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
              </div>
            </div>

            {filteredTrips.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                Chưa có chuyến đi nào.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2.5 pr-4 font-bold">Tên chuyến đi</th>
                      <th className="py-2.5 px-3 font-bold">Điểm đến</th>
                      <th className="py-2.5 px-3 font-bold">Trạng thái</th>
                      <th className="py-2.5 pl-3 font-bold text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {filteredTrips.map((row) => (
                      <tr key={row.id} className="hover:bg-zinc-50/70">
                        <td className="py-3 pr-4 font-bold text-zinc-900">
                          {row.title}
                        </td>
                        <td className="py-3 px-3 text-zinc-600">
                          {row.destination}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              row.is_public
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-zinc-100 text-zinc-600"
                            }`}
                          >
                            {row.is_public ? "Công khai" : "Riêng tư"}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleTripVisibility(row)}
                              className="p-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                            >
                              {row.is_public ? (
                                <EyeOff className="w-3.5 h-3.5" />
                              ) : (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTrip(row.id)}
                              className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 6. REVIEWS MODERATION */}
        {activeSection === "reviews" && (
          <div className="clean-card rounded-3xl p-5 space-y-4">
            <h2 className="font-display text-base font-extrabold text-zinc-900">
              Kiểm duyệt Review ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                Chưa có review nào.
              </p>
            ) : (
              <div className="space-y-2.5">
                {reviews.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 rounded-2xl bg-zinc-50/80 border border-zinc-200/70 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="text-xs font-bold text-zinc-900">
                        {r.place_name} ·{" "}
                        <span className="text-zinc-500 font-medium">
                          {r.destination}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-700">{r.data?.comment}</p>
                      <div className="text-[11px] text-zinc-500">
                        Bởi {r.data?.authorName || "Ẩn danh"} · ❤️ {r.likes}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteReview(r.id)}
                      className="shrink-0 px-3 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Xoá
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 7. SEO & INFRASTRUCTURE */}
        {activeSection === "seo" && (
          <div className="clean-card rounded-3xl p-5 space-y-3.5">
            <h2 className="font-display text-base font-extrabold text-zinc-900">
              Checklist SEO & Bảo mật ViVu
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
              {[
                { label: "Meta Title, Description, OpenGraph & JSON-LD", ok: true },
                { label: "Khoá /admin chỉ cho email Chủ Website", ok: true },
                { label: "Sitemap tự động (/sitemap.xml)", ok: true, href: "/sitemap.xml" },
                { label: "Robots.txt chặn bot index /admin (/robots.txt)", ok: true, href: "/robots.txt" },
                { label: "PWA Manifest (/manifest.webmanifest)", ok: true, href: "/manifest.webmanifest" },
                { label: "Logo SVG & Favicon (/icon.svg)", ok: true, href: "/icon.svg" },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70 flex items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-2 font-semibold text-zinc-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    {item.label}
                  </span>
                  {item.href && (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#5B5CE6] font-bold inline-flex items-center gap-1 shrink-0 hover:underline"
                    >
                      Mở <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
