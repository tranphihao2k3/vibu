"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  Ban,
  BarChart2,
  Calendar,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  UserCheck,
  Wallet,
  X,
} from "lucide-react";
import { AdminProfileRow } from "@/lib/adminServices";
import { Trip, WandrReview } from "@/types/wandr";
import { formatCompactVND } from "@/lib/routeUtils";

export interface AdminUserTripRow {
  id: string;
  title: string;
  destination: string;
  is_public: boolean;
  owner_id?: string | null;
  updated_at: string;
  data: Trip;
}

export interface AdminUserReviewRow {
  id: string;
  place_name: string;
  destination: string;
  likes: number;
  created_at: string;
  data: WandrReview;
}

interface AdminUsersPanelProps {
  profiles: AdminProfileRow[];
  trips: AdminUserTripRow[];
  reviews: AdminUserReviewRow[];
  onChangeRole: (profile: AdminProfileRow, nextRole: string) => void;
  onToggleBan: (profile: AdminProfileRow) => void;
}

interface UserStats {
  userTrips: AdminUserTripRow[];
  publicTripsCount: number;
  totalDays: number;
  totalStops: number;
  totalBudget: number;
  totalSpent: number;
  userReviews: AdminUserReviewRow[];
  photoReviewsCount: number;
  totalReviewLikes: number;
  unlockedBadges: string[];
  destinations: string[];
}

function norm(s?: string | null): string {
  return (s || "").trim().toLowerCase();
}

