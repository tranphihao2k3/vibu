"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Users, Wallet, Calendar, MapPin } from "lucide-react";
import { DestinationPin, Trip, TripStyle } from "@/types/wandr";

interface CreateTripModalProps {
  open: boolean;
  initialPin: DestinationPin | null;
  ownerName?: string;
  onClose: () => void;
  onCreate: (trip: Trip) => void;
}

const STYLE_OPTIONS: { id: TripStyle; label: string }[] = [
  { id: "chill", label: "Chill nhẹ" },
  { id: "food_tour", label: "Food tour" },
  { id: "checkin", label: "Sống ảo" },
  { id: "phuot", label: "Phượt bụi" },
  { id: "budget", label: "Tiết kiệm" },
];

export default function CreateTripModal({
  open,
  initialPin,
  ownerName,
  onClose,
  onCreate,
}: CreateTripModalProps) {
  const [destination, setDestination] = useState(initialPin?.name || "Đà Nẵng");
  const [daysCount, setDaysCount] = useState(3);
  const [peopleCount, setPeopleCount] = useState(4);
  const [budgetMillion, setBudgetMillion] = useState(10);
  const [styles, setStyles] = useState<TripStyle[]>(["chill", "food_tour"]);

  React.useEffect(() => {
    if (initialPin) {
      setDestination(initialPin.name);
    }
  }, [initialPin]);

  const toggleStyle = (s: TripStyle) => {
    setStyles((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const totalBudget = budgetMillion * 1_000_000;
    const dayColors = ["#0284c7", "#ea580c", "#059669", "#7c3aed", "#d97706"];
    const baseDate = new Date("2026-12-20");

    const members = Array.from({ length: peopleCount }, (_, idx) => ({
      id: `m-${Date.now()}-${idx + 1}`,
      name: idx === 0 ? ownerName || "Chủ trip" : `Thành viên ${idx + 1}`,
      avatar: ["😎", "🦋", "⚡", "🍓", "🦊", "🧸"][idx % 6],
      role: (idx === 0 ? "owner" : "member") as "owner" | "member",
      color: dayColors[idx % dayColors.length],
    }));

    const days = Array.from({ length: daysCount }, (_, idx) => {
      const d = new Date(baseDate);
      d.setDate(baseDate.getDate() + idx);
      return {
        id: `day-${Date.now()}-${idx + 1}`,
        dayNumber: idx + 1,
        date: d.toISOString().slice(0, 10),
        weekday: d.getDay(),
        title: `Ngày ${idx + 1} khám phá ${destination}`,
        color: dayColors[idx % dayColors.length],
        stops: [],
      };
    });

    const newTrip: Trip = {
      id: `trip-${Date.now()}`,
      title: `${destination} ${daysCount}N${Math.max(1, daysCount - 1)}Đ`,
      destination,
      country: initialPin?.country || "Việt Nam",
      coverGradient: "from-sky-50 to-white",
      emoji: initialPin?.emoji || "✈️",
      startDate: days[0].date,
      endDate: days[days.length - 1].date,
      totalBudget,
      categoryBudgets: {
        food: Math.round(totalBudget * 0.35),
        stay: Math.round(totalBudget * 0.3),
        transport: Math.round(totalBudget * 0.2),
        ticket: Math.round(totalBudget * 0.1),
        shopping: Math.round(totalBudget * 0.05),
      },
      styles: styles.length ? styles : ["chill"],
      members,
      days,
      expenses: [],
      polls: [],
      messages: [],
      checklist: [],
      routeMode: "save_time",
      lat: initialPin?.lat || 16.0544,
      lng: initialPin?.lng || 108.2022,
    };

    onCreate(newTrip);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="w-full max-w-md rounded-3xl bg-white border border-slate-200 p-6 shadow-xl"
          >
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Tạo chuyến đi mới
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ai · Ở đâu · Khi nào · Bao nhiêu
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#0284c7]" /> Điểm đến
                </label>
                <input
                  type="text"
                  required
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="VD: Đà Lạt, Phú Quốc, Tokyo..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm focus:bg-white focus:outline-none focus:border-[#0284c7]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" /> Số ngày
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={daysCount}
                    onChange={(e) => setDaysCount(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm font-semibold text-center focus:bg-white focus:outline-none focus:border-[#0284c7]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" /> Số người
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={peopleCount}
                    onChange={(e) => setPeopleCount(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm font-semibold text-center focus:bg-white focus:outline-none focus:border-[#0284c7]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700 mb-1.5 flex items-center gap-1">
                    <Wallet className="w-3.5 h-3.5 text-slate-400" /> Triệu (đ)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={budgetMillion}
                    onChange={(e) => setBudgetMillion(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-sm font-semibold text-center focus:bg-white focus:outline-none focus:border-[#0284c7]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Phong cách chuyến đi
                </label>
                <div className="flex flex-wrap gap-2">
                  {STYLE_OPTIONS.map((opt) => {
                    const active = styles.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleStyle(opt.id)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer border ${
                          active
                            ? "bg-[#0284c7] text-white border-[#0284c7]"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Khởi tạo chuyến đi
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
