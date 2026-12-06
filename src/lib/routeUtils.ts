import {
  DebtTransfer,
  DayPlan,
  Expense,
  RouteMode,
  SmartAlert,
  Stop,
  TripMember,
} from "@/types/wandr";

/**
 * Khoảng cách Haversine (km) giữa 2 toạ độ
 */
export function getDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

/**
 * Ước tính thời gian đi xe máy/ô tô (phút)
 */
export function estimateTravelMin(km: number): number {
  if (km <= 0.2) return 3;
  // Tốc độ trung bình trong khu du lịch ~28km/h
  return Math.max(5, Math.round((km / 28) * 60));
}

export function getDayTotalDistance(stops: Stop[]): number {
  let total = 0;
  for (let i = 0; i < stops.length - 1; i++) {
    total += getDistanceKm(
      stops[i].lat,
      stops[i].lng,
      stops[i + 1].lat,
      stops[i + 1].lng
    );
  }
  return Math.round(total * 10) / 10;
}

/**
 * Tạo cảnh báo thông minh cho toàn bộ lịch trình
 */
export function analyzeTripAlerts(days: DayPlan[]): SmartAlert[] {
  const alerts: SmartAlert[] = [];
  const weekdayNames = [
    "Chủ Nhật",
    "Thứ 2",
    "Thứ 3",
    "Thứ 4",
    "Thứ 5",
    "Thứ 6",
    "Thứ 7",
  ];

  for (const day of days) {
    // 1. Kiểm tra giờ/ngày đóng cửa
    for (const stop of day.stops) {
      if (stop.closedDay !== undefined && stop.closedDay === day.weekday) {
        alerts.push({
          id: `closed-${day.id}-${stop.stopId}`,
          type: "danger",
          dayNumber: day.dayNumber,
          message: `Ngày ${day.dayNumber} (${weekdayNames[day.weekday]}): "${stop.name}" đóng cửa vào ${weekdayNames[stop.closedDay]}! Nên đổi sang ngày khác.`,
        });
      }
    }

    // 2. Kiểm tra mật độ điểm đến quá dày
    if (day.stops.length >= 5) {
      alerts.push({
        id: `packed-${day.id}`,
        type: "warning",
        dayNumber: day.dayNumber,
        message: `Ngày ${day.dayNumber} có ${day.stops.length} điểm dừng — hơi dày, dễ mệt nếu di chuyển nhiều.`,
      });
    }

    // 3. Kiểm tra 2 điểm liền kề cách nhau quá xa (> 12km)
    for (let i = 0; i < day.stops.length - 1; i++) {
      const a = day.stops[i];
      const b = day.stops[i + 1];
      const km = getDistanceKm(a.lat, a.lng, b.lat, b.lng);
      if (km >= 12) {
        const mins = estimateTravelMin(km);
        alerts.push({
          id: `far-${day.id}-${a.stopId}-${b.stopId}`,
          type: "tip",
          dayNumber: day.dayNumber,
          message: `Ngày ${day.dayNumber}: "${a.name}" → "${b.name}" cách nhau ${km} km (~${mins} phút). Bấm "Tối ưu lộ trình" để gom cụm gần nhau.`,
        });
      }
    }
  }

  return alerts;
}

/**
 * Tối ưu thứ tự các điểm dừng trong 1 ngày theo chế độ người dùng chọn
 */
export function optimizeDayStops(stops: Stop[], mode: RouteMode): Stop[] {
  if (stops.length <= 2) return stops;

  const list = [...stops];

  if (mode === "save_money") {
    // Ưu tiên điểm rẻ/miễn phí trước, sau đó gần nhau
    list.sort((a, b) => a.estimatedCost - b.estimatedCost);
  } else if (mode === "popular") {
    // Ưu tiên điểm có điểm Wandr + sống ảo cao nhất trước
    list.sort(
      (a, b) =>
        b.ratingWandr + b.vibeScore - (a.ratingWandr + a.vibeScore)
    );
  } else {
    // save_time hoặc less_travel: Nearest-Neighbor từ điểm đầu tiên
    const ordered: Stop[] = [list[0]];
    const remaining = list.slice(1);

    while (remaining.length > 0) {
      const current = ordered[ordered.length - 1];
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < remaining.length; i++) {
        const d = getDistanceKm(
          current.lat,
          current.lng,
          remaining[i].lat,
          remaining[i].lng
        );
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      ordered.push(remaining.splice(bestIdx, 1)[0]);
    }
    return reassignStartTimes(ordered);
  }

  return reassignStartTimes(list);
}

function reassignStartTimes(stops: Stop[]): Stop[] {
  let minutes = 8 * 60 + 30; // 08:30
  return stops.map((stop, index) => {
    if (index > 0) {
      const prev = stops[index - 1];
      const km = getDistanceKm(prev.lat, prev.lng, stop.lat, stop.lng);
      minutes += prev.durationMin + estimateTravelMin(km);
    }
    const hh = String(Math.min(22, Math.floor(minutes / 60))).padStart(2, "0");
    const mm = String(minutes % 60).padStart(2, "0");
    return {
      ...stop,
      startTime: `${hh}:${mm}`,
    };
  });
}

/**
 * Thuật toán chia tiền nhóm kiểu Splitwise (tối giản số lượt chuyển khoản)
 */
export function calculateSplitwise(
  members: TripMember[],
  expenses: Expense[]
): {
  balances: Record<string, number>;
  transfers: DebtTransfer[];
} {
  const balances: Record<string, number> = {};
  for (const m of members) {
    balances[m.id] = 0;
  }

  for (const exp of expenses) {
    if (exp.splitBetweenIds.length === 0) continue;
    const share = exp.amount / exp.splitBetweenIds.length;
    balances[exp.paidById] = (balances[exp.paidById] || 0) + exp.amount;
    for (const uid of exp.splitBetweenIds) {
      balances[uid] = (balances[uid] || 0) - share;
    }
  }

  const debtors: { member: TripMember; amount: number }[] = [];
  const creditors: { member: TripMember; amount: number }[] = [];

  for (const m of members) {
    const bal = Math.round(balances[m.id] || 0);
    if (bal < -1000) {
      debtors.push({ member: m, amount: -bal });
    } else if (bal > 1000) {
      creditors.push({ member: m, amount: bal });
    }
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const transfers: DebtTransfer[] = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    if (pay > 0) {
      transfers.push({
        from: debtors[i].member,
        to: creditors[j].member,
        amount: Math.round(pay),
      });
    }
    debtors[i].amount -= pay;
    creditors[j].amount -= pay;
    if (debtors[i].amount <= 1000) i++;
    if (creditors[j].amount <= 1000) j++;
  }

  return { balances, transfers };
}

export function formatVND(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatCompactVND(amount: number): string {
  if (Math.abs(amount) >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(".0", "")}M`;
  }
  if (Math.abs(amount) >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
}
