"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { motion, AnimatePresence } from "framer-motion";
import { DestinationPin } from "@/types/wandr";
import { ArrowUpRight, MapPin, Sparkles, Compass } from "lucide-react";

interface Globe3DProps {
  pins: DestinationPin[];
  selectedPin: DestinationPin | null;
  onSelectPin: (pin: DestinationPin) => void;
  onStartTrip: (pin: DestinationPin) => void;
}

interface ProjectedPin {
  pin: DestinationPin;
  x: number;
  y: number;
  visible: boolean;
}

function latLngToVector3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

export default function Globe3D({
  pins,
  selectedPin,
  onSelectPin,
  onStartTrip,
}: Globe3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [projectedPins, setProjectedPins] = useState<ProjectedPin[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });
  const targetRotRef = useRef({ x: 0.28, y: -2.0 });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 1000);
    camera.position.z = 5.4;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const RADIUS = 1.92;

    // 1. Rich Periwinkle-Indigo Ocean Sphere (GenZ vibrant yet calm)
    const sphereGeo = new THREE.SphereGeometry(RADIUS, 48, 48);
    const sphereMat = new THREE.MeshPhongMaterial({
      color: 0x2e358f,
      emissive: 0x1b2059,
      specular: 0x93c5fd,
      shininess: 22,
    });
    globeGroup.add(new THREE.Mesh(sphereGeo, sphereMat));

    // 2. Soft wireframe meridian lines
    const wireGeo = new THREE.SphereGeometry(RADIUS + 0.01, 24, 18);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xc7d2fe,
      wireframe: true,
      transparent: true,
      opacity: 0.14,
    });
    globeGroup.add(new THREE.Mesh(wireGeo, wireMat));

    // 3. Soft pastel surface dots
    const dotCount = 1050;
    const dotPositions = new Float32Array(dotCount * 3);
    const dotColors = new Float32Array(dotCount * 3);
    const softPalette = [
      new THREE.Color("#E0E7FF"),
      new THREE.Color("#BAE6FD"),
      new THREE.Color("#FED7AA"),
      new THREE.Color("#A7F3D0"),
    ];
    for (let i = 0; i < dotCount; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / dotCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = RADIUS + 0.02;
      dotPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      dotPositions[i * 3 + 1] = r * Math.cos(phi);
      dotPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = softPalette[i % softPalette.length];
      dotColors[i * 3] = c.r;
      dotColors[i * 3 + 1] = c.g;
      dotColors[i * 3 + 2] = c.b;
    }

    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute("position", new THREE.BufferAttribute(dotPositions, 3));
    dotGeo.setAttribute("color", new THREE.BufferAttribute(dotColors, 3));
    const dotMat = new THREE.PointsMaterial({
      size: 0.028,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
    });
    globeGroup.add(new THREE.Points(dotGeo, dotMat));

    // 4. Two 3D Orbital Rings around globe
    const orbitRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(RADIUS + 0.36, 0.009, 12, 80),
      new THREE.MeshBasicMaterial({
        color: 0xff6b4a,
        transparent: true,
        opacity: 0.32,
      })
    );
    orbitRing1.rotation.x = Math.PI / 2.4;
    orbitRing1.rotation.y = 0.25;
    scene.add(orbitRing1);

    const orbitRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(RADIUS + 0.52, 0.007, 12, 80),
      new THREE.MeshBasicMaterial({
        color: 0x5b5ce6,
        transparent: true,
        opacity: 0.24,
      })
    );
    orbitRing2.rotation.x = Math.PI / 1.8;
    orbitRing2.rotation.y = -0.45;
    scene.add(orbitRing2);

    // 5. Destination markers + animated flight arcs + moving flight particles
    const pinVectors = pins.map((p) => latLngToVector3(p.lat, p.lng, RADIUS + 0.04));

    pins.forEach((pin, idx) => {
      const pos = pinVectors[idx];
      const markerGeo = new THREE.SphereGeometry(0.055, 16, 16);
      const markerMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(pin.accent),
      });
      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.copy(pos);
      globeGroup.add(marker);
    });

    const flightCurves: {
      curve: THREE.QuadraticBezierCurve3;
      dot: THREE.Mesh;
      offset: number;
      speed: number;
    }[] = [];

    for (let i = 1; i < pinVectors.length; i++) {
      const start = pinVectors[0];
      const end = pinVectors[i];
      const mid = start.clone().add(end).multiplyScalar(0.5);
      const dist = start.distanceTo(end);
      mid.normalize().multiplyScalar(RADIUS + 0.25 + dist * 0.22);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(36);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(points);
      const arcMat = new THREE.LineBasicMaterial({
        color: 0xff8a65,
        transparent: true,
        opacity: 0.55,
      });
      globeGroup.add(new THREE.Line(arcGeo, arcMat));

      // Glowing particle traveling along the flight arc
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.036, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      globeGroup.add(dot);
      flightCurves.push({
        curve,
        dot,
        offset: i * 0.17,
        speed: 0.24 + (i % 3) * 0.05,
      });
    }

    // 6. Soft warm + cool lights
    scene.add(new THREE.AmbientLight(0xffffff, 1.15));
    const dirLight = new THREE.DirectionalLight(0xfff1e6, 1.35);
    dirLight.position.set(5, 4, 5);
    scene.add(dirLight);
    const rimLight = new THREE.PointLight(0xa5b4fc, 1.2, 20);
    rimLight.position.set(-4, -3, 3);
    scene.add(rimLight);

    const onPointerDown = (e: PointerEvent) => {
      isDraggingRef.current = true;
      prevMouseRef.current = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - prevMouseRef.current.x;
      const dy = e.clientY - prevMouseRef.current.y;
      prevMouseRef.current = { x: e.clientX, y: e.clientY };
      targetRotRef.current.y += dx * 0.007;
      targetRotRef.current.x = Math.max(
        -1.1,
        Math.min(1.1, targetRotRef.current.x + dy * 0.006)
      );
    };
    const onPointerUp = () => {
      isDraggingRef.current = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w === 0 || h === 0) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let animId = 0;
    const tempVec = new THREE.Vector3();
    let frameCount = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      if (!isDraggingRef.current) {
        targetRotRef.current.y += 0.0022;
      }

      globeGroup.rotation.y += (targetRotRef.current.y - globeGroup.rotation.y) * 0.08;
      globeGroup.rotation.x += (targetRotRef.current.x - globeGroup.rotation.x) * 0.08;

      // Gentle 3D orbital rotation
      orbitRing1.rotation.z = elapsed * 0.18;
      orbitRing2.rotation.z = -elapsed * 0.14;

      // Move particles along flight arcs
      for (const f of flightCurves) {
        const t = (elapsed * f.speed + f.offset) % 1;
        f.dot.position.copy(f.curve.getPoint(t));
      }

      renderer.render(scene, camera);

      frameCount++;
      if (frameCount % 2 === 0 && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        const nextProjected: ProjectedPin[] = pins.map((pin, idx) => {
          tempVec.copy(pinVectors[idx]).applyEuler(globeGroup.rotation);
          const visible = tempVec.z > 0.2;
          const projected = tempVec.clone().project(camera);
          return {
            pin,
            x: (projected.x * 0.5 + 0.5) * w,
            y: (-projected.y * 0.5 + 0.5) * h,
            visible,
          };
        });
        setProjectedPins(nextProjected);
      }
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, [pins]);

  return (
    <div className="relative w-full h-[340px] sm:h-[450px] rounded-[28px] sm:rounded-[32px] bg-gradient-to-br from-[#EEF2FF] via-[#F7F1FF] to-[#FFF1E9] border-[1.5px] border-indigo-200/60 overflow-hidden select-none shadow-sm">
      {/* Instructional pill */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md border border-zinc-200/80 text-[11px] sm:text-xs font-semibold text-zinc-700 shadow-xs">
        <Compass className="w-3.5 h-3.5 text-[#5B5CE6] shrink-0" />
        <span className="sm:hidden">Xoay địa cầu · Chọn pin</span>
        <span className="hidden sm:inline">Kéo xoay địa cầu 3D · Chọn pin để lên kèo</span>
      </div>

      {/* Three.js Canvas */}
      <div
        ref={containerRef}
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Interactive GenZ Pin Overlays */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {projectedPins.map(({ pin, x, y, visible }) => {
          if (!visible) return null;
          const isSelected = selectedPin?.id === pin.id;
          const isHovered = hoveredId === pin.id;
          return (
            <button
              key={pin.id}
              type="button"
              onClick={() => onSelectPin(pin)}
              onMouseEnter={() => setHoveredId(pin.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`,
              }}
              className="pointer-events-auto absolute top-0 left-0 focus:outline-none cursor-pointer"
            >
              <motion.div
                animate={{
                  y: isSelected || isHovered ? -7 : 0,
                  scale: isSelected ? 1.12 : isHovered ? 1.07 : 1,
                }}
                transition={{ type: "spring", stiffness: 450, damping: 18 }}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold shadow-md border transition-colors ${
                  isSelected
                    ? "bg-[#FF6B4A] text-white border-white shadow-[#FF6B4A]/30"
                    : "bg-white/95 text-zinc-800 border-zinc-200 hover:border-[#5B5CE6]"
                }`}
              >
                <span>{pin.emoji}</span>
                <span>{pin.name}</span>
              </motion.div>
            </button>
          );
        })}
      </div>

      {/* Floating Destination Card */}
      <AnimatePresence mode="wait">
        {selectedPin && (
          <motion.div
            key={selectedPin.id}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 340, damping: 24 }}
            className="absolute bottom-4 left-4 right-4 sm:left-auto sm:right-4 sm:w-[330px] z-20 rounded-3xl bg-white/95 backdrop-blur-md border border-zinc-200/80 p-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#FFF1E9] flex items-center justify-center text-xl">
                  {selectedPin.emoji}
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-zinc-900 leading-tight">
                    {selectedPin.name}
                  </h3>
                  <p className="text-xs text-zinc-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3 h-3 text-[#FF6B4A]" /> {selectedPin.country}
                  </p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#EEF2FF] text-[#5B5CE6] text-[11px] font-bold">
                {selectedPin.avgBudget}
              </span>
            </div>

            <p className="mt-2.5 text-xs text-zinc-600 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />
              {selectedPin.vibe}
            </p>

            <div className="mt-3.5 pt-3 border-t border-zinc-100 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-zinc-500">
                🔥 {selectedPin.popularSpots} điểm hot GenZ
              </span>
              <button
                type="button"
                onClick={() => onStartTrip(selectedPin)}
                className="tactile-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-[#FF6B4A] hover:bg-[#F25A38] text-white text-xs font-bold cursor-pointer"
              >
                {selectedPin.tripTemplateId ? "Mở lịch trình mẫu" : "Tạo chuyến đi"}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