export default function AdminUsersPanel({
  profiles,
  trips,
  reviews,
  onChangeRole,
  onToggleBan,
}: AdminUsersPanelProps) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "admin" | "verified" | "banned">("all");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  // Pre-compute accurate per-user statistics from real Supabase trips & reviews
  const statsByUserId = useMemo(() => {
    const map = new Map<string, UserStats>();

    for (const p of profiles) {
      const pName = norm(p.display_name);
      const pEmailPrefix = norm(p.email?.split("@")[0]);
      const pHandle = norm(p.username);

      const userTrips = trips.filter((t) => {
        if (t.owner_id && t.owner_id === p.id) return true;
        const members = t.data?.members || [];
        if (members.some((m) => m.id === p.id)) return true;
        // Fallback match for legacy trips whose owner used synthetic id
        if (
          pName &&
          members.some(
            (m) => m.role === "owner" && norm(m.name) === pName
          )
        ) {
          return true;
        }
        return false;
      });

      const userReviews = reviews.filter((r) => {
        const authorName = norm(r.data?.authorName);
        const authorHandle = norm(r.data?.authorHandle).replace(/^@+/, "");
        if (pName && authorName === pName) return true;
        if (pHandle && authorHandle === pHandle) return true;
        if (pEmailPrefix && (authorName === pEmailPrefix || authorHandle === pEmailPrefix)) {
          return true;
        }
        return false;
      });

      const publicTripsCount = userTrips.filter((t) => t.is_public).length;
      const totalDays = userTrips.reduce(
        (sum, t) => sum + (t.data?.days?.length || 0),
        0
      );
      const totalStops = userTrips.reduce(
        (sum, t) =>
          sum +
          (t.data?.days?.reduce((dSum, d) => dSum + (d.stops?.length || 0), 0) ||
            0),
        0
      );
      const totalBudget = userTrips.reduce(
        (sum, t) => sum + (t.data?.totalBudget || 0),
        0
      );
      const totalSpent = userTrips.reduce(
        (sum, t) =>
          sum +
          (t.data?.expenses?.reduce((eSum, e) => eSum + (e.amount || 0), 0) || 0),
        0
      );
      const photoReviewsCount = userReviews.filter((r) =>
        Boolean(r.data?.photoUrl)
      ).length;
      const totalReviewLikes = userReviews.reduce(
        (sum, r) => sum + (r.likes || r.data?.likes || 0),
        0
      );

      const badgeSet = new Set<string>();
      for (const r of userReviews) {
        if (r.data?.badgeLabel) badgeSet.add(r.data.badgeLabel);
      }

      const destMap = new Map<string, string>();
      for (const t of userTrips) {
        const d = t.destination?.trim();
        if (d) destMap.set(norm(d), d);
      }
      for (const r of userReviews) {
        const d = r.destination?.trim();
        if (d) destMap.set(norm(d), d);
      }

      map.set(p.id, {
        userTrips,
        publicTripsCount,
        totalDays,
        totalStops,
        totalBudget,
        totalSpent,
        userReviews,
        photoReviewsCount,
        totalReviewLikes,
        unlockedBadges: Array.from(badgeSet),
        destinations: Array.from(destMap.values()),
      });
    }

    return map;
  }, [profiles, trips, reviews]);

  const filteredProfiles = useMemo(() => {
    const q = norm(query);
    return profiles.filter((p) => {
      if (roleFilter === "admin" && p.role !== "admin") return false;
      if (roleFilter === "verified" && p.role !== "verified") return false;
      if (roleFilter === "banned" && !p.is_banned) return false;
      if (q) {
        const hay = norm(
          `${p.display_name} ${p.email || ""} ${p.phone || ""} ${p.username || ""}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [profiles, query, roleFilter]);

  const selectedProfile = profiles.find((p) => p.id === selectedUserId) || null;
  const selectedStats = selectedProfile
    ? statsByUserId.get(selectedProfile.id) || null
    : null;

  return (
    <div className="clean-card rounded-3xl p-5 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-extrabold text-zinc-900">
            Quản lý &amp; Thống kê chi tiết Người dùng ({filteredProfiles.length}/{profiles.length})
          </h2>
          <p className="text-xs text-zinc-500">
            Bấm <strong>Thống kê</strong> ở bất kỳ người dùng nào để xem toàn bộ chuyến đi, chi tiêu, review, huy hiệu và địa danh họ đã khám phá.
          </p>
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên, email, SĐT, @username..."
            className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
          />
        </div>
      </div>

      {/* Role / Status Filter Chips */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        {(
          [
            { id: "all", label: `Tất cả (${profiles.length})` },
            {
              id: "admin",
              label: `🛡️ Admin (${profiles.filter((p) => p.role === "admin").length})`,
            },
            {
              id: "verified",
              label: `⭐ Verified (${profiles.filter((p) => p.role === "verified").length})`,
            },
            {
              id: "banned",
              label: `🚫 Đã khoá (${profiles.filter((p) => p.is_banned).length})`,
            },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setRoleFilter(f.id)}
            className={`px-3 py-1 rounded-full font-bold border transition-colors cursor-pointer ${
              roleFilter === f.id
                ? "bg-zinc-900 text-white border-zinc-900"
                : "bg-white text-zinc-600 border-zinc-200 hover:border-[#5B5CE6]"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {filteredProfiles.length === 0 ? (
        <div className="p-8 text-center text-xs text-zinc-500 border border-dashed border-zinc-200 rounded-2xl">
          Không tìm thấy tài khoản nào khớp bộ lọc.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-[11px] text-zinc-500 uppercase">
                <th className="py-2.5 pr-3">Tài khoản</th>
                <th className="py-2.5 px-3">Hoạt động &amp; Thống kê</th>
                <th className="py-2.5 px-3">Vai trò</th>
                <th className="py-2.5 px-3">Trạng thái</th>
                <th className="py-2.5 pl-3 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredProfiles.map((p) => {
                const st = statsByUserId.get(p.id);
                return (
                  <tr key={p.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 pr-3">
                      <div className="flex items-center gap-2.5">
                        {p.avatar?.startsWith("http") ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.avatar}
                            alt={p.display_name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <span className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-sm shrink-0">
                            {p.avatar || "😎"}
                          </span>
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-900 flex items-center gap-1.5">
                            <span className="truncate">{p.display_name}</span>
                            {p.username && (
                              <span className="text-[10px] font-semibold text-[#5B5CE6]">
                                @{p.username}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {[p.email, p.phone].filter(Boolean).join(" · ") ||
                              p.id.slice(0, 12)}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                        <span className="px-2 py-0.5 rounded-md bg-[#EEF2FF] text-[#5B5CE6]">
                          🗺️ {st?.userTrips.length || 0} chuyến
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#FFF4EE] text-[#E04E2E]">
                          ⭐ {st?.userReviews.length || 0} review
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                          📍 {st?.totalStops || 0} điểm
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3">
                      <select
                        value={p.role || "user"}
                        onChange={(e) => onChangeRole(p, e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-bold text-zinc-800"
                      >
                        <option value="user">User thường</option>
                        <option value="verified">⭐ Verified Creator</option>
                        <option value="admin">🛡️ Admin</option>
                      </select>
                    </td>

                    <td className="py-3 px-3">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap ${
                          p.is_banned
                            ? "bg-red-50 text-red-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {p.is_banned ? "Đã khoá" : "Hoạt động"}
                      </span>
                    </td>

                    <td className="py-3 pl-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(p.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#EEF2FF] hover:bg-[#5B5CE6] text-[#5B5CE6] hover:text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          <BarChart2 className="w-3.5 h-3.5" /> Thống kê
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleBan(p)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            p.is_banned
                              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "bg-red-50 text-red-600 hover:bg-red-100"
                          }`}
                        >
                          {p.is_banned ? (
                            <>
                              <UserCheck className="w-3.5 h-3.5" /> Mở
                            </>
                          ) : (
                            <>
                              <Ban className="w-3.5 h-3.5" /> Khoá
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Detailed Per-User Statistics Modal */}
      {selectedProfile && selectedStats && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={() => setSelectedUserId(null)}
        >
          <div
            className="bg-white rounded-3xl border border-zinc-200 shadow-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                {selectedProfile.avatar?.startsWith("http") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selectedProfile.avatar}
                    alt={selectedProfile.display_name}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-2xl object-cover border border-zinc-200 shrink-0"
                  />
                ) : (
                  <span className="w-12 h-12 rounded-2xl bg-[#EEF2FF] flex items-center justify-center text-2xl shrink-0">
                    {selectedProfile.avatar || "😎"}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h3 className="font-display text-lg font-extrabold text-zinc-900 truncate">
                      {selectedProfile.display_name}
                    </h3>
                    {selectedProfile.username && (
                      <span className="px-2 py-0.5 rounded-full bg-[#EEF2FF] text-[#5B5CE6] text-[10px] font-bold">
                        @{selectedProfile.username}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-500 flex flex-wrap items-center gap-2 mt-0.5">
                    {selectedProfile.email && <span>{selectedProfile.email}</span>}
                    {selectedProfile.phone && (
                      <span className="inline-flex items-center gap-0.5">
                        <Phone className="w-3 h-3" /> {selectedProfile.phone}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5">
                      <Calendar className="w-3 h-3" /> Tham gia{" "}
                      {new Date(selectedProfile.created_at).toLocaleDateString("vi-VN")}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                className="p-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 6 Per-User KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="p-3.5 rounded-2xl bg-[#EEF2FF]/70 border border-indigo-100">
                <div className="text-[11px] font-bold text-[#5B5CE6] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> Chuyến đi
                </div>
                <div className="font-display text-xl font-extrabold text-zinc-900 mt-0.5">
                  {selectedStats.userTrips.length}
                </div>
                <div className="text-[10px] text-zinc-500">
                  {selectedStats.publicTripsCount} công khai · {selectedStats.totalDays} ngày
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#ECFDF5]/80 border border-emerald-100">
                <div className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Điểm dừng đã ghim
                </div>
                <div className="font-display text-xl font-extrabold text-zinc-900 mt-0.5">
                  {selectedStats.totalStops}
                </div>
                <div className="text-[10px] text-zinc-500">
                  {selectedStats.destinations.length} địa danh
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-[#FFF4EE]/80 border border-orange-100">
                <div className="text-[11px] font-bold text-[#E04E2E] flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5" /> Ngân sách / Đã chi
                </div>
                <div className="font-display text-xl font-extrabold text-zinc-900 mt-0.5">
                  {formatCompactVND(selectedStats.totalBudget)}
                </div>
                <div className="text-[10px] text-zinc-500">
                  Đã ghi chi: {formatCompactVND(selectedStats.totalSpent)}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-100">
                <div className="text-[11px] font-bold text-amber-700 flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" /> Review đã đăng
                </div>
                <div className="font-display text-xl font-extrabold text-zinc-900 mt-0.5">
                  {selectedStats.userReviews.length}
                </div>
                <div className="text-[10px] text-zinc-500 inline-flex items-center gap-1">
                  <ImageIcon className="w-3 h-3" /> {selectedStats.photoReviewsCount} có ảnh
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-100">
                <div className="text-[11px] font-bold text-rose-600 flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5" /> Tổng lượt thích
                </div>
                <div className="font-display text-xl font-extrabold text-zinc-900 mt-0.5">
                  {selectedStats.totalReviewLikes}
                </div>
                <div className="text-[10px] text-zinc-500">
                  Travel Streak: {selectedProfile.travel_streak || 0}
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-violet-50/80 border border-violet-100">
                <div className="text-[11px] font-bold text-violet-700 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" /> Huy hiệu đã mở
                </div>
                <div className="font-display text-xl font-extrabold text-zinc-900 mt-0.5">
                  {selectedStats.unlockedBadges.length}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {selectedStats.unlockedBadges[0] || "Chưa có huy hiệu"}
                </div>
              </div>
            </div>

            {/* Destinations Explored */}
            {selectedStats.destinations.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-extrabold text-zinc-800">
                  📍 Địa danh đã lên kèo / check-in:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedStats.destinations.map((d) => (
                    <span
                      key={d}
                      className="px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-[11px] font-bold"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* User's Trips List */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-zinc-800">
                🗺️ Danh sách chuyến đi ({selectedStats.userTrips.length})
              </div>
              {selectedStats.userTrips.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  Người dùng này chưa tạo chuyến đi nào.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedStats.userTrips.map((t) => (
                    <div
                      key={t.id}
                      className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-zinc-900 truncate">
                          {t.data?.emoji || "✈️"} {t.title}
                        </div>
                        <div className="text-[11px] text-zinc-500">
                          {t.destination} · {t.data?.days?.length || 0} ngày ·{" "}
                          {t.data?.days?.reduce((s, d) => s + (d.stops?.length || 0), 0) || 0}{" "}
                          điểm · {formatCompactVND(t.data?.totalBudget || 0)}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          t.is_public
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-zinc-200/70 text-zinc-600"
                        }`}
                      >
                        {t.is_public ? "Công khai" : "Riêng tư"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* User's Reviews List */}
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-zinc-800">
                ⭐ Danh sách Review ({selectedStats.userReviews.length})
              </div>
              {selectedStats.userReviews.length === 0 ? (
                <p className="text-xs text-zinc-400">
                  Người dùng này chưa đăng bài review nào.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedStats.userReviews.map((r) => (
                    <div
                      key={r.id}
                      className="p-3 rounded-2xl bg-zinc-50 border border-zinc-200/70 flex items-start gap-3 text-xs"
                    >
                      {r.data?.photoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={r.data.photoUrl}
                          alt={r.place_name}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-zinc-200"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-zinc-900 truncate">
                          {r.place_name}{" "}
                          <span className="text-zinc-400 font-medium">
                            · {r.destination}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-600 line-clamp-2 mt-0.5">
                          {r.data?.comment}
                        </p>
                        <div className="text-[10px] text-zinc-400 mt-1 flex items-center gap-2">
                          <span>❤️ {r.likes || 0} thích</span>
                          {r.data?.badgeLabel && (
                            <span className="text-[#5B5CE6] font-bold">
                              🏅 {r.data.badgeLabel}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
