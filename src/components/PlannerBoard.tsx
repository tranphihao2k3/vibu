"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Reorder, motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Clock,
  ExternalLink,
  Globe,
  GripVertical,
  Info,
  Link2,
  Loader2,
  MapPin,
  Navigation,
  Plus,
  Search,
  Star,
  Trash2,
  Wand2,
  X,
} from "lucide-react";
import { PlaceCandidate, RouteMode, Stop, Trip } from "@/types/wandr";
import ConfettiBurst from "@/components/ConfettiBurst";
import {
  analyzeTripAlerts,
  estimateTravelMin,
  formatCompactVND,
  getDayTotalDistance,
  getDistanceKm,
  optimizeDayStops,
} from "@/lib/routeUtils";

interface PlannerBoardProps {
  trip: Trip;
  selectedDayIdx: number;
  onSelectDay: (idx: number) => void;
  onUpdateTrip: (next: Trip) => void;
}

const ROUTE_MODES: { id: RouteMode; label: string }[] = [
  { id: "save_time", label: "Tiết kiệm giờ" },
  { id: "less_travel", label: "Ít di chuyển" },
  { id: "save_money", label: "Tiết kiệm tiền" },
  { id: "popular", label: "Điểm nổi bật" },
];

export default function PlannerBoard({
  trip,
  selectedDayIdx,
  onSelectDay,
  onUpdateTrip,
}: PlannerBoardProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [justOptimized, setJustOptimized] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);
  const [liveResults, setLiveResults] = useState<PlaceCandidate[]>([]);
  const [isSearchingLive, setIsSearchingLive] = useState(false);
  const [isResolvingLink, setIsResolvingLink] = useState(false);
  const [customLinkName, setCustomLinkName] = useState("");
  const [resolvedLinkPreview, setResolvedLinkPreview] = useState<{
    name: string;
    address?: string | null;
    lat: number | null;
    lng: number | null;
  } | null>(null);

  const currentDay = trip.days[selectedDayIdx] || trip.days[0];
  const alerts = useMemo(() => analyzeTripAlerts(trip.days), [trip.days]);
  const dayTotalKm = useMemo(
    () => (currentDay ? getDayTotalDistance(currentDay.stops) : 0),
    [currentDay]
  );

  const isMapsLink =
    searchQuery.includes("maps.google") ||
    searchQuery.includes("google.com/maps") ||
    searchQuery.includes("google.com.vn/maps") ||
    searchQuery.includes("goo.gl/maps") ||
    searchQuery.includes("maps.app.goo.gl");

  // Auto-resolve Google Maps link immediately upon pasting to preview real place name & coords
  useEffect(() => {
    if (!isMapsLink) {
      setResolvedLinkPreview(null);
      setCustomLinkName("");
      return;
    }

    const rawLink = searchQuery.trim();
    const controller = new AbortController();
    setIsResolvingLink(true);

    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/places/resolve-gmaps?url=${encodeURIComponent(rawLink)}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setResolvedLinkPreview({
            name: data.name || "Điểm từ Google Maps",
            address: data.address || null,
            lat: typeof data.lat === "number" ? data.lat : null,
            lng: typeof data.lng === "number" ? data.lng : null,
          });
          if (data.name && data.name !== "Điểm từ Google Maps") {
            setCustomLinkName(data.name);
          }
        }
      } catch {
        // Ignore aborted or failed fetches
      } finally {
        setIsResolvingLink(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isMapsLink]);

  // Debounced live search via OpenStreetMap Nominatim API
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2 || isMapsLink) {
      setLiveResults([]);
      setIsSearchingLive(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingLive(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/places/search?q=${encodeURIComponent(q)}&lat=${trip.lat}&lng=${trip.lng}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = await res.json();
          setLiveResults(Array.isArray(data.results) ? data.results : []);
        }
      } catch {
        // Ignore aborted or failed fetches
      } finally {
        setIsSearchingLive(false);
      }
    }, 420);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, isMapsLink, trip.lat, trip.lng]);

  const filteredPlaces = useMemo(() => {
    return liveResults;
  }, [liveResults]);

  const updateCurrentDayStops = (newStops: Stop[]) => {
    const nextDays = trip.days.map((d, idx) =>
      idx === selectedDayIdx ? { ...d, stops: newStops } : d
    );
    onUpdateTrip({ ...trip, days: nextDays });
  };

  const handleAddPlace = (place: PlaceCandidate) => {
    if (!currentDay) return;
    const newStop: Stop = {
      ...place,
      stopId: `stop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      startTime:
        currentDay.stops.length === 0
          ? "09:00"
          : `${Math.min(21, 9 + currentDay.stops.length * 2)
              .toString()
              .padStart(2, "0")}:00`,
    };
    updateCurrentDayStops([...currentDay.stops, newStop]);
    setSearchQuery("");
  };

  const handleImportMapsLink = async () => {
    const rawLink = searchQuery.trim();
    if (!rawLink) return;

    let resolvedName =
      customLinkName.trim() ||
      resolvedLinkPreview?.name ||
      "Điểm từ Google Maps";
    let resolvedAddress =
      resolvedLinkPreview?.address || rawLink.slice(0, 70);
    let lat =
      resolvedLinkPreview?.lat ?? trip.lat + (Math.random() - 0.5) * 0.02;
    let lng =
      resolvedLinkPreview?.lng ?? trip.lng + (Math.random() - 0.5) * 0.02;

    if (!resolvedLinkPreview) {
      setIsResolvingLink(true);
      try {
        const res = await fetch(
          `/api/places/resolve-gmaps?url=${encodeURIComponent(rawLink)}`
        );
        if (res.ok) {
          const data = await res.json();
          if (!customLinkName.trim() && data.name) resolvedName = data.name;
          if (data.address) resolvedAddress = data.address;
          if (typeof data.lat === "number" && typeof data.lng === "number") {
            lat = data.lat;
            lng = data.lng;
          }
        }
      } catch {
        // Ignore fallback
      } finally {
        setIsResolvingLink(false);
      }
    }

    const customPlace: PlaceCandidate = {
      id: `gmap-${Date.now()}`,
      placeId: `gmap_${Date.now()}`,
      name: resolvedName,
      category: "sightseeing",
      address: resolvedAddress,
      lat,
      lng,
      openHours: "08:00 - 21:00",
      estimatedCost: 80000,
      durationMin: 75,
      ratingGoogle: 4.5,
      ratingWandr: 4.6,
      vibeScore: 4.6,
      tags: ["Google Maps"],
      emoji: "📍",
    };
    handleAddPlace(customPlace);
    setCustomLinkName("");
    setResolvedLinkPreview(null);
  };

  const handlePasteMapsLink = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        setSearchQuery(text.trim());
      }
    } catch {
      // Clipboard permission denied; user can paste manually with Ctrl+V
    }
  };

  const handleToggleDone = (stopId: string) => {
    if (!currentDay) return;
    const target = currentDay.stops.find((s) => s.stopId === stopId);
    if (target && !target.done) {
      setConfettiKey((k) => k + 1);
    }
    updateCurrentDayStops(
      currentDay.stops.map((s) =>
        s.stopId === stopId ? { ...s, done: !s.done } : s
      )
    );
  };

  const handleRemoveStop = (stopId: string) => {
    if (!currentDay) return;
    updateCurrentDayStops(currentDay.stops.filter((s) => s.stopId !== stopId));
  };

  const handleAddDay = () => {
    const nextNum = trip.days.length + 1;
    const dayColors = ["#0284c7", "#ea580c", "#059669", "#7c3aed", "#d97706"];
    const lastDay = trip.days[trip.days.length - 1];
    const nextDateObj = lastDay ? new Date(lastDay.date) : new Date();
    nextDateObj.setDate(nextDateObj.getDate() + 1);
    const newDay = {
      id: `day-${Date.now()}`,
      dayNumber: nextNum,
      date: nextDateObj.toISOString().slice(0, 10),
      weekday: nextDateObj.getDay(),
      title: `Ngày ${nextNum} khám phá ${trip.destination}`,
      color: dayColors[(nextNum - 1) % dayColors.length],
      stops: [],
    };
    onUpdateTrip({ ...trip, days: [...trip.days, newDay] });
    onSelectDay(trip.days.length);
  };

  const handleRemoveDay = (dayIdx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (trip.days.length <= 1) return;
    const remaining = trip.days
      .filter((_, idx) => idx !== dayIdx)
      .map((d, idx) => ({
        ...d,
        dayNumber: idx + 1,
      }));
    onUpdateTrip({ ...trip, days: remaining });
    if (selectedDayIdx >= remaining.length) {
      onSelectDay(Math.max(0, remaining.length - 1));
    } else if (dayIdx < selectedDayIdx) {
      onSelectDay(selectedDayIdx - 1);
    }
  };

  const handleChangeStopTime = (stopId: string, nextTime: string) => {
    if (!currentDay) return;
    updateCurrentDayStops(
      currentDay.stops.map((s) =>
        s.stopId === stopId ? { ...s, startTime: nextTime } : s
      )
    );
  };

  const handleOptimize = () => {
    if (!currentDay || currentDay.stops.length < 2) return;
    const optimized = optimizeDayStops(currentDay.stops, trip.routeMode);
    updateCurrentDayStops(optimized);
    setJustOptimized(true);
    setConfettiKey((k) => k + 1);
    setTimeout(() => setJustOptimized(false), 1800);
  };

  return (
    <div className="space-y-5">
      <ConfettiBurst triggerKey={confettiKey} />
      {/* Smart Alerts — Color used purposefully for real warnings */}
      {alerts.length > 0 && (
        <div className="clean-card rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-slate-800 text-xs font-bold">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Gợi ý & Cảnh báo lịch trình ({alerts.length})
          </div>
          <div className="space-y-1.5">
            {alerts.map((al) => (
              <div
                key={al.id}
                className={`text-xs px-3 py-2 rounded-xl flex items-start gap-2 border ${
                  al.type === "danger"
                    ? "bg-red-50 text-red-800 border-red-200"
                    : al.type === "warning"
                    ? "bg-amber-50 text-amber-900 border-amber-200"
                    : "bg-sky-50 text-sky-900 border-sky-200"
                }`}
              >
                {al.type === "danger" ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                ) : al.type === "warning" ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#0284c7] shrink-0 mt-0.5" />
                )}
                <span>{al.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Day Selector Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {trip.days.map((day, idx) => {
          const active = idx === selectedDayIdx;
          return (
            <div
              key={day.id}
              onClick={() => onSelectDay(idx)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") onSelectDay(idx);
              }}
              className={`shrink-0 pl-3.5 pr-2.5 py-2 rounded-xl text-xs font-semibold transition-colors border cursor-pointer flex items-center gap-2 ${
                active
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-200 hover:border-slate-400"
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: day.color }}
              />
              <span>Ngày {day.dayNumber}</span>
              <span className={active ? "text-slate-300" : "text-slate-400"}>
                ({day.stops.length})
              </span>
              {trip.days.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => handleRemoveDay(idx, e)}
                  title={`Xoá Ngày ${day.dayNumber}`}
                  className={`p-0.5 rounded-full transition-colors cursor-pointer ${
                    active
                      ? "text-slate-300 hover:text-white hover:bg-white/15"
                      : "text-slate-400 hover:text-red-600 hover:bg-red-50"
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={handleAddDay}
          className="shrink-0 px-3 py-2 rounded-xl text-xs font-bold border border-dashed border-slate-300 hover:border-[#5B5CE6] text-slate-600 hover:text-[#5B5CE6] bg-white/70 inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Plus className="w-3.5 h-3.5" /> Thêm ngày
        </button>
      </div>

      {/* Route Mode & Optimize Bar */}
      <div className="clean-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Chế độ tối ưu lộ trình
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ROUTE_MODES.map((m) => {
              const active = trip.routeMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateTrip({ ...trip, routeMode: m.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                    active
                      ? "bg-sky-50 text-[#0284c7] border-sky-300"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={handleOptimize}
          className="tactile-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#5B5CE6] hover:bg-[#4F46E5] text-white text-xs font-bold cursor-pointer shrink-0"
        >
          <Wand2 className="w-4 h-4" />
          {justOptimized ? "Đã tối ưu siêu mượt! ✨" : "Tối ưu lộ trình"}
        </button>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Timeline Column */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between px-0.5">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Ngày {currentDay?.dayNumber}: {currentDay?.title}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kéo biểu tượng để sắp xếp lại thứ tự · Tổng quãng đường:{" "}
                <strong className="text-slate-900">{dayTotalKm} km</strong>
              </p>
            </div>
          </div>

          {currentDay && currentDay.stops.length === 0 ? (
            <div className="clean-card rounded-2xl p-8 text-center space-y-1.5 border-dashed">
              <p className="text-sm font-bold text-slate-800">
                Chưa có địa điểm nào cho Ngày {currentDay.dayNumber}
              </p>
              <p className="text-xs text-slate-500">
                Tìm quán cafe, quán ăn hoặc dán link Google Maps ở khung bên phải để thêm vào lịch.
              </p>
            </div>
          ) : (
            <Reorder.Group
              axis="y"
              values={currentDay.stops}
              onReorder={updateCurrentDayStops}
              className="space-y-2.5"
            >
              <AnimatePresence initial={false}>
                {currentDay.stops.map((stop, index) => {
                  const nextStop = currentDay.stops[index + 1];
                  const distToNext = nextStop
                    ? getDistanceKm(stop.lat, stop.lng, nextStop.lat, nextStop.lng)
                    : null;
                  const minsToNext =
                    distToNext !== null ? estimateTravelMin(distToNext) : null;
                  const isClosedToday =
                    stop.closedDay !== undefined &&
                    stop.closedDay === currentDay.weekday;

                  return (
                    <Reorder.Item
                      key={stop.stopId}
                      value={stop}
                      className="list-none"
                    >
                      <motion.div
                        layout
                        className={`rounded-2xl p-4 transition-colors border bg-white ${
                          stop.done
                            ? "border-slate-200 bg-slate-50/70 opacity-75"
                            : isClosedToday
                            ? "border-red-300 bg-red-50/30"
                            : "border-slate-200 hover:border-slate-300 shadow-xs"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          {/* Drag Handle + Colored Day Index */}
                          <div className="flex flex-col items-center gap-1 pt-0.5 cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-700">
                            <span
                              className="w-6 h-6 rounded-full text-[11px] font-bold text-white flex items-center justify-center"
                              style={{ backgroundColor: currentDay.color }}
                            >
                              {index + 1}
                            </span>
                            <GripVertical className="w-4 h-4" />
                          </div>

                          {/* Stop Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <h4
                                className={`font-bold text-sm truncate ${
                                  stop.done
                                    ? "line-through text-slate-400"
                                    : "text-slate-900"
                                }`}
                              >
                                {stop.name}
                              </h4>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleToggleDone(stop.stopId)}
                                  title="Đánh dấu đã đi"
                                  className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                                    stop.done
                                      ? "text-emerald-600 bg-emerald-50"
                                      : "text-slate-400 hover:text-emerald-600 hover:bg-slate-100"
                                  }`}
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveStop(stop.stopId)}
                                  title="Xoá điểm này"
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                              {stop.address}
                            </p>

                            {/* Clean Neutral Metadata Chips */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px]">
                              <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
                                <Clock className="w-3 h-3 text-slate-500" />
                                <input
                                  type="time"
                                  value={stop.startTime}
                                  onChange={(e) =>
                                    handleChangeStopTime(stop.stopId, e.target.value)
                                  }
                                  className="bg-transparent text-[11px] font-semibold text-slate-800 focus:outline-none cursor-pointer"
                                />
                                · {stop.durationMin}p
                              </label>
                              <span className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
                                {stop.estimatedCost === 0
                                  ? "Miễn phí"
                                  : formatCompactVND(stop.estimatedCost)}
                              </span>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
                                <Star className="w-3 h-3 text-amber-500 fill-amber-500" />
                                GG {stop.ratingGoogle} · ViVu {stop.ratingWandr}
                              </span>
                              <span className="px-2.5 py-1 rounded-md bg-sky-50 text-[#0284c7] font-semibold">
                                Sống ảo {stop.vibeScore}/5
                              </span>
                            </div>

                            {isClosedToday && (
                              <div className="mt-2 text-xs font-semibold text-red-700 flex items-center gap-1">
                                <AlertCircle className="w-3.5 h-3.5" />
                                Địa điểm này đóng cửa vào ngày bạn chọn
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>

                      {/* Travel connector */}
                      {distToNext !== null && minsToNext !== null && (
                        <div className="flex items-center gap-2 pl-7 py-1.5 text-[11px] text-slate-500">
                          <div className="w-px h-4 bg-slate-300 ml-2.5" />
                          <Navigation className="w-3 h-3 text-slate-400" />
                          <span>
                            Di chuyển <strong className="text-slate-700">{distToNext} km</strong> (~{minsToNext} phút)
                          </span>
                        </div>
                      )}
                    </Reorder.Item>
                  );
                })}
              </AnimatePresence>
            </Reorder.Group>
          )}
        </div>

        {/* Search & Add Place Column */}
        <div className="lg:col-span-5">
          <div className="clean-card rounded-2xl p-4 space-y-3 sticky top-20">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-slate-900">
                Thêm địa điểm vào Ngày {currentDay?.dayNumber}
              </h4>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#0284c7] font-medium">
                <Globe className="w-3 h-3" /> Tìm bản đồ thật
              </span>
            </div>

            <div className="relative">
              {isSearchingLive ? (
                <Loader2 className="w-4 h-4 text-[#0284c7] animate-spin absolute left-3 top-1/2 -translate-y-1/2" />
              ) : (
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              )}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Gõ tên quán, địa danh bất kỳ (VN & thế giới)..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-[#0284c7]"
              />
            </div>

            {isMapsLink && (
              <div className="p-3 rounded-2xl bg-sky-50 border border-sky-200 space-y-2">
                <div className="text-[11px] font-bold text-[#0284c7] flex items-center justify-between gap-1.5">
                  <span className="flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" />
                    {isResolvingLink
                      ? "Đang đọc tên & toạ độ từ Google Maps..."
                      : resolvedLinkPreview
                      ? `✅ Đã nhận diện: ${resolvedLinkPreview.name}`
                      : "Đã nhận diện link Google Maps!"}
                  </span>
                </div>
                {resolvedLinkPreview?.address && (
                  <p className="text-[11px] text-slate-600 truncate">
                    📍 {resolvedLinkPreview.address}
                  </p>
                )}
                <input
                  type="text"
                  value={customLinkName}
                  onChange={(e) => setCustomLinkName(e.target.value)}
                  placeholder="Tên địa điểm (tự điền từ Google Maps, có thể sửa lại)..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-sky-200 text-xs font-semibold text-slate-900 focus:outline-none focus:border-[#5B5CE6]"
                />
                <button
                  type="button"
                  disabled={isResolvingLink}
                  onClick={handleImportMapsLink}
                  className="tactile-btn w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  {isResolvingLink ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Đang lấy tên &amp; toạ độ...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Thêm &ldquo;{customLinkName || resolvedLinkPreview?.name || "điểm này"}&rdquo; vào Ngày {currentDay?.dayNumber}
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Quick action bar: Open Google Maps to copy link + Paste link */}
            <div className="flex items-center gap-2">
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  !isMapsLink && searchQuery.trim()
                    ? `${searchQuery.trim()} ${trip.destination}`
                    : trip.destination
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2 px-3 rounded-xl bg-[#FFF4EE] hover:bg-orange-100 border border-orange-200/80 text-[#E04E2E] text-[11px] font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                Mở Google Maps tìm &amp; copy link
              </a>
              <button
                type="button"
                onClick={handlePasteMapsLink}
                title="Dán link Google Maps vừa copy"
                className="py-2 px-3 rounded-xl bg-slate-100 hover:bg-[#EEF2FF] text-slate-700 hover:text-[#5B5CE6] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              >
                <ClipboardPaste className="w-3.5 h-3.5" /> Dán link
              </button>
            </div>

            {/* Quick real-search chips based on current trip destination */}
            <div className="flex flex-wrap gap-1.5">
              {[
                `Cafe ${trip.destination}`,
                `Quán ăn ${trip.destination}`,
                `Khách sạn ${trip.destination}`,
                `Du lịch ${trip.destination}`,
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setSearchQuery(chip)}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-[#EEF2FF] text-slate-600 hover:text-[#5B5CE6] text-[11px] font-semibold transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {filteredPlaces.length === 0 ? (
                <div className="p-5 rounded-xl bg-slate-50/70 border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  {isSearchingLive
                    ? "Đang tìm địa điểm thật trên OpenStreetMap..."
                    : searchQuery.trim().length >= 2
                    ? "Không tìm thấy địa điểm khớp. Thử gõ tên ngắn hơn hoặc dán link Google Maps."
                    : `Gõ tên quán, địa danh bất kỳ hoặc bấm gợi ý nhanh ở trên để tìm điểm thật tại ${trip.destination}.`}
                </div>
              ) : (
                filteredPlaces.map((place) => (
                  <div
                    key={place.id}
                    className="p-3 rounded-xl bg-slate-50/70 hover:bg-slate-100/80 border border-slate-200/70 transition-colors flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {place.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-0.5">
                        {place.address}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddPlace(place)}
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#5B5CE6] text-slate-700 hover:text-white border border-slate-200 hover:border-[#5B5CE6] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Thêm
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
