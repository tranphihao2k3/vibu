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

type VehicleMode = "car" | "moto";

function latLngToVector3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

/**
 * Helper to create a cute low-poly GenZ traveler figure
 */
function createTraveler(shirtColor: number, hatColor?: number): THREE.Group {
  const person = new THREE.Group();

  // Torso / hoodie
  const torso = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.044, 0.085, 10),
    new THREE.MeshPhongMaterial({ color: shirtColor, shininess: 20 })
  );
  torso.position.y = 0.042;
  person.add(torso);

  // Cute round head
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.038, 12, 12),
    new THREE.MeshPhongMaterial({ color: 0xffdbb5, shininess: 15 })
  );
  head.position.y = 0.11;
  person.add(head);

  // Optional helmet / cap
  if (hatColor !== undefined) {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6),
      new THREE.MeshPhongMaterial({ color: hatColor, shininess: 60 })
    );
    helmet.position.y = 0.116;
    person.add(helmet);
  }

  return person;
}

/**
 * Cute 3D Road-Trip Convertible Car carrying 3 friends + luggage
 * Oriented with +Z forward, +Y up
 */
function buildCar3D(): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  passengers: THREE.Group[];
} {
  const car = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const passengers: THREE.Group[] = [];

  // Main coral-orange chassis
  const bodyMat = new THREE.MeshPhongMaterial({
    color: 0xff6b4a,
    shininess: 70,
    specular: 0xffd1c4,
  });
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.095, 0.44), bodyMat);
  chassis.position.y = 0.09;
  car.add(chassis);

  // Front hood slope
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.14), bodyMat);
  hood.position.set(0, 0.135, 0.14);
  car.add(hood);

  // Cabin interior cutout illusion (dark cozy seats area)
  const cabinFloor = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.02, 0.24),
    new THREE.MeshPhongMaterial({ color: 0x27272a })
  );
  cabinFloor.position.set(0, 0.135, -0.04);
  car.add(cabinFloor);

  // Translucent sky-blue windshield
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.085, 0.016),
    new THREE.MeshPhongMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.72,
      shininess: 90,
    })
  );
  windshield.position.set(0, 0.175, 0.085);
  windshield.rotation.x = -0.35;
  car.add(windshield);

  // Cute yellow luggage box strapped on the rear trunk
  const luggage = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.07, 0.09),
    new THREE.MeshPhongMaterial({ color: 0xfbbf24, shininess: 35 })
  );
  luggage.position.set(0, 0.165, -0.185);
  car.add(luggage);

  // Glowing headlights (+Z front)
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  [-0.075, 0.075].forEach((x) => {
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), headMat);
    light.position.set(x, 0.095, 0.222);
    car.add(light);
  });

  // Red taillights (-Z rear)
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  [-0.08, 0.08].forEach((x) => {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.022, 0.015), tailMat);
    tail.position.set(x, 0.1, -0.222);
    car.add(tail);
  });

  // 4 spinning wheels with silver rims
  const tireGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.036, 14);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshPhongMaterial({ color: 0x18181b, shininess: 15 });
  const rimGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.04, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshPhongMaterial({ color: 0xe4e4e7, shininess: 60 });

  const wheelPositions: [number, number, number][] = [
    [-0.125, 0.056, 0.13],
    [0.125, 0.056, 0.13],
    [-0.125, 0.056, -0.13],
    [0.125, 0.056, -0.13],
  ];
  wheelPositions.forEach(([x, y, z]) => {
    const w = new THREE.Mesh(tireGeo, tireMat);
    w.position.set(x, y, z);
    w.add(new THREE.Mesh(rimGeo, rimMat));
    car.add(w);
    wheels.push(w);
  });

  // 3 happy GenZ friends inside the convertible!
  const p1 = createTraveler(0x5b5ce6, 0x312e81); // Driver
  p1.position.set(-0.052, 0.12, 0.02);
  car.add(p1);
  passengers.push(p1);

  const p2 = createTraveler(0x10b981, 0xfef08a); // Front passenger
  p2.position.set(0.052, 0.12, 0.02);
  car.add(p2);
  passengers.push(p2);

  const p3 = createTraveler(0xf43f5e, 0xffffff); // Backseat bestie
  p3.position.set(0, 0.125, -0.085);
  car.add(p3);
  passengers.push(p3);

  car.scale.setScalar(1.18);
  return { group: car, wheels, passengers };
}

/**
 * Cute 3D Retro Vespa / Road-Trip Motorbike carrying 2 friends with helmets
 * Oriented with +Z forward, +Y up
 */
