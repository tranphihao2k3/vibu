"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AtSign,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  Mail,
  Lock,
  Phone,
  Save,
  User as UserIcon,
  X,
  CheckCircle2,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabaseClient";

interface AuthModalProps {
  open: boolean;
  user: User | null;
  onClose: () => void;
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.971H15.83c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z" />
    </svg>
  );
}

export default function AuthModal({ open, user, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loadingProvider, setLoadingProvider] = useState<
    "email" | "google" | "facebook" | null
  >(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  // Editable Profile fields (synced with Supabase `profiles`)
  const [profileName, setProfileName] = useState("");
  const [profileUsername, setProfileUsername] = useState("");
  const [profilePhone, setProfilePhone] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedMsg, setProfileSavedMsg] = useState<string | null>(null);

  const userDisplayName =
    profileName ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "ViVu User";
  const userAvatarUrl =
    user?.user_metadata?.avatar_url || user?.user_metadata?.picture || null;
  const userProvider = user?.app_metadata?.provider || "email";

  React.useEffect(() => {
    setImgFailed(false);
  }, [userAvatarUrl]);

  // Load existing profile fields when modal opens
  React.useEffect(() => {
    if (!open || !user || !supabase) return;
    setProfileSavedMsg(null);
    setErrorMsg(null);

    const fallbackName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split("@")[0] ||
      "";
    setProfileName(fallbackName);

    supabase
      .from("profiles")
      .select("display_name,username,phone")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          if (data.display_name) setProfileName(data.display_name);
          setProfileUsername(data.username || "");
          setProfilePhone(data.phone || "");
        }
      });
  }, [open, user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !supabase) return;
    setSavingProfile(true);
    setErrorMsg(null);
    setProfileSavedMsg(null);

    const cleanName = profileName.trim() || userDisplayName;
    const cleanUsername = profileUsername
      .trim()
      .replace(/^@+/, "")
      .replace(/\s+/g, "")
      .toLowerCase();
    const cleanPhone = profilePhone.trim();

    try {
      const { error } = await supabase.from("profiles").upsert(
        {
          id: user.id,
          display_name: cleanName,
          username: cleanUsername || null,
          phone: cleanPhone || null,
          email: user.email || null,
          avatar: userAvatarUrl || "😎",
        },
        { onConflict: "id" }
      );
      if (error) throw error;

      // Also update Auth user_metadata so Header updates immediately
      await supabase.auth.updateUser({
        data: { full_name: cleanName },
      });

      setProfileUsername(cleanUsername);
      setProfileSavedMsg(
        "Đã lưu hồ sơ! Bạn bè giờ có thể tìm bạn bằng Tên, SĐT hoặc @username."
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Không lưu được hồ sơ. Kiểm tra xem đã chạy file admin_schema.sql trên Supabase chưa nhé."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoadingProvider("email");
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (error) throw error;
        setSuccessMsg(
          "Đăng ký thành công! Kiểm tra email để xác nhận hoặc đăng nhập ngay."
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        onClose();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Đăng nhập thất bại, thử lại nhé."
      );
    } finally {
      setLoadingProvider(null);
    }
  };

  const handleOAuthLogin = async (provider: "google" | "facebook") => {
    if (!supabase) return;
    setLoadingProvider(provider);
    setErrorMsg(null);
    setSuccessMsg(null);

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        scopes: provider === "facebook" ? "public_profile,email" : undefined,
      },
    });

    if (error) {
      const msg = error.message.toLowerCase().includes("provider is not enabled")
        ? `Cổng đăng nhập ${
            provider === "google" ? "Google" : "Facebook"
          } chưa được bật trên Supabase Dashboard (Authentication → Providers).`
        : error.message;
      setErrorMsg(msg);
      setLoadingProvider(null);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            className="w-full max-w-md rounded-3xl bg-white border border-zinc-200 p-6 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                    isSupabaseConfigured
                      ? "bg-[#EEF2FF] text-[#5B5CE6]"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  {isSupabaseConfigured ? (
                    <Cloud className="w-5 h-5" />
                  ) : (
                    <CloudOff className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-zinc-900">
                    {user ? "Tài khoản ViVu Cloud" : "Đăng nhập ViVu"}
                  </h2>
                  <p className="text-xs text-zinc-500">
                    {isSupabaseConfigured
                      ? "Đồng bộ lịch trình & chia tiền nhóm trên mọi thiết bị"
                      : "Đang chạy chế độ Local (chưa điền Supabase Key)"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full hover:bg-zinc-100 text-zinc-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isSupabaseConfigured ? (
              <div className="space-y-3 text-xs text-zinc-700 bg-zinc-50 border border-zinc-200 rounded-2xl p-4 leading-relaxed">
                <p className="font-bold text-zinc-900">
                  Chưa phát hiện biến môi trường Supabase trong <code>.env.local</code>.
                </p>
                <p>
                  Hãy điền <code>NEXT_PUBLIC_SUPABASE_URL</code> và{" "}
                  <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> rồi khởi động lại server.
                </p>
              </div>
            ) : user ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#ECFDF5] border border-emerald-200 flex items-center gap-3.5">
                  {userAvatarUrl && !imgFailed ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={userAvatarUrl}
                      alt={userDisplayName}
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-12 h-12 rounded-2xl object-cover border border-white shadow-xs shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#5B5CE6] to-[#FF6B4A] text-white font-bold text-lg flex items-center justify-center shrink-0">
                      {userDisplayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-extrabold text-emerald-950 truncate flex items-center gap-1.5">
                      {userDisplayName}
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    </div>
                    <div className="text-xs text-emerald-800 truncate">
                      {user.email}
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5 capitalize">
                      Đăng nhập qua {userProvider}
                    </div>
                  </div>
                </div>

                {/* Editable Profile Form (Name, Username, Phone) */}
                <form onSubmit={handleSaveProfile} className="space-y-3 pt-1">
                  <div className="text-xs font-extrabold text-zinc-800">
                    Cập nhật thông tin để bạn bè dễ tìm thấy bạn
                  </div>

                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      placeholder="Tên hiển thị của bạn..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="relative">
                      <AtSign className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={profileUsername}
                        onChange={(e) => setProfileUsername(e.target.value)}
                        placeholder="Username (vd: haotran)"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                      />
                    </div>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        value={profilePhone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        placeholder="Số điện thoại (vd: 09...)"
                        className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs text-zinc-900 focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-2.5">
                      {errorMsg}
                    </div>
                  )}
                  {profileSavedMsg && (
                    <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                      {profileSavedMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="tactile-btn w-full py-2.5 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {savingProfile ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    Lưu thông tin hồ sơ
                  </button>
                </form>

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full py-2.5 rounded-2xl bg-zinc-100 hover:bg-red-50 hover:text-red-600 text-zinc-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" /> Đăng xuất
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Social OAuth Buttons: Google & Facebook */}
                <div className="grid grid-cols-1 gap-2.5">
                  <button
                    type="button"
                    disabled={loadingProvider !== null}
                    onClick={() => handleOAuthLogin("google")}
                    className="tactile-btn w-full py-3 rounded-2xl bg-white hover:bg-zinc-50 border border-zinc-300 text-zinc-800 text-xs font-bold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                  >
                    {loadingProvider === "google" ? (
                      <Loader2 className="w-4 h-4 animate-spin text-zinc-600" />
                    ) : (
                      <GoogleIcon />
                    )}
                    Tiếp tục với Google
                  </button>

                  <button
                    type="button"
                    disabled={loadingProvider !== null}
                    onClick={() => handleOAuthLogin("facebook")}
                    className="tactile-btn w-full py-3 rounded-2xl bg-[#1877F2] hover:bg-[#166FE5] text-white text-xs font-bold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
                  >
                    {loadingProvider === "facebook" ? (
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                    ) : (
                      <FacebookIcon />
                    )}
                    Tiếp tục với Facebook
                  </button>
                </div>

                <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                  <div className="flex-1 h-px bg-zinc-200" />
                  hoặc bằng Email
                  <div className="flex-1 h-px bg-zinc-200" />
                </div>

                <form onSubmit={handleEmailAuth} className="space-y-3">
                  <div className="relative">
                    <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email của bạn..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                    />
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mật khẩu (ít nhất 6 ký tự)..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 text-xs focus:bg-white focus:outline-none focus:border-[#5B5CE6]"
                    />
                  </div>

                  {errorMsg && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl p-3 leading-relaxed">
                      {errorMsg}
                    </div>
                  )}
                  {successMsg && (
                    <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 leading-relaxed">
                      {successMsg}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loadingProvider !== null}
                    className="tactile-btn w-full py-2.5 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {loadingProvider === "email" && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    {mode === "signin" ? "Đăng nhập bằng Email" : "Tạo tài khoản mới"}
                  </button>
                </form>

                <div className="text-center text-xs text-zinc-500">
                  {mode === "signin" ? (
                    <>
                      Chưa có tài khoản?{" "}
                      <button
                        type="button"
                        onClick={() => setMode("signup")}
                        className="font-bold text-[#5B5CE6] hover:underline cursor-pointer"
                      >
                        Đăng ký ngay
                      </button>
                    </>
                  ) : (
                    <>
                      Đã có tài khoản?{" "}
                      <button
                        type="button"
                        onClick={() => setMode("signin")}
                        className="font-bold text-[#5B5CE6] hover:underline cursor-pointer"
                      >
                        Đăng nhập
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
