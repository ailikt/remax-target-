import React, { useMemo } from "react";
import { Easing, interpolate, random, useCurrentFrame } from "remotion";
import { C, H, W } from "../theme";

/** Kemerli ışık kapısı geometrisi (ekran koordinatı, zoom=1 iken) */
export const DOOR = { cx: 540, top: 470, w: 440, h: 800 };
const R = DOOR.w / 2;
const archCY = DOOR.top + R;
const bottom = DOOR.top + DOOR.h;

export const doorPath = (inset = 0) => {
  const r = R - inset;
  const l = DOOR.cx - r;
  const rr = DOOR.cx + r;
  const b = bottom - inset * 0.5;
  return `M ${l} ${b} L ${l} ${archCY} A ${r} ${r} 0 0 1 ${rr} ${archCY} L ${rr} ${b} Z`;
};

/** Kapı çevresinde eşit aralıklı noktalar */
const pointsOnDoor = (n: number, inset: number): [number, number][] => {
  const r = R - inset;
  const side = bottom - archCY;
  const arc = Math.PI * r;
  const base = 2 * r;
  const total = side * 2 + arc + base;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    let d = (i / n) * total;
    if (d < side) {
      pts.push([DOOR.cx - r, bottom - d]);
      continue;
    }
    d -= side;
    if (d < arc) {
      const a = Math.PI - d / r;
      pts.push([DOOR.cx + Math.cos(a) * r, archCY - Math.sin(a) * r]);
      continue;
    }
    d -= arc;
    if (d < side) {
      pts.push([DOOR.cx + r, archCY + d]);
      continue;
    }
    d -= side;
    pts.push([DOOR.cx + r - d, bottom]);
  }
  return pts;
};

const ease = Easing.bezier(0.6, 0, 0.15, 1);

/** Yıldızların toplanarak kapıyı oluşturması */
export const StarPortal: React.FC<{ gatherStart: number; zoom: number; glow: number }> = ({ gatherStart, zoom, glow }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const parts = useMemo(() => {
    const outer = pointsOnDoor(120, 0);
    const inner = pointsOnDoor(70, 34);
    return [...outer, ...inner].map((p, i) => ({
      to: p,
      from: [random(`pf${i}`) * W * 1.3 - W * 0.15, random(`pg${i}`) * H * 1.2 - H * 0.1] as [number, number],
      delay: random(`pd${i}`) * 34 + (i >= 120 ? 16 : 0),
      size: 1.6 + random(`ps${i}`) * 2.2,
      ph: random(`pp${i}`) * 6.28,
    }));
  }, []);
  const tf = (x: number, y: number): [number, number] => [DOOR.cx + (x - DOOR.cx) * zoom, (archCY + 160) + (y - (archCY + 160)) * zoom];
  const outline = interpolate(frame, [gatherStart + 55, gatherStart + 85], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const cx = DOOR.cx;
  const cy = archCY + 160;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
      <defs>
        <radialGradient id="pdot">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.3" stopColor={C.goldSoft} stopOpacity="0.7" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="pfill" cx="50%" cy="60%" r="65%">
          <stop offset="0" stopColor="#fffaf0" stopOpacity="0.95" />
          <stop offset="0.35" stopColor={C.goldSoft} stopOpacity="0.55" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0.05" />
        </radialGradient>
        <radialGradient id="phalo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={C.goldSoft} stopOpacity="0.45" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0" />
        </radialGradient>
        <filter id="pblur" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
      <g transform={`translate(${cx},${cy}) scale(${zoom}) translate(${-cx},${-cy})`}>
        <ellipse cx={cx} cy={archCY + 150} rx={520} ry={700} fill="url(#phalo)" opacity={glow * 0.9} />
        <path d={doorPath(0)} fill="url(#pfill)" opacity={glow} />
        {/* ışık hüzmeleri */}
        {new Array(9).fill(0).map((_, i) => {
          const x = DOOR.cx - R + 30 + i * ((2 * R - 60) / 8);
          return (
            <rect key={i} x={x - 6} y={DOOR.top + 40} width={12} height={DOOR.h} fill="#fff"
              opacity={glow * (0.08 + 0.06 * Math.sin(t * 2 + i))} filter="url(#pblur)" />
          );
        })}
        <path d={doorPath(0)} fill="none" stroke={C.goldSoft} strokeWidth={3} opacity={outline} filter="url(#pblur)" />
        <path d={doorPath(0)} fill="none" stroke="#fff6e2" strokeWidth={1.6} opacity={outline} />
        <path d={doorPath(34)} fill="none" stroke={C.gold} strokeWidth={1.2} opacity={outline * 0.7} />
      </g>
      {parts.map((p, i) => {
        const pr = interpolate(frame, [gatherStart + p.delay, gatherStart + p.delay + 48], [0, 1], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
          easing: ease,
        });
        // eğri yol: hafif spiral
        const mx = (p.from[0] + p.to[0]) / 2 + Math.sin(p.ph) * 160;
        const my = (p.from[1] + p.to[1]) / 2 + Math.cos(p.ph) * 160;
        const x = (1 - pr) * (1 - pr) * p.from[0] + 2 * (1 - pr) * pr * mx + pr * pr * p.to[0];
        const y = (1 - pr) * (1 - pr) * p.from[1] + 2 * (1 - pr) * pr * my + pr * pr * p.to[1];
        const [sx, sy] = tf(x, y);
        const tw = 0.7 + 0.3 * Math.sin(t * 3 + p.ph);
        const a = interpolate(frame, [gatherStart + p.delay - 10, gatherStart + p.delay], [0.25, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) * tw;
        return (
          <g key={i} opacity={a}>
            <circle cx={sx} cy={sy} r={p.size * 5 * Math.sqrt(zoom)} fill="url(#pdot)" />
            <circle cx={sx} cy={sy} r={p.size * 0.7 * Math.sqrt(zoom)} fill="#fff" />
          </g>
        );
      })}
    </svg>
  );
};

