"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "done" | "error">("loading");
  const [message, setMessage] = useState("Đang xác thực tài khoản ViVu...");

  useEffect(() => {
    let cancelled = false;

    async function completeAuth() {
      if (!supabase) {
        setStatus("error");
        setMessage("Chưa cấu hình Supabase.");
        return;
      }

      try {
        const params = new URLSearchParams(window.location.search);
        const errorDesc =
          params.get("error_description") || params.get("error");
        if (errorDesc) {
          throw new Error(errorDesc);
        }

        const code = params.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user) {
          const displayName =
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split("@")[0] ||
            "ViVu Explorer";
          const avatar =
            user.user_metadata?.avatar_url ||
            user.user_metadata?.picture ||
            "😎";

          await supabase.from("profiles").upsert(
            {
              id: user.id,
              display_name: displayName,
              avatar,
              email: user.email || null,
            },
            { onConflict: "id" }
          );
        }

        if (!cancelled) {
          let nextPath = params.get("next") || "/";
          try {
            const savedNext = sessionStorage.getItem("vivu_post_auth_redirect");
            if (savedNext && savedNext.startsWith("/")) {
              nextPath = savedNext;
              sessionStorage.removeItem("vivu_post_auth_redirect");
            }
          } catch {
            // Ignore sessionStorage errors
          }
          setStatus("done");
          setMessage(
            nextPath === "/admin"
              ? "Đăng nhập thành công! Đang đưa bạn vào Admin Studio..."
              : "Đăng nhập thành công! Đang đưa bạn về ViVu..."
          );
          setTimeout(() => router.replace(nextPath), 500);
        }
      } catch (err) {
        if (!cancelled) {
          setStatus("error");
          setMessage(
            err instanceof Error
              ? err.message
              : "Không thể hoàn tất đăng nhập. Vui lòng thử lại."
          );
        }
      }
    }

    completeAuth();
    return () => {
      cancelled = true;
    };
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#FAF8F5]">
      <div className="clean-card rounded-3xl p-8 max-w-sm w-full text-center space-y-4">
        <div className="flex justify-center">
          {status === "loading" && (
            <Loader2 className="w-10 h-10 text-[#5B5CE6] animate-spin" />
          )}
          {status === "done" && (
            <CheckCircle2 className="w-10 h-10 text-emerald-500" />
          )}
          {status === "error" && (
            <AlertCircle className="w-10 h-10 text-red-500" />
          )}
        </div>
        <h1 className="font-display text-lg font-extrabold text-zinc-900">
          {status === "loading"
            ? "Đang kết nối..."
            : status === "done"
            ? "Chào mừng tới ViVu!"
            : "Đăng nhập chưa thành công"}
        </h1>
        <p className="text-xs text-zinc-600 leading-relaxed">{message}</p>
        {status === "error" && (
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="tactile-btn px-5 py-2.5 rounded-2xl bg-[#5B5CE6] text-white text-xs font-bold cursor-pointer"
          >
            Quay lại trang chủ
          </button>
        )}
      </div>
    </div>
  );
}