function buildMoto3D(): {
  group: THREE.Group;
  wheels: THREE.Mesh[];
  passengers: THREE.Group[];
} {
  const moto = new THREE.Group();
  const wheels: THREE.Mesh[] = [];
  const passengers: THREE.Group[] = [];

  const scooterMat = new THREE.MeshPhongMaterial({
    color: 0x10b981, // Vibrant mint-emerald Vespa
    shininess: 75,
    specular: 0xd1fae5,
  });

  // Main scooter body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.085, 0.3), scooterMat);
  body.position.set(0, 0.095, -0.02);
  moto.add(body);

  // Front leg shield
  const shield = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.045), scooterMat);
  shield.position.set(0, 0.15, 0.13);
  shield.rotation.x = -0.22;
  moto.add(shield);

  // Handlebar
  const handlebar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8),
    new THREE.MeshPhongMaterial({ color: 0xe4e4e7, shininess: 80 })
  );
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.23, 0.115);
  moto.add(handlebar);

  // Glowing round retro headlight
  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.028, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  headlight.position.set(0, 0.215, 0.155);
  moto.add(headlight);

  // Brown leather seat
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.032, 0.22),
    new THREE.MeshPhongMaterial({ color: 0x78350f, shininess: 20 })
  );
  seat.position.set(0, 0.145, -0.04);
  moto.add(seat);

  // Cute coral travel backpack on rear rack
  const backpack = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, 0.085, 0.07),
    new THREE.MeshPhongMaterial({ color: 0xff6b4a, shininess: 30 })
  );
  backpack.position.set(0, 0.165, -0.195);
  moto.add(backpack);

  // 2 spinning wheels
  const wheelGeo = new THREE.CylinderGeometry(0.062, 0.062, 0.034, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheelMat = new THREE.MeshPhongMaterial({ color: 0x18181b, shininess: 15 });
  const rimGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.038, 10);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshPhongMaterial({ color: 0xf4f4f5, shininess: 60 });

  [0.14, -0.13].forEach((z) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(0, 0.062, z);
    w.add(new THREE.Mesh(rimGeo, rimMat));
    moto.add(w);
    wheels.push(w);
  });

  // 2 cute friends riding together with helmets!
  const driver = createTraveler(0x5b5ce6, 0xff6b4a); // Driver in coral helmet
  driver.position.set(0, 0.145, 0.02);
  driver.rotation.x = 0.12;
  moto.add(driver);
  passengers.push(driver);

  const buddy = createTraveler(0xf59e0b, 0xfef08a); // Backseat friend in sunny yellow helmet
  buddy.position.set(0, 0.15, -0.085);
  moto.add(buddy);
  passengers.push(buddy);

  moto.scale.setScalar(1.28);
  return { group: moto, wheels, passengers };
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
  const [vehicleMode, setVehicleMode] = useState<VehicleMode>("car");
  const vehicleModeRef = useRef<VehicleMode>("car");
  const isDraggingRef = useRef(false);
  const prevMouseRef = useRef({ x: 0, y: 0 });
  const targetRotRef = useRef({ x: 0.25, y: -2.0 });

  useEffect(() => {
    vehicleModeRef.current = vehicleMode;
  }, [vehicleMode]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const width = container.clientWidth || 500;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 1000);
    camera.position.z = 5.55;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.appendChild(renderer.domElement);

    const globeGroup = new THREE.Group();
    scene.add(globeGroup);

    const RADIUS = 1.88;

    // 1. Rich Periwinkle-Indigo Ocean Sphere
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
    const dotCount = 1000;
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
      opacity: 0.7,
    });
    globeGroup.add(new THREE.Points(dotGeo, dotMat));

    // 4. Scenic Road Track wrapped directly around the 3D Globe + 3D Vehicles driving on it!
    const roadGroup = new THREE.Group();
    roadGroup.rotation.x = 0.28;
    roadGroup.rotation.z = -0.18;
    globeGroup.add(roadGroup);

    // Asphalt highway band hugging the globe surface
    const roadBand = new THREE.Mesh(
      new THREE.CylinderGeometry(RADIUS + 0.026, RADIUS + 0.026, 0.26, 72, 1, true),
      new THREE.MeshPhongMaterial({
        color: 0x334155,
        side: THREE.DoubleSide,
        shininess: 12,
      })
    );
    roadGroup.add(roadBand);

    // Cute dashed yellow road centerlines around the globe
    const dashCount = 36;
    const dashGeo = new THREE.BoxGeometry(0.014, 0.02, 0.12);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    for (let i = 0; i < dashCount; i++) {
      const a = (i / dashCount) * Math.PI * 2;
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(
        Math.cos(a) * (RADIUS + 0.032),
        0,
        Math.sin(a) * (RADIUS + 0.032)
      );
      dash.rotation.y = -a;
      roadGroup.add(dash);
    }

    // Vehicle Pivot riding on the road surface
    const vehiclePivot = new THREE.Group();
    roadGroup.add(vehiclePivot);

    const carObj = buildCar3D();
    const motoObj = buildMoto3D();
    motoObj.group.visible = false;
    vehiclePivot.add(carObj.group);
    vehiclePivot.add(motoObj.group);

    // Cute pastel exhaust puffs trailing behind the vehicle
    const puffs: { mesh: THREE.Mesh; lag: number }[] = [];
    const puffGeo = new THREE.SphereGeometry(0.038, 10, 10);
    const puffMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.65,
    });
    for (let i = 0; i < 4; i++) {
      const puff = new THREE.Mesh(puffGeo, puffMat.clone());
      roadGroup.add(puff);
      puffs.push({ mesh: puff, lag: 0.14 + i * 0.085 });
    }

    // 5. Outer decorative orbital ring
    const orbitRing = new THREE.Mesh(
      new THREE.TorusGeometry(RADIUS + 0.56, 0.007, 12, 80),
      new THREE.MeshBasicMaterial({
        color: 0x5b5ce6,
        transparent: true,
        opacity: 0.22,
      })
    );
    orbitRing.rotation.x = Math.PI / 1.85;
    orbitRing.rotation.y = -0.4;
    scene.add(orbitRing);

    // 6. Destination markers + animated flight arcs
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
      mid.normalize().multiplyScalar(RADIUS + 0.26 + dist * 0.22);

      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const points = curve.getPoints(36);
      const arcGeo = new THREE.BufferGeometry().setFromPoints(points);
      const arcMat = new THREE.LineBasicMaterial({
        color: 0xff8a65,
        transparent: true,
        opacity: 0.5,
      });
      globeGroup.add(new THREE.Line(arcGeo, arcMat));

      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
      );
      globeGroup.add(dot);
      flightCurves.push({
        curve,
        dot,
        offset: i * 0.17,
        speed: 0.22 + (i % 3) * 0.05,
      });
    }

    // 7. Bright, warm GenZ lighting
    scene.add(new THREE.AmbientLight(0xffffff, 1.25));
    const dirLight = new THREE.DirectionalLight(0xfff5eb, 1.45);
    dirLight.position.set(5, 5, 6);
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
    const rightVec = new THREE.Vector3(0, -1, 0);
    const upVec = new THREE.Vector3();
    const forwardVec = new THREE.Vector3();
    const basisMat = new THREE.Matrix4();
    let frameCount = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      if (!isDraggingRef.current) {
        targetRotRef.current.y += 0.0018;
      }

      globeGroup.rotation.y += (targetRotRef.current.y - globeGroup.rotation.y) * 0.08;
      globeGroup.rotation.x += (targetRotRef.current.x - globeGroup.rotation.x) * 0.08;

      orbitRing.rotation.z = -elapsed * 0.14;

      // Toggle visible 3D vehicle instantly
      const isCar = vehicleModeRef.current === "car";
      carObj.group.visible = isCar;
      motoObj.group.visible = !isCar;

      // Drive the chosen 3D vehicle smoothly around the globe road!
      const driveSpeed = isCar ? 0.52 : 0.66;
      const theta = elapsed * driveSpeed;
      const bounce = Math.sin(elapsed * 14) * 0.009;
      const driveR = RADIUS + 0.03 + bounce;

      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      vehiclePivot.position.set(cosT * driveR, 0, sinT * driveR);
      upVec.set(cosT, 0, sinT);
      forwardVec.set(-sinT, 0, cosT);
      basisMat.makeBasis(rightVec, upVec, forwardVec);
      vehiclePivot.quaternion.setFromRotationMatrix(basisMat);

      // Spin wheels & happily bob passengers
      const activeObj = isCar ? carObj : motoObj;
      for (const w of activeObj.wheels) {
        w.rotation.x += isCar ? 0.24 : 0.3;
      }
      activeObj.passengers.forEach((p, idx) => {
        p.rotation.z = Math.sin(elapsed * 8 + idx * 1.4) * 0.09;
      });

      // Animate cute trailing exhaust puffs
      puffs.forEach((pf, idx) => {
        const pt = theta - pf.lag;
        const pulse = (elapsed * 3.2 + idx * 0.4) % 1;
        const puffR = RADIUS + 0.1 + pulse * 0.09;
        pf.mesh.position.set(Math.cos(pt) * puffR, 0, Math.sin(pt) * puffR);
        const s = 0.5 + pulse * 0.9;
        pf.mesh.scale.setScalar(s);
        (pf.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - pulse) * 0.55;
      });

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
    <div className="relative w-full h-[355px] sm:h-[455px] rounded-[28px] sm:rounded-[32px] bg-gradient-to-br from-[#EEF2FF] via-[#F7F1FF] to-[#FFF1E9] border-[1.5px] border-indigo-200/60 overflow-hidden select-none shadow-sm">
      {/* Top Bar: Instructional pill + 3D Vehicle Switcher */}
      <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 backdrop-blur-md border border-zinc-200/80 text-[11px] sm:text-xs font-semibold text-zinc-700 shadow-xs">
          <Compass className="w-3.5 h-3.5 text-[#5B5CE6] shrink-0" />
          <span className="sm:hidden">Xoay địa cầu · Chọn pin</span>
          <span className="hidden sm:inline">Kéo xoay địa cầu 3D · Chọn pin để lên kèo</span>
        </div>

        {/* 3D Vehicle Mode Switcher: Car (3 friends) vs Motorbike (2 friends) */}
        <div className="pointer-events-auto inline-flex items-center p-1 rounded-full bg-white/92 backdrop-blur-md border border-zinc-200/80 shadow-xs text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setVehicleMode("car")}
            className={`px-2.5 sm:px-3 py-1 rounded-full transition-colors cursor-pointer flex items-center gap-1 ${
              vehicleMode === "car"
                ? "bg-[#FF6B4A] text-white shadow-xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <span>🚗</span>
            <span>Xe hơi</span>
            <span className="hidden sm:inline opacity-85">(3 bạn)</span>
          </button>
          <button
            type="button"
            onClick={() => setVehicleMode("moto")}
            className={`px-2.5 sm:px-3 py-1 rounded-full transition-colors cursor-pointer flex items-center gap-1 ${
              vehicleMode === "moto"
                ? "bg-[#10B981] text-white shadow-xs"
                : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <span>🛵</span>
            <span>Xe máy</span>
            <span className="hidden sm:inline opacity-85">(2 bạn)</span>
          </button>
        </div>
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

      {/* Selected Destination Preview Card */}
      <AnimatePresence mode="wait">
        {selectedPin && (
          <motion.div
            key={selectedPin.id}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 380, damping: 26 }}
            className="absolute bottom-3 left-3 right-3 sm:bottom-4 sm:left-4 sm:right-4 md:left-auto md:w-[360px] z-20 rounded-2xl sm:rounded-3xl bg-white/95 backdrop-blur-xl border border-zinc-200/80 p-3.5 sm:p-4 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2.5 sm:gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#5B5CE6]">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{selectedPin.country}</span>
                  <span>·</span>
                  <span className="shrink-0">{selectedPin.popularSpots} điểm hot</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-zinc-900 flex items-center gap-1.5 mt-0.5 truncate">
                  <span>{selectedPin.emoji}</span>
                  <span className="truncate">{selectedPin.name}</span>
                </h3>
                <p className="text-[11px] sm:text-xs text-zinc-600 mt-0.5 line-clamp-2">
                  {selectedPin.vibe}
                </p>
              </div>
              <span className="px-2 sm:px-2.5 py-1 rounded-xl bg-[#FFF1E9] text-[#E04E2E] text-[10px] sm:text-[11px] font-bold whitespace-nowrap shrink-0">
                {selectedPin.avgBudget}
              </span>
            </div>

            <div className="mt-2.5 sm:mt-3.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-zinc-500 font-medium truncate">
                <Sparkles className="w-3 h-3 text-[#FF6B4A] shrink-0" />
                {vehicleMode === "car"
                  ? "🚗 Road trip 3 bạn vi vu!"
                  : "🛵 Phượt 2 bạn chill hết nấc!"}
              </span>
              <button
                type="button"
                onClick={() => onStartTrip(selectedPin)}
                className="tactile-btn inline-flex items-center gap-1 px-3.5 sm:px-4 py-2 rounded-2xl bg-[#5B5CE6] hover:bg-[#4A4BD4] text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Lên kèo ngay
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