/** Kapının açılması: iki kanat 3B dönerek açılır, ardında beyaz-altın ışık */
export const OpeningDoor: React.FC<{ zoom: number; open: number; light: number; panelOpacity?: number }> = ({ zoom, open, light, panelOpacity = 1 }) => {
  const cy = archCY + 160;
  const l = DOOR.cx - R;
  const panel = (side: "l" | "r") => (
    <div
      style={{
        position: "absolute",
        left: side === "l" ? l : DOOR.cx,
        top: DOOR.top,
        width: R,
        height: DOOR.h,
        transformOrigin: side === "l" ? "0% 50%" : "100% 50%",
        transform: `rotateY(${(side === "l" ? -1 : 1) * open * 105}deg)`,
        background: "linear-gradient(180deg, rgba(212,183,122,0.10) 0%, rgba(20,44,86,0.35) 100%)",
        borderRadius: side === "l" ? `${R}px 0 0 0` : `0 ${R}px 0 0`,
        boxShadow: "inset 0 0 0 2px rgba(212,183,122,0.6)",
        opacity: panelOpacity * (1 - open * 0.5),
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 26,
          top: 120,
          borderRadius: side === "l" ? `${R - 26}px 0 0 0` : `0 ${R - 26}px 0 0`,
          border: "1.5px solid rgba(212,183,122,0.55)",
        }}
      />
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0, transformOrigin: "0 0", transform: `translate(${DOOR.cx}px,${cy}px) scale(${zoom}) translate(${-DOOR.cx}px,${-cy}px)` }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="odl" cx="50%" cy="55%" r="70%">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.5" stopColor="#fff3d6" />
            <stop offset="1" stopColor={C.goldSoft} />
          </radialGradient>
        </defs>
        <path d={doorPath(0)} fill="url(#odl)" opacity={light} />
      </svg>
      <div style={{ position: "absolute", inset: 0, perspective: 1400, perspectiveOrigin: `${DOOR.cx}px ${cy}px` }}>
        {panel("l")}
        {panel("r")}
      </div>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
        <path d={doorPath(0)} fill="none" stroke="#fff6e2" strokeWidth={2} opacity={panelOpacity} />
      </svg>
    </div>
  );
};
