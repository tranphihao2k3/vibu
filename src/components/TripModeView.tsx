"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  CloudRain,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Sparkles,
  WifiOff,
} from "lucide-react";
import ConfettiBurst from "@/components/ConfettiBurst";
import TripRecapModal from "@/components/TripRecapModal";
import { PlaceCandidate, Stop, Trip } from "@/types/wandr";

interface TripModeViewProps {
  trip: Trip;
  onUpdateTrip: (next: Trip) => void;
}

export default function TripModeView({
  trip,
  onUpdateTrip,
}: TripModeViewProps) {
  const [showRainyPlanB, setShowRainyPlanB] = useState(false);
  const [planBPlaces, setPlanBPlaces] = useState<PlaceCandidate[]>([]);
  const [loadingPlanB, setLoadingPlanB] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  // Find the next uncompleted stop across all days
  const nextStopInfo = useMemo(() => {
    for (let dIdx = 0; dIdx < trip.days.length; dIdx++) {
      const day = trip.days[dIdx];
      for (let sIdx = 0; sIdx < day.stops.length; sIdx++) {
        if (!day.stops[sIdx].done) {
          return { dayIdx: dIdx, stopIdx: sIdx, day, stop: day.stops[sIdx] };
        }
      }
    }
    return null;
  }, [trip.days]);

  // Fetch real indoor backup places around the current trip destination when Plan B is opened
  useEffect(() => {
    if (!showRainyPlanB) return;
    let cancelled = false;
    setLoadingPlanB(true);

    fetch(
      `/api/places/search?q=${encodeURIComponent(
        `cafe ${trip.destination}`
      )}&lat=${trip.lat}&lng=${trip.lng}`
    )
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data.results)) {
          setPlanBPlaces(data.results.slice(0, 3));
        }
      })
      .catch(() => {
        if (!cancelled) setPlanBPlaces([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingPlanB(false);
      });

    return () => {
      cancelled = true;
    };
  }, [showRainyPlanB, trip.destination, trip.lat, trip.lng]);

  const totalStops = trip.days.reduce((s, d) => s + d.stops.length, 0);
  const completedStops = trip.days.reduce(
    (s, d) => s + d.stops.filter((st) => st.done).length,
    0
  );
  const progressPct =
    totalStops > 0 ? Math.round((completedStops / totalStops) * 100) : 0;

  const handleCheckInCurrent = () => {
    if (!nextStopInfo) return;
    const nextDays = trip.days.map((d, dIdx) => {
      if (dIdx !== nextStopInfo.dayIdx) return d;
      return {
        ...d,
        stops: d.stops.map((st, sIdx) =>
          sIdx === nextStopInfo.stopIdx ? { ...st, done: true } : st
        ),
      };
    });
    onUpdateTrip({ ...trip, days: nextDays });
    setConfettiKey((k) => k + 1);
  };

  const handleSwapWithBackup = (backup: PlaceCandidate) => {
    if (!nextStopInfo) return;
    const replacement: Stop = {
      ...backup,
      stopId: `swap-${Date.now()}`,
      startTime: nextStopInfo.stop.startTime,
      done: false,
    };
    const nextDays = trip.days.map((d, dIdx) => {
      if (dIdx !== nextStopInfo.dayIdx) return d;
      return {
        ...d,
        stops: d.stops.map((st, sIdx) =>
          sIdx === nextStopInfo.stopIdx ? replacement : st
        ),
      };
    });
    onUpdateTrip({ ...trip, days: nextDays });
    setShowRainyPlanB(false);
    setConfettiKey((k) => k + 1);
  };

  return (
    <div className="space-y-5">
      <ConfettiBurst triggerKey={confettiKey} />

      {/* Top Trip Mode Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#ECFDF5] border border-emerald-200 text-emerald-800 text-xs font-bold">
          <WifiOff className="w-3.5 h-3.5" />
          PWA Offline Ready · Dữ liệu đã đồng bộ cục bộ
        </div>

        <button
          type="button"
          onClick={() => setRecapOpen(true)}
          className="tactile-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-[#5B5CE6] to-[#FF6B4A] text-white text-xs font-bold cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          Xem Trip Recap (Spotify Wrapped)
        </button>
      </div>

      {/* Main Next-Up Hero Card */}
      {totalStops === 0 ? (
        <div className="clean-card rounded-[32px] p-8 text-center space-y-2 border-dashed">
          <h2 className="font-display text-xl font-extrabold text-zinc-900">
            Chuyến đi chưa có điểm dừng nào
          </h2>
          <p className="text-xs text-zinc-500">
            Hãy sang tab <strong>Lịch trình</strong> thêm các điểm đến cho {trip.destination} để bắt đầu dùng Trip Mode nhé.
          </p>
        </div>
      ) : nextStopInfo ? (
        <motion.div
          key={nextStopInfo.stop.stopId}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-[32px] p-6 sm:p-7 bg-gradient-to-br from-[#EEF2FF] via-white to-[#FFF4EE] border-[1.5px] border-indigo-200/80 shadow-md space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5B5CE6] text-white text-xs font-bold">
              <Clock className="w-3.5 h-3.5" />
              ĐIỂM TIẾP THEO · NGÀY {nextStopInfo.day.dayNumber} · LÚC {nextStopInfo.stop.startTime}
            </span>
            <span className="text-xs font-bold text-zinc-500">
              Tiến độ: {completedStops}/{totalStops} điểm ({progressPct}%)
            </span>
          </div>

          <div className="flex items-start gap-4">
            <div className="w-16 h-16 rounded-3xl bg-white border border-zinc-200/80 shadow-sm flex items-center justify-center text-4xl shrink-0">
              {nextStopInfo.stop.emoji}
            </div>
            <div>
              <div className="text-xs font-bold text-[#FF6B4A]">
                Dự kiến ở {nextStopInfo.stop.durationMin} phút
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-zinc-900 mt-0.5">
                {nextStopInfo.stop.name}
              </h2>
              <p className="text-xs text-zinc-600 flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                {nextStopInfo.stop.address}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleCheckInCurrent}
              className="tactile-btn flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-[#10B981] hover:bg-[#059669] text-white text-xs font-extrabold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Check-in đã tới điểm này!
            </button>

            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${nextStopInfo.stop.lat},${nextStopInfo.stop.lng}&travelmode=driving`}
              target="_blank"
              rel="noopener noreferrer"
              className="tactile-btn inline-flex items-center justify-center gap-1.5 px-5 py-3 rounded-2xl bg-[#FF6B4A] hover:bg-[#F25A38] text-white text-xs font-bold"
            >
              <Navigation className="w-4 h-4" />
              Chỉ đường ngay
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>

            <button
              type="button"
              onClick={() => setShowRainyPlanB((v) => !v)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-white hover:bg-sky-50 border border-zinc-200 text-zinc-800 text-xs font-bold cursor-pointer"
            >
              <CloudRain className="w-4 h-4 text-[#5B5CE6]" />
              Trời mưa / Đóng cửa? Tìm Plan B thật
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="rounded-[32px] p-8 bg-gradient-to-br from-[#ECFDF5] via-white to-[#EEF2FF] border border-emerald-200 text-center space-y-3">
          <div className="text-5xl">🎉</div>
          <h2 className="font-display text-2xl font-extrabold text-zinc-900">
            Cả nhóm đã hoàn thành toàn bộ lịch trình!
          </h2>
          <p className="text-xs text-zinc-600 max-w-md mx-auto">
            Tất cả {totalStops} điểm dừng đã được check-in. Mở ngay Trip Recap dạng story để lưu kỷ niệm và chia sẻ!
          </p>
          <button
            type="button"
            onClick={() => setRecapOpen(true)}
            className="tactile-btn inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer"
          >
            <Sparkles className="w-4 h-4" /> Mở Trip Recap Story ngay
          </button>
        </div>
      )}

      {/* Real Dynamic Plan B Drawer */}
      {showRainyPlanB && nextStopInfo && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="clean-card rounded-3xl p-5 space-y-3.5 border-sky-200 bg-sky-50/40"
        >
          <div>
            <h3 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-2">
              <CloudRain className="w-4 h-4 text-[#5B5CE6]" />
              Gợi ý Plan B trong nhà thật tại {trip.destination}
            </h3>
            <p className="text-xs text-zinc-600">
              Tìm trực tiếp từ OpenStreetMap để thay thế cho &ldquo;{nextStopInfo.stop.name}&rdquo;
            </p>
          </div>

          {loadingPlanB ? (
            <div className="py-6 flex items-center justify-center gap-2 text-xs text-zinc-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#5B5CE6]" />
              Đang tìm quán cafe / điểm trong nhà tại {trip.destination}...
            </div>
          ) : planBPlaces.length === 0 ? (
            <p className="text-xs text-zinc-500 py-3">
              Không tìm thấy gợi ý tự động lúc này. Bạn có thể sang tab Lịch trình để tìm tay điểm thay thế.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {planBPlaces.map((b) => (
                <div
                  key={b.id}
                  className="p-4 rounded-2xl bg-white border border-zinc-200/80 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-zinc-900">
                      {b.name}
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-1 line-clamp-2">
                      {b.address}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSwapWithBackup(b)}
                    className="w-full py-2 rounded-xl bg-[#EEF2FF] hover:bg-[#5B5CE6] text-[#5B5CE6] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Đổi sang điểm này
                  </button>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {/* Remaining Schedule Progress */}
      <div className="clean-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-extrabold text-zinc-900">
            Tiến độ toàn chuyến đi
          </h3>
          <span className="text-xs font-bold text-[#5B5CE6]">
            {progressPct}% hoàn thành
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-zinc-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#5B5CE6] via-[#FF6B4A] to-[#10B981] transition-all duration-500"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          {trip.days.map((d) => {
            const doneInDay = d.stops.filter((s) => s.done).length;
            return (
              <div
                key={d.id}
                className="p-3.5 rounded-2xl bg-zinc-50/80 border border-zinc-200/70 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-zinc-900">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: d.color }}
                    />
                    Ngày {d.dayNumber}
                  </span>
                  <span className="text-zinc-500">
                    {doneInDay}/{d.stops.length} điểm
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 truncate">{d.title}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Trip Recap Story Modal */}
      <TripRecapModal
        open={recapOpen}
        trip={trip}
        onClose={() => setRecapOpen(false)}
      />
    </div>
  );
}
