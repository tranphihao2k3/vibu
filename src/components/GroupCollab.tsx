"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  CheckSquare,
  Download,
  Loader2,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Send,
  Share2,
  Sparkles,
  Square,
  Trash2,
  UserPlus,
  Vote,
  X,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import {
  ChecklistItem,
  ChatMessage,
  Trip,
  TripMember,
  TripPoll,
} from "@/types/wandr";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";

interface RealProfileResult {
  id: string;
  display_name: string;
  avatar: string;
  email?: string | null;
  phone?: string | null;
  username?: string | null;
}

interface GroupCollabProps {
  trip: Trip;
  authUser: User | null;
  onUpdateTrip: (next: Trip) => void;
}

const AVATARS = ["😎", "🦋", "⚡", "🍓", "🦊", "🧸", "🐼", "🚀"];
const MEMBER_COLORS = ["#5B5CE6", "#FF6B4A", "#10B981", "#F59E0B", "#EC4899"];

const STARTER_CHECKLIST_TEMPLATES = [
  "CCCD / Hộ chiếu / Bằng lái xe",
  "Sạc dự phòng + dây sạc",
  "Áo khoác / Đồ cá nhân",
  "Thuốc cá nhân & đồ y tế cơ bản",
];

const LEGACY_DEMO_MSG_IDS = new Set(["msg-1", "msg-2", "msg-3"]);
const LEGACY_DEMO_POLL_IDS = new Set(["poll-1", "poll-2"]);
const LEGACY_DEMO_CHK_IDS = new Set(["c1", "c2", "c3", "c4", "c5", "c6"]);

