"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import {
  CurrencyCode,
  Expense,
  ExpenseCategory,
  Trip,
} from "@/types/wandr";
import ConfettiBurst from "@/components/ConfettiBurst";
import TiltCard3D from "@/components/TiltCard3D";
import {
  calculateSplitwise,
  formatCompactVND,
  formatVND,
} from "@/lib/routeUtils";

const CURRENCY_RATES_TO_VND: Record<CurrencyCode, number> = {
  VND: 1,
  USD: 25400,
  JPY: 168,
  THB: 740,
  KRW: 18.5,
};

interface BudgetSplitterProps {
  trip: Trip;
  onUpdateTrip: (next: Trip) => void;
}

const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; color: string }
> = {
  food: { label: "Ăn uống", color: "#ea580c" },
  stay: { label: "Lưu trú", color: "#0284c7" },
  transport: { label: "Di chuyển", color: "#059669" },
  ticket: { label: "Vé & Vui chơi", color: "#7c3aed" },
  shopping: { label: "Mua sắm", color: "#d97706" },
};

export default function BudgetSplitter({
  trip,
  onUpdateTrip,
}: BudgetSplitterProps) {
  const [title, setTitle] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("VND");
  const [category, setCategory] = useState<ExpenseCategory>("food");
  const [paidById, setPaidById] = useState(trip.members[0]?.id || "");
  const [splitIds, setSplitIds] = useState<string[]>(
    trip.members.map((m) => m.id)
  );
  const [confettiKey, setConfettiKey] = useState(0);

  // Manual category budget editor
  const [editingBudgets, setEditingBudgets] = useState(false);
  const [draftBudgets, setDraftBudgets] = useState<
    Record<ExpenseCategory, number>
  >(trip.categoryBudgets);

  React.useEffect(() => {
    setDraftBudgets(trip.categoryBudgets);
  }, [trip.id, trip.categoryBudgets]);

  const handleSaveBudgets = () => {
    const cleaned: Record<ExpenseCategory, number> = {
      food: Math.max(0, Number(draftBudgets.food) || 0),
      stay: Math.max(0, Number(draftBudgets.stay) || 0),
      transport: Math.max(0, Number(draftBudgets.transport) || 0),
      ticket: Math.max(0, Number(draftBudgets.ticket) || 0),
      shopping: Math.max(0, Number(draftBudgets.shopping) || 0),
    };
    const nextTotal =
      cleaned.food +
      cleaned.stay +
      cleaned.transport +
      cleaned.ticket +
      cleaned.shopping;

    onUpdateTrip({
      ...trip,
      categoryBudgets: cleaned,
      totalBudget: nextTotal > 0 ? nextTotal : trip.totalBudget,
    });
    setEditingBudgets(false);
  };

  React.useEffect(() => {
    setSplitIds(trip.members.map((m) => m.id));
    if (!trip.members.some((m) => m.id === paidById) && trip.members[0]) {
      setPaidById(trip.members[0].id);
    }
  }, [trip.members, paidById]);

  const toggleSplitMember = (id: string) => {
    setSplitIds((prev) =>
      prev.includes(id)
        ? prev.length > 1
          ? prev.filter((x) => x !== id)
          : prev
        : [...prev, id]
    );
  };

  const totalSpent = useMemo(
    () => trip.expenses.reduce((sum, e) => sum + e.amount, 0),
    [trip.expenses]
  );

  const spentByCategory = useMemo(() => {
    const map: Record<ExpenseCategory, number> = {
      food: 0,
      stay: 0,
      transport: 0,
      ticket: 0,
      shopping: 0,
    };
    for (const e of trip.expenses) {
      map[e.category] += e.amount;
    }
    return map;
  }, [trip.expenses]);

  const { balances, transfers } = useMemo(
    () => calculateSplitwise(trip.members, trip.expenses),
    [trip.members, trip.expenses]
  );

  const percentUsed = Math.min(
    100,
    Math.round((totalSpent / Math.max(1, trip.totalBudget)) * 100)
  );

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const rawAmount = Number(amountInput.replace(/[^0-9.]/g, ""));
    if (!title.trim() || !rawAmount) return;

    const convertedVnd = Math.round(rawAmount * CURRENCY_RATES_TO_VND[currency]);

    const newExpense: Expense = {
      id: `exp-${Date.now()}`,
      title: title.trim(),
      amount: convertedVnd,
      originalAmount: rawAmount,
      currency,
      category,
      paidById: paidById || trip.members[0].id,
      splitBetweenIds: splitIds.length > 0 ? splitIds : trip.members.map((m) => m.id),
      date: new Date().toISOString().slice(0, 10),
    };

    onUpdateTrip({
      ...trip,
      expenses: [newExpense, ...trip.expenses],
    });
    setConfettiKey((k) => k + 1);
    setTitle("");
    setAmountInput("");
  };

  const handleDeleteExpense = (id: string) => {
    onUpdateTrip({
      ...trip,
      expenses: trip.expenses.filter((e) => e.id !== id),
    });
  };

  return (
    <div className="space-y-5">
      <ConfettiBurst triggerKey={confettiKey} />
      {/* Colorful Pastel 3D Tilt KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <TiltCard3D maxTilt={5} className="rounded-3xl p-5 space-y-1.5 bg-gradient-to-br from-[#FFF4EE] to-white border-[1.5px] border-orange-200/70 shadow-xs">
          <div className="text-xs text-zinc-600 font-bold flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-[#FF6B4A]" /> Tổng ngân sách dự kiến
          </div>
          <div className="font-display text-2xl font-extrabold text-zinc-900">
            {formatVND(trip.totalBudget)}
          </div>
          <div className="text-xs text-zinc-500">
            ~{formatCompactVND(Math.round(trip.totalBudget / Math.max(1, trip.members.length)))} / người ({trip.members.length} thành viên)
          </div>
        </TiltCard3D>

        <TiltCard3D maxTilt={5} className="rounded-3xl p-5 space-y-2 bg-gradient-to-br from-[#EEF2FF] to-white border-[1.5px] border-indigo-200/70 shadow-xs">
          <div className="text-xs text-zinc-600 font-bold flex items-center gap-1.5">
            <Receipt className="w-4 h-4 text-[#5B5CE6]" /> Đã chi thực tế
          </div>
          <div className="font-display text-2xl font-extrabold text-[#5B5CE6]">
            {formatVND(totalSpent)}
          </div>
          <div className="w-full h-2 rounded-full bg-indigo-100 overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentUsed}%` }}
              className={`h-full rounded-full ${
                percentUsed > 90
                  ? "bg-red-500"
                  : "bg-gradient-to-r from-[#5B5CE6] to-[#FF6B4A]"
              }`}
            />
          </div>
          <div className="text-[11px] text-zinc-600">
            Đã dùng <strong className="text-zinc-900">{percentUsed}%</strong> · Còn lại{" "}
            <strong className="text-emerald-700">
              {formatCompactVND(Math.max(0, trip.totalBudget - totalSpent))}
            </strong>
          </div>
        </TiltCard3D>

        <TiltCard3D maxTilt={5} className="rounded-3xl p-5 space-y-1.5 bg-gradient-to-br from-[#ECFDF5] to-white border-[1.5px] border-emerald-200/70 shadow-xs">
          <div className="text-xs text-zinc-600 font-bold flex items-center gap-1.5">
            <Users className="w-4 h-4 text-emerald-600" /> Trung bình mỗi người
          </div>
          <div className="font-display text-2xl font-extrabold text-zinc-900">
            {formatVND(Math.round(totalSpent / Math.max(1, trip.members.length)))}
          </div>
          <div className="text-xs text-zinc-500">
            Từ {trip.expenses.length} khoản chi đã ghi
          </div>
        </TiltCard3D>
      </div>

      {/* Category Progress + Splitwise Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Category Budget Comparison + Expense History */}
        <div className="lg:col-span-7 space-y-5">
          <div className="clean-card rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Dự kiến vs Thực tế theo hạng mục
              </h3>
              {editingBudgets ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftBudgets(trip.categoryBudgets);
                      setEditingBudgets(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                  >
                    Huỷ
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveBudgets}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#5B5CE6] hover:bg-[#4F46E5] text-white text-xs font-bold cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Lưu
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setEditingBudgets(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-[#EEF2FF] text-slate-700 hover:text-[#5B5CE6] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Pencil className="w-3 h-3" /> Chỉnh thủ công
                </button>
              )}
            </div>

            {editingBudgets ? (
              <div className="space-y-2.5">
                {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => {
                  const meta = CATEGORY_META[cat];
                  return (
                    <div
                      key={cat}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-200/70"
                    >
                      <span className="text-xs font-semibold text-slate-700 flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        {meta.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          step={50000}
                          value={draftBudgets[cat] ?? 0}
                          onChange={(e) =>
                            setDraftBudgets((prev) => ({
                              ...prev,
                              [cat]: Number(e.target.value),
                            }))
                          }
                          className="w-32 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-xs font-bold text-right text-slate-900 focus:outline-none focus:border-[#5B5CE6]"
                        />
                        <span className="text-[11px] font-semibold text-slate-500">
                          đ
                        </span>
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                  <span className="font-semibold text-slate-500">
                    Tổng ngân sách mới sau khi lưu:
                  </span>
                  <strong className="text-[#5B5CE6] text-sm">
                    {formatVND(
                      (Object.values(draftBudgets) as number[]).reduce(
                        (s, v) => s + (Number(v) || 0),
                        0
                      )
                    )}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => {
                  const meta = CATEGORY_META[cat];
                  const budget = trip.categoryBudgets[cat] || 0;
                  const spent = spentByCategory[cat] || 0;
                  const pct =
                    budget > 0
                      ? Math.min(100, Math.round((spent / budget) * 100))
                      : spent > 0
                      ? 100
                      : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: meta.color }}
                          />
                          {meta.label}
                        </span>
                        <span className="text-slate-500">
                          <strong className="text-slate-900">
                            {formatCompactVND(spent)}
                          </strong>{" "}
                          / {formatCompactVND(budget)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: meta.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Expense List */}
          <div className="clean-card rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-slate-900">
              Lịch sử chi tiêu ({trip.expenses.length})
            </h3>
            {trip.expenses.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Chưa có khoản chi nào. Thêm khoản chi đầu tiên ở khung bên phải.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {trip.expenses.map((exp) => {
                  const meta = CATEGORY_META[exp.category];
                  const payer = trip.members.find((m) => m.id === exp.paidById);
                  return (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {exp.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            <strong className="text-slate-700">{payer?.name}</strong> đã trả · {meta.label} · chia {exp.splitBetweenIds.length} người
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-bold text-slate-900">
                          {formatVND(exp.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Quick Add Expense + Splitwise Settlement */}
        <div className="lg:col-span-5 space-y-5">
          <form
            onSubmit={handleAddExpense}
            className="clean-card rounded-2xl p-5 space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Ghi chi tiêu nhanh
            </h3>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="VD: Trà sữa, thuê xe máy, vé cáp treo..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#0284c7]"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                required
                min={1}
                step="any"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={`Số tiền (${currency})`}
                className="col-span-2 w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 font-semibold focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              >
                <option value="VND">🇻🇳 VND</option>
                <option value="USD">🇺🇸 USD</option>
                <option value="JPY">🇯🇵 JPY</option>
                <option value="THB">🇹🇭 THB</option>
                <option value="KRW">🇰🇷 KRW</option>
              </select>
            </div>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
            >
              {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].label}
                </option>
              ))}
            </select>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1.5">
                Chia cho ai? ({splitIds.length}/{trip.members.length} người)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {trip.members.map((m) => {
                  const selected = splitIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleSplitMember(m.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer border ${
                        selected
                          ? "bg-[#EEF2FF] text-[#5B5CE6] border-indigo-300"
                          : "bg-white text-slate-400 border-slate-200 line-through"
                      }`}
                    >
                      {m.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1.5">
                Người ứng tiền
              </label>
              <div className="flex flex-wrap gap-1.5">
                {trip.members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaidById(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer border ${
                      paidById === m.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="tactile-btn w-full py-2.5 rounded-2xl bg-[#FF6B4A] hover:bg-[#F25A38] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Thêm & Tự động chia đều
            </button>
          </form>

          {/* Splitwise Settlement Card */}
          <div className="clean-card rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Chia tiền nhóm (Kiểu Splitwise)
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Tự động tối giản số lượt chuyển khoản
              </p>
            </div>

            {/* Member Net Balances (Semantic green/red only for money delta) */}
            <div className="grid grid-cols-2 gap-2">
              {trip.members.map((m) => {
                const bal = Math.round(balances[m.id] || 0);
                return (
                  <div
                    key={m.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-100"
                  >
                    <div className="text-xs font-semibold text-slate-700">
                      {m.name}
                    </div>
                    <div
                      className={`text-xs font-bold mt-0.5 ${
                        bal > 0
                          ? "text-emerald-600"
                          : bal < 0
                          ? "text-red-600"
                          : "text-slate-400"
                      }`}
                    >
                      {bal > 0
                        ? `Được nhận +${formatCompactVND(bal)}`
                        : bal < 0
                        ? `Cần trả -${formatCompactVND(-bal)}`
                        : "Hòa 0đ"}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Optimal Transfers */}
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Gợi ý chốt sổ nhanh
              </div>
              {transfers.length === 0 ? (
                <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center justify-center gap-1.5 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  Cả nhóm đã sòng phẳng!
                </div>
              ) : (
                transfers.map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <span>{t.from.name}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                      <span>{t.to.name}</span>
                    </div>
                    <span className="font-bold text-[#ea580c]">
                      {formatVND(t.amount)}
                    </span>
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
