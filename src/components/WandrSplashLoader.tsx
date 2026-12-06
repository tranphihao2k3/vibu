"use client";

import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plane } from "lucide-react";

const PHRASES = [
  "Đang đóng gói vali...",
  "Bật radar quán ngon...",
  "Lên kèo thôi!",
];

export default function WandrSplashLoader() {
  const [visible, setVisible] = useState(true);
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhraseIdx(1), 420);
    const t2 = setTimeout(() => setPhraseIdx(2), 840);
    const t3 = setTimeout(() => setVisible(false), 1250);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 0, opacity: 1 }}
          exit={{
            y: "-100%",
            borderBottomLeftRadius: "48px",
            borderBottomRightRadius: "48px",
          }}
          transition={{ duration: 0.6, ease: [0.76, 0, 0.24, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#FAF8F5] overflow-hidden"
        >
          {/* Soft pastel blobs */}
          <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#FF6B4A]/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-[#5B5CE6]/15 blur-3xl" />

          <div className="relative z-10 flex flex-col items-center gap-5 px-6">
            {/* Animated Flight Path + Logo */}
            <div className="relative flex items-center justify-center">
              <motion.div
                initial={{ scale: 0.6, rotate: -14, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 320, damping: 18 }}
                className="w-20 h-20 rounded-[26px] flex items-center justify-center shadow-xl shadow-[#5B5CE6]/25"
                style={{
                  background:
                    "linear-gradient(135deg, #FF6B4A 0%, #5B5CE6 55%, #10B981 100%)",
                }}
              >
                <svg
                  viewBox="0 0 64 64"
                  fill="none"
                  className="w-14 h-14"
                  aria-hidden="true"
                >
                  <path
                    d="M10 20L22.5 47L32 27L41.5 47L54 20"
                    stroke="#FFFFFF"
                    strokeWidth="5.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <circle cx="32" cy="15" r="4.5" fill="#FBBF24" />
                </svg>
              </motion.div>

              {/* Orbiting mini plane */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
                className="absolute inset-[-18px] pointer-events-none"
              >
                <div className="w-7 h-7 rounded-full bg-[#FF6B4A] text-white flex items-center justify-center shadow-md">
                  <Plane className="w-3.5 h-3.5 rotate-45" />
                </div>
              </motion.div>
            </div>

            {/* Brand Name */}
            <div className="text-center space-y-1">
              <motion.h1
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12 }}
                className="font-display text-3xl font-extrabold tracking-tight text-zinc-900"
              >
                ViVu
              </motion.h1>
              <div className="h-5 overflow-hidden">
                <AnimatePresence mode="wait">
                  <motion.p
                    key={phraseIdx}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.22 }}
                    className="text-xs font-semibold text-zinc-500"
                  >
                    {PHRASES[phraseIdx]}
                  </motion.p>
                </AnimatePresence>
              </div>
            </div>

            {/* Smooth Progress Bar */}
            <div className="w-48 h-2 rounded-full bg-zinc-200/80 overflow-hidden">
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: "100%" }}
                transition={{ duration: 1.15, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-gradient-to-r from-[#FF6B4A] via-[#5B5CE6] to-[#10B981]"
              />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