export default function GroupCollab({
  trip,
  authUser,
  onUpdateTrip,
}: GroupCollabProps) {
  const polls = (trip.polls ?? []).filter((p) => !LEGACY_DEMO_POLL_IDS.has(p.id));
  const messages = (trip.messages ?? []).filter(
    (m) => !LEGACY_DEMO_MSG_IDS.has(m.id)
  );
  const checklist = (trip.checklist ?? []).filter(
    (c) => !LEGACY_DEMO_CHK_IDS.has(c.id)
  );

  const [copiedLink, setCopiedLink] = useState(false);

  // Real Supabase profile lookup state
  const [memberQuery, setMemberQuery] = useState("");
  const [searchingProfiles, setSearchingProfiles] = useState(false);
  const [foundProfiles, setFoundProfiles] = useState<RealProfileResult[]>([]);
  const [searchTouched, setSearchTouched] = useState(false);

  // Logged-in real user identity for Chat & Vote
  const currentUserMember: TripMember = authUser
    ? {
        id: authUser.id,
        name:
          authUser.user_metadata?.full_name ||
          authUser.user_metadata?.name ||
          authUser.email?.split("@")[0] ||
          "Thành viên",
        avatar:
          authUser.user_metadata?.avatar_url ||
          authUser.user_metadata?.picture ||
          "😎",
        role: "member",
        color: "#5B5CE6",
      }
    : trip.members[0] || {
        id: "guest",
        name: "Khách",
        avatar: "😎",
        role: "member",
        color: "#5B5CE6",
      };

  // Search REAL registered accounts in Supabase `profiles`
  useEffect(() => {
    const q = memberQuery.trim();
    if (q.length < 2 || !supabase || !isSupabaseConfigured) {
      setFoundProfiles([]);
      setSearchingProfiles(false);
      setSearchTouched(false);
      return;
    }

    let cancelled = false;
    setSearchingProfiles(true);
    const timer = setTimeout(async () => {
      try {
        const cleanQ = q.replace(/^@+/, "");
        const { data } = await supabase!
          .from("profiles")
          .select("id,display_name,avatar,email,phone,username")
          .or(
            `display_name.ilike.%${cleanQ}%,email.ilike.%${cleanQ}%,phone.ilike.%${cleanQ}%,username.ilike.%${cleanQ}%`
          )
          .limit(6);
        if (!cancelled) {
          setFoundProfiles((data as RealProfileResult[]) || []);
          setSearchTouched(true);
        }
      } finally {
        if (!cancelled) setSearchingProfiles(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [memberQuery]);

  // Poll creation
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptA, setPollOptA] = useState("");
  const [pollOptB, setPollOptB] = useState("");
  const [showPollForm, setShowPollForm] = useState(false);

  // Chat input
  const [chatText, setChatText] = useState("");

  // Checklist input
  const [newItemLabel, setNewItemLabel] = useState("");
  const [newItemAssignee, setNewItemAssignee] = useState("Cả nhóm");

  const activeMember = currentUserMember;

  const handleCopyInviteLink = async () => {
    const shareUrl = `${window.location.origin}/?join=${encodeURIComponent(
      trip.id
    )}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Ignore clipboard error
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(trip, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `vivu-${trip.destination.toLowerCase().replace(/\s+/g, "-")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isProfileAlreadyInTrip = (profile: RealProfileResult) => {
    const isSelf = Boolean(authUser && profile.id === authUser.id);
    const matchesById = trip.members.some((m) => m.id === profile.id);
    const profNameNorm = profile.display_name.trim().toLowerCase();
    const matchesOwnerByName = trip.members.some(
      (m) =>
        m.role === "owner" &&
        profNameNorm.length > 0 &&
        m.name.trim().toLowerCase() === profNameNorm
    );
    return isSelf || matchesById || matchesOwnerByName;
  };

  const handleAddRealProfile = (profile: RealProfileResult) => {
    if (isProfileAlreadyInTrip(profile)) {
      setMemberQuery("");
      setFoundProfiles([]);
      setSearchTouched(false);
      return;
    }
    const member: TripMember = {
      id: profile.id,
      name: profile.display_name,
      avatar: profile.avatar || AVATARS[trip.members.length % AVATARS.length],
      role: "member",
      color: MEMBER_COLORS[trip.members.length % MEMBER_COLORS.length],
    };
    onUpdateTrip({ ...trip, members: [...trip.members, member] });
    setMemberQuery("");
    setFoundProfiles([]);
    setSearchTouched(false);
  };

  const handleRemoveMember = (memberId: string) => {
    if (trip.members.length <= 1) return;
    onUpdateTrip({
      ...trip,
      members: trip.members.filter((m) => m.id !== memberId),
    });
  };

  const handleVote = (pollId: string, optionId: string) => {
    const uid = activeMember?.id || "owner";
    const nextPolls: TripPoll[] = polls.map((p) => {
      if (p.id !== pollId) return p;
      return {
        ...p,
        options: p.options.map((opt) => {
          const withoutMe = opt.votes.filter((v) => v !== uid);
          if (opt.id !== optionId) return { ...opt, votes: withoutMe };
          const alreadyVoted = opt.votes.includes(uid);
          return {
            ...opt,
            votes: alreadyVoted ? withoutMe : [...withoutMe, uid],
          };
        }),
      };
    });
    onUpdateTrip({ ...trip, polls: nextPolls });
  };

  const handleCreatePoll = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pollQuestion.trim() || !pollOptA.trim() || !pollOptB.trim()) return;
    const created: TripPoll = {
      id: `poll-${Date.now()}`,
      question: pollQuestion.trim(),
      createdBy: activeMember?.name || "Chủ trip",
      options: [
        { id: `o-${Date.now()}-1`, label: pollOptA.trim(), votes: [] },
        { id: `o-${Date.now()}-2`, label: pollOptB.trim(), votes: [] },
      ],
    };
    onUpdateTrip({ ...trip, polls: [created, ...polls] });
    setPollQuestion("");
    setPollOptA("");
    setPollOptB("");
    setShowPollForm(false);
  };

  const handleDeletePoll = (pollId: string) => {
    onUpdateTrip({ ...trip, polls: polls.filter((p) => p.id !== pollId) });
  };

  const handleSendMessage = (textToSend?: string) => {
    const content = (textToSend ?? chatText).trim();
    if (!content) return;
    const msg: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: activeMember?.id || "owner",
      senderName: activeMember?.name || "Chủ trip",
      senderAvatar: activeMember?.avatar || "😎",
      text: content,
      time: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    onUpdateTrip({ ...trip, messages: [...messages, msg] });
    if (!textToSend) setChatText("");
  };

  const handleClearChat = () => {
    onUpdateTrip({ ...trip, messages: [] });
  };

  const handleToggleChecklist = (id: string) => {
    const next: ChecklistItem[] = checklist.map((item) =>
      item.id === id ? { ...item, checked: !item.checked } : item
    );
    onUpdateTrip({ ...trip, checklist: next });
  };

  const handleAddChecklist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemLabel.trim()) return;
    const item: ChecklistItem = {
      id: `chk-${Date.now()}`,
      label: newItemLabel.trim(),
      category: "khac",
      assignedTo: newItemAssignee,
      checked: false,
    };
    onUpdateTrip({ ...trip, checklist: [item, ...checklist] });
    setNewItemLabel("");
  };

  const handleAddStarterChecklist = () => {
    const items: ChecklistItem[] = STARTER_CHECKLIST_TEMPLATES.map(
      (label, idx) => ({
        id: `chk-starter-${Date.now()}-${idx}`,
        label,
        category: "do_ca_nhan",
        assignedTo: "Cả nhóm",
        checked: false,
      })
    );
    onUpdateTrip({ ...trip, checklist: [...items, ...checklist] });
  };

  const handleDeleteChecklist = (id: string) => {
    onUpdateTrip({
      ...trip,
      checklist: checklist.filter((c) => c.id !== id),
    });
  };

  const checkedCount = checklist.filter((c) => c.checked).length;
  const checklistPct =
    checklist.length > 0
      ? Math.round((checkedCount / checklist.length) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Bar: Invite Friends, Members & Export */}
      <div className="clean-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2.5 flex-1">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#5B5CE6]">
            Thành viên cùng đi ({trip.members.length}) · Chỉ thêm tài khoản ViVu thật
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {trip.members.map((m) => (
              <div
                key={m.id}
                className={`pl-2.5 pr-2 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                  authUser?.id === m.id
                    ? "bg-zinc-900 text-white border-zinc-900"
                    : "bg-white text-zinc-700 border-zinc-200"
                }`}
              >
                {m.avatar?.startsWith("http") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.avatar}
                    alt={m.name}
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover"
                  />
                ) : (
                  <span>{m.avatar}</span>
                )}
                <span>{m.name}</span>
                {m.role === "owner" && (
                  <span className="text-[10px] opacity-75">(Chủ)</span>
                )}
                {trip.members.length > 1 && m.role !== "owner" && (
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m.id)}
                    title="Xoá thành viên khỏi chuyến đi"
                    className="p-0.5 rounded-full hover:bg-red-500/20 hover:text-red-500 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}

            {/* Real Account Lookup Input */}
            <div className="relative w-full sm:w-auto">
              <div className="relative flex items-center">
                {searchingProfiles ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#5B5CE6] absolute left-3" />
                ) : (
                  <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3" />
                )}
                <input
                  type="text"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="Tìm Tên, SĐT, @username hoặc Email..."
                  className="w-full sm:w-64 pl-8 pr-3 py-2 sm:py-1.5 rounded-full bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                />
              </div>

              {/* Search Dropdown of Real Registered Profiles */}
              {(foundProfiles.length > 0 || (searchTouched && !searchingProfiles)) && (
                <div className="absolute left-0 right-0 sm:right-auto top-full mt-1.5 sm:w-72 rounded-2xl bg-white border border-zinc-200 shadow-xl z-30 p-1.5 space-y-1">
                  {foundProfiles.length === 0 ? (
                    <div className="p-2.5 text-[11px] text-zinc-500 leading-relaxed">
                      Không tìm thấy tài khoản ViVu khớp &ldquo;{memberQuery}&rdquo;. Hãy bấm{" "}
                      <strong>Copy link mời nhóm</strong> để bạn ấy đăng nhập trước nhé!
                    </div>
                  ) : (
                    foundProfiles.map((prof) => {
                      const isSelf = Boolean(authUser && prof.id === authUser.id);
                      const alreadyIn = isProfileAlreadyInTrip(prof);
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          disabled={alreadyIn}
                          onClick={() => handleAddRealProfile(prof)}
                          className="w-full p-2 rounded-xl hover:bg-[#EEF2FF] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {prof.avatar?.startsWith("http") ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={prof.avatar}
                                alt={prof.display_name}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 rounded-full object-cover shrink-0"
                              />
                            ) : (
                              <span className="w-7 h-7 rounded-full bg-zinc-100 flex items-center justify-center text-sm shrink-0">
                                {prof.avatar || "😎"}
                              </span>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-zinc-900 truncate">
                                {prof.display_name}{" "}
                                {prof.username && (
                                  <span className="font-medium text-[#5B5CE6]">
                                    @{prof.username}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-zinc-500 truncate">
                                {[prof.phone, prof.email]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-[#5B5CE6] shrink-0 inline-flex items-center gap-0.5">
                            {isSelf ? "Bạn (Chủ)" : alreadyIn ? "Đã có" : <><UserPlus className="w-3 h-3" /> Thêm</>}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyInviteLink}
            className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5" /> Đã copy link mời!
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5" /> Copy link mời nhóm
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Xuất JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white hover:bg-zinc-50 border border-zinc-200 text-zinc-700 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> In / Lưu PDF
          </button>
        </div>
      </div>

      {/* Main 3-Column Collaboration Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Polls */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold text-zinc-900 flex items-center gap-1.5">
              <Vote className="w-4 h-4 text-[#FF6B4A]" /> Bình chọn trong nhóm
            </h3>
            <button
              type="button"
              onClick={() => setShowPollForm((v) => !v)}
              className="text-xs font-bold text-[#5B5CE6] hover:underline cursor-pointer"
            >
              {showPollForm ? "Đóng" : "+ Tạo bình chọn"}
            </button>
          </div>

          {showPollForm && (
            <form
              onSubmit={handleCreatePoll}
              className="clean-card rounded-3xl p-4 space-y-2.5"
            >
              <input
                type="text"
                required
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Câu hỏi bình chọn (vd: Tối nay ăn gì?)"
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />
              <input
                type="text"
                required
                value={pollOptA}
                onChange={(e) => setPollOptA(e.target.value)}
                placeholder="Lựa chọn 1..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />
              <input
                type="text"
                required
                value={pollOptB}
                onChange={(e) => setPollOptB(e.target.value)}
                placeholder="Lựa chọn 2..."
                className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
              />
              <button
                type="submit"
                className="tactile-btn w-full py-2 rounded-xl bg-[#FF6B4A] text-white text-xs font-bold cursor-pointer"
              >
                Đăng bình chọn
              </button>
            </form>
          )}

          {polls.length === 0 ? (
            <div className="clean-card rounded-3xl p-6 text-center space-y-2 border-dashed">
              <p className="text-xs font-bold text-zinc-700">
                Chưa có bình chọn nào cho chuyến này
              </p>
              <p className="text-[11px] text-zinc-500">
                Tạo bình chọn để cả nhóm chốt quán ăn, giờ đi hoặc điểm check-in.
              </p>
              <button
                type="button"
                onClick={() => setShowPollForm(true)}
                className="mt-1 px-3.5 py-1.5 rounded-xl bg-[#EEF2FF] text-[#5B5CE6] text-xs font-bold cursor-pointer hover:bg-[#5B5CE6] hover:text-white transition-colors"
              >
                + Tạo bình chọn đầu tiên
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {polls.map((poll) => {
                const totalVotes = poll.options.reduce(
                  (sum, o) => sum + o.votes.length,
                  0
                );
                return (
                  <div
                    key={poll.id}
                    className="clean-card rounded-3xl p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-zinc-900">
                          {poll.question}
                        </div>
                        <div className="text-[11px] text-zinc-500 mt-0.5">
                          Tạo bởi {poll.createdBy} · {totalVotes} lượt chọn
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeletePoll(poll.id)}
                        className="p-1 text-zinc-400 hover:text-red-500 cursor-pointer"
                        title="Xoá bình chọn"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2">
                      {poll.options.map((opt) => {
                        const pct =
                          totalVotes > 0
                            ? Math.round((opt.votes.length / totalVotes) * 100)
                            : 0;
                        const votedByMe = opt.votes.includes(
                          activeMember?.id || "owner"
                        );
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleVote(poll.id, opt.id)}
                            className={`relative w-full text-left p-2.5 rounded-2xl border overflow-hidden transition-colors cursor-pointer ${
                              votedByMe
                                ? "border-[#5B5CE6] bg-[#EEF2FF]/60"
                                : "border-zinc-200 bg-zinc-50/70 hover:border-zinc-300"
                            }`}
                          >
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              className="absolute inset-y-0 left-0 bg-[#5B5CE6]/12"
                            />
                            <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                              <span className="font-semibold text-zinc-900">
                                {opt.label}
                              </span>
                              <span className="font-bold text-[#5B5CE6] shrink-0">
                                {pct}% ({opt.votes.length})
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Middle: Trip Mini Chat */}
        <div className="lg:col-span-4 flex flex-col clean-card rounded-3xl p-4 h-[410px] lg:h-[520px]">
          <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
            <h3 className="font-display text-sm font-extrabold text-zinc-900 flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-[#5B5CE6]" /> Chat nhóm chuyến đi
            </h3>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-zinc-500">
                <strong>{activeMember?.name}</strong>
              </span>
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  title="Xoá toàn bộ lịch sử chat"
                  className="p-1 rounded-lg text-zinc-400 hover:text-red-500 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-3 space-y-3 pr-1">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-4 text-xs text-zinc-400 space-y-1">
                <MessageCircle className="w-7 h-7 text-zinc-300" />
                <p className="font-semibold text-zinc-600">
                  Chưa có tin nhắn nào
                </p>
                <p>Gửi tin nhắn đầu tiên để bàn lịch trình cùng cả nhóm.</p>
              </div>
            ) : (
              messages.map((m) => {
                const isMe = m.senderId === activeMember?.id;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${
                      isMe ? "items-end" : "items-start"
                    }`}
                  >
                    <span className="text-[10px] text-zinc-400 mb-1 px-1 flex items-center gap-1.5">
                      {m.senderAvatar?.startsWith("http") ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.senderAvatar}
                          alt={m.senderName}
                          referrerPolicy="no-referrer"
                          className="w-4 h-4 rounded-full object-cover"
                        />
                      ) : (
                        <span>{m.senderAvatar}</span>
                      )}
                      <span>
                        {m.senderName} · {m.time}
                      </span>
                    </span>
                    <div
                      className={`max-w-[85%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${
                        isMe
                          ? "bg-[#5B5CE6] text-white rounded-br-sm"
                          : "bg-zinc-100 text-zinc-800 rounded-bl-sm"
                      }`}
                    >
                      {m.text}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Reactions */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-2 border-t border-zinc-100">
            {["Chốt đơn 🔥", "Ok luôn 👌", "Đói quá 🍜", "Đợi xíu 🛵"].map(
              (quick) => (
                <button
                  key={quick}
                  type="button"
                  onClick={() => handleSendMessage(quick)}
                  className="shrink-0 px-2.5 py-1 rounded-full bg-zinc-100 hover:bg-[#FFF4EE] text-[11px] font-semibold text-zinc-700 cursor-pointer"
                >
                  {quick}
                </button>
              )
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="flex items-center gap-2 pt-1"
          >
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn gì đó cho hội bạn..."
              className="flex-1 px-3.5 py-2.5 rounded-2xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
            />
            <button
              type="submit"
              className="p-2.5 rounded-2xl bg-[#FF6B4A] hover:bg-[#F25A38] text-white cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Right: Packing Checklist */}
        <div className="lg:col-span-3 clean-card rounded-3xl p-4 flex flex-col gap-3 h-[410px] lg:h-[520px]">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-extrabold text-zinc-900">
                Checklist đồ mang
              </h3>
              <span className="text-xs font-bold text-emerald-600">
                {checkedCount}/{checklist.length}
              </span>
            </div>
            <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${checklistPct}%` }}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
            {checklist.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-2 space-y-2">
                <p className="text-xs font-semibold text-zinc-600">
                  Checklist đang trống
                </p>
                <button
                  type="button"
                  onClick={handleAddStarterChecklist}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold hover:bg-emerald-100 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" /> Thêm 4 món cơ bản
                </button>
              </div>
            ) : (
              checklist.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 p-2.5 rounded-2xl bg-zinc-50/80 hover:bg-zinc-100/80 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleChecklist(item.id)}
                    className="flex items-start gap-2 text-left flex-1 cursor-pointer"
                  >
                    {item.checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div
                        className={`text-xs font-semibold ${
                          item.checked
                            ? "line-through text-zinc-400"
                            : "text-zinc-800"
                        }`}
                      >
                        {item.label}
                      </div>
                      {item.assignedTo && (
                        <div className="text-[10px] text-zinc-500">
                          Phụ trách: {item.assignedTo}
                        </div>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteChecklist(item.id)}
                    className="text-zinc-400 hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddChecklist}
            className="space-y-1.5 pt-2 border-t border-zinc-100"
          >
            <input
              type="text"
              value={newItemLabel}
              onChange={(e) => setNewItemLabel(e.target.value)}
              placeholder="+ Thêm đồ cần mang..."
              className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-emerald-500"
            />
            <div className="flex items-center gap-1.5">
              <select
                value={newItemAssignee}
                onChange={(e) => setNewItemAssignee(e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-xl bg-zinc-50 border border-zinc-200 text-[11px] text-zinc-700"
              >
                <option value="Cả nhóm">Cả nhóm</option>
                {trip.members.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
