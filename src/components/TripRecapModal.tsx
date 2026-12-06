"use client";

import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Sparkles,
  X,
} from "lucide-react";
import { Trip } from "@/types/wandr";
import {
  formatCompactVND,
  formatVND,
  getDayTotalDistance,
} from "@/lib/routeUtils";

interface TripRecapModalProps {
  open: boolean;
  trip: Trip;
  onClose: () => void;
}

export default function TripRecapModal({
  open,
  trip,
  onClose,
}: TripRecapModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [copiedCaption, setCopiedCaption] = useState(false);

  const stats = useMemo(() => {
    const allStops = trip.days.flatMap((d) => d.stops);
    const totalKm = trip.days.reduce(
      (sum, d) => sum + getDayTotalDistance(d.stops),
      0
    );
    const foodCount = allStops.filter(
      (s) => s.category === "food" || s.category === "cafe"
    ).length;
    const avgVibe =
      allStops.length > 0
        ? (
            allStops.reduce((s, p) => s + p.vibeScore, 0) / allStops.length
          ).toFixed(1)
        : "4.8";
    const totalSpent = trip.expenses.reduce((s, e) => s + e.amount, 0);
    const perPerson = Math.round(
      totalSpent / Math.max(1, trip.members.length)
    );
    const completedCount = allStops.filter((s) => s.done).length;

    return {
      totalStops: allStops.length,
      completedCount,
      totalKm: Math.round(totalKm * 10) / 10,
      foodCount,
      avgVibe,
      totalSpent,
      perPerson,
    };
  }, [trip]);

  const slides = [
    {
      bg: "from-[#5B5CE6] via-[#6D6EE8] to-[#818CF8]",
      badge: "VIVU TRIP RECAP 2026",
      emoji: trip.emoji,
      title: `${trip.destination} trong tim hội bạn`,
      bigNumber: `${stats.totalKm} km`,
      subtitle: `Qua ${trip.days.length} ngày và ${stats.totalStops} điểm dừng cực cháy (${stats.completedCount} điểm đã check-in).`,
    },
    {
      bg: "from-[#FF6B4A] via-[#FB7185] to-[#F59E0B]",
      badge: "RADAR ĂN UỐNG & SỐNG ẢO",
      emoji: "📸",
      title: "Ăn ngon, ảnh đẹp, không trượt góc nào",
      bigNumber: `${stats.foodCount} quán`,
      subtitle: `Điểm sống ảo trung bình đạt ${stats.avgVibe}/5.0 — đủ ảnh đăng Story tới hết tháng!`,
    },
    {
      bg: "from-[#059669] via-[#10B981] to-[#0284C7]",
      badge: "BẢNG TỔNG SẮP VÍ TIỀN",
      emoji: "💸",
      title: "Chơi hết mình, chia tiền siêu gọn",
      bigNumber: formatCompactVND(stats.totalSpent),
      subtitle: `Trung bình chỉ ${formatVND(stats.perPerson)} / người cho ${trip.members.length} thành viên.`,
    },
    {
      bg: "from-[#18181B] via-[#312E81] to-[#5B5CE6]",
      badge: "DANH HIỆU CHUYẾN ĐI",
      emoji: "🏆",
      title: "Hội Lên Kèo Không Lệch Nhịp",
      bigNumber: `${trip.members.length} chiến hữu`,
      subtitle: `${trip.members.map((m) => `${m.avatar} ${m.name}`).join(" · ")}`,
    },
  ];

  const current = slides[slideIdx];

  const handleCopyCaption = async () => {
    const caption = `✨ ViVu Trip Recap: ${trip.title}\n🗺️ Đã đi ${stats.totalKm} km qua ${stats.totalStops} điểm dừng\n🍜 Ghé ${stats.foodCount} quán ăn & cafe (độ sống ảo ${stats.avgVibe}/5)\n💸 Tổng chi tiêu: ${formatCompactVND(stats.totalSpent)} (~${formatCompactVND(stats.perPerson)}/người)\n#ViVu #GenZTravel #${trip.destination.replace(/\s+/g, "")}`;
    try {
      await navigator.clipboard.writeText(caption);
    } catch {
      // Ignore
    }
    setCopiedCaption(true);
    setTimeout(() => setCopiedCaption(false), 2000);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-zinc-950/75 backdrop-blur-md"
        >
          <motion.div
            initial={{ scale: 0.92, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.92, y: 20 }}
            className={`relative w-full max-w-[380px] h-[min(600px,86vh)] rounded-[32px] sm:rounded-[36px] bg-gradient-to-br ${current.bg} text-white p-5 sm:p-6 flex flex-col justify-between shadow-2xl overflow-hidden`}
          >
            {/* Story Progress Bars */}
            <div className="space-y-4 relative z-20">
              <div className="flex items-center gap-1.5">
                {slides.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSlideIdx(idx)}
                    className="flex-1 h-1.5 rounded-full bg-white/30 overflow-hidden cursor-pointer"
                  >
                    <div
                      className={`h-full rounded-full bg-white transition-all duration-300 ${
                        idx <= slideIdx ? "w-full" : "w-0"
                      }`}
                    />
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-[11px] font-bold tracking-wider">
                  <Sparkles className="w-3 h-3" /> {current.badge}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Center Slide Content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={slideIdx}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.25 }}
                className="relative z-10 text-center space-y-4 px-2"
              >
                <div className="text-6xl">{current.emoji}</div>
                <div className="font-display text-5xl font-extrabold tracking-tight">
                  {current.bigNumber}
                </div>
                <h3 className="font-display text-xl font-bold leading-snug">
                  {current.title}
                </h3>
                <p className="text-sm text-white/85 leading-relaxed">
                  {current.subtitle}
                </p>
              </motion.div>
            </AnimatePresence>

            {/* Bottom Controls */}
            <div className="relative z-20 space-y-3">
              {slideIdx === slides.length - 1 && (
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="w-full py-3 rounded-2xl bg-white text-zinc-900 font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-lg cursor-pointer hover:bg-zinc-100"
                >
                  {copiedCaption ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600" /> Đã copy caption Story!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" /> Copy Caption chia sẻ Story
                    </>
                  )}
                </button>
              )}

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={slideIdx === 0}
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="px-3.5 py-2 rounded-2xl bg-white/15 hover:bg-white/25 disabled:opacity-35 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" /> Trước
                </button>
                <span className="text-xs font-bold text-white/75">
                  {slideIdx + 1} / {slides.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    slideIdx < slides.length - 1
                      ? setSlideIdx((i) => i + 1)
                      : onClose()
                  }
                  className="px-3.5 py-2 rounded-2xl bg-white/20 hover:bg-white/30 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  {slideIdx < slides.length - 1 ? (
                    <>
                      Tiếp <ChevronRight className="w-4 h-4" />
                    </>
                  ) : (
                    "Đóng"
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
