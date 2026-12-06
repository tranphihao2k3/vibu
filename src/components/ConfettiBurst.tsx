"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";

interface ConfettiBurstProps {
  triggerKey: number;
}

const PARTICLES = [
  { x: -48, y: -56, color: "#FF6B4A", rotate: -45 },
  { x: -22, y: -70, color: "#5B5CE6", rotate: 30 },
  { x: 10, y: -74, color: "#10B981", rotate: 60 },
  { x: 42, y: -60, color: "#FBBF24", rotate: -30 },
  { x: 64, y: -32, color: "#EC4899", rotate: 85 },
  { x: -62, y: -24, color: "#38BDF8", rotate: -70 },
  { x: -34, y: -20, color: "#FBBF24", rotate: 120 },
  { x: 32, y: -18, color: "#FF6B4A", rotate: -110 },
  { x: 0, y: -48, color: "#5B5CE6", rotate: 45 },
  { x: 52, y: 12, color: "#10B981", rotate: 15 },
];

export default function ConfettiBurst({ triggerKey }: ConfettiBurstProps) {
  return (
    <AnimatePresence>
      {triggerKey > 0 && (
        <div
          key={triggerKey}
          className="pointer-events-none fixed bottom-24 right-8 z-50"
        >
          {PARTICLES.map((p, idx) => (
            <motion.span
              key={idx}
              initial={{ x: 0, y: 0, scale: 0, opacity: 1, rotate: 0 }}
              animate={{
                x: p.x,
                y: p.y,
                scale: [0, 1.15, 0.8],
                opacity: [1, 1, 0],
                rotate: p.rotate,
              }}
              transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
              style={{ backgroundColor: p.color }}
              className="absolute w-2.5 h-2.5 rounded-sm"
            />
          ))}
        </div>
      )}
    </AnimatePresence>
  );
}
