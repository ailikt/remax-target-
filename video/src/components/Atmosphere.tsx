import React, { useMemo } from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import { C, H, W } from "../theme";

/* ------------------------------------------------------------------ yıldız alanı
 * Gerçek 3B izdüşüm: her yıldızın x,y,z konumu var; kamera z ekseninde ileri gider.
 * Böylece "kamera yavaşça ileri hareket ediyor" hissi parallax ile doğal oluşur. */
type Star = { x: number; y: number; z: number; s: number; tw: number; warm: number };

export const StarField: React.FC<{
  count?: number;
  speed?: number; // birim/sn
  seed?: string;
  opacity?: number;
  brightness?: number;
}> = ({ count = 520, speed = 0.18, seed = "sky", opacity = 1, brightness = 1 }) => {
  const frame = useCurrentFrame();
  const stars = useMemo<Star[]>(
    () =>
      new Array(count).fill(0).map((_, i) => ({
        x: (random(`${seed}x${i}`) - 0.5) * 3.2,
        y: (random(`${seed}y${i}`) - 0.5) * 5.4,
        z: 0.25 + random(`${seed}z${i}`) * 3.5,
        s: 0.4 + Math.pow(random(`${seed}s${i}`), 3) * 2.4,
        tw: random(`${seed}t${i}`) * Math.PI * 2,
        warm: random(`${seed}w${i}`),
      })),
    [count, seed],
  );
  const t = frame / 30;
  const camZ = t * speed;
  const focal = 520;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity }}>
      <defs>
        <radialGradient id={`glow-${seed}`}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="0.25" stopColor={C.goldSoft} stopOpacity="0.35" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0" />
        </radialGradient>
      </defs>
      {stars.map((st, i) => {
        let z = st.z - camZ;
        z = ((((z - 0.25) % 3.5) + 3.5) % 3.5) + 0.25; // sonsuz döngü
        const px = W / 2 + (st.x / z) * focal;
        const py = H / 2 + (st.y / z) * focal;
        if (px < -40 || px > W + 40 || py < -40 || py > H + 40) return null;
        const fadeNear = interpolate(z, [0.25, 0.6], [0, 1], { extrapolateRight: "clamp" });
        const fadeFar = interpolate(z, [3.0, 3.75], [1, 0], { extrapolateLeft: "clamp" });
        const tw = 0.55 + 0.45 * Math.sin(t * (1.2 + (i % 5) * 0.35) + st.tw);
        const r = (st.s / z) * 1.25;
        const a = Math.min(1, fadeNear * fadeFar * tw * brightness * (0.35 + 0.65 / z));
        const col = st.warm > 0.72 ? C.goldSoft : st.warm > 0.55 ? "#cfe0ff" : "#ffffff";
        return (
          <g key={i}>
            {r > 1.6 && <circle cx={px} cy={py} r={r * 7} fill={`url(#glow-${seed})`} opacity={a * 0.55} />}
            <circle cx={px} cy={py} r={Math.max(0.6, r)} fill={col} opacity={a} />
          </g>
        );
      })}
    </svg>
  );
};

/* ------------------------------------------------------------------ gece göğü arka planı */
export const NightSky: React.FC<{ glow?: number; hue?: string }> = ({ glow = 1, hue = C.gold }) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 90) * 30;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(120% 70% at 50% ${105 + drift / 20}%, #16305a 0%, ${C.navy} 45%, ${C.navyDeep} 100%)`,
      }}
    >
      {/* uzak galaksi sisi */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(60% 30% at ${35 + drift / 10}% 38%, rgba(212,183,122,${0.10 * glow}) 0%, rgba(212,183,122,0) 70%),
                       radial-gradient(50% 25% at 70% 62%, rgba(90,130,200,${0.10 * glow}) 0%, rgba(90,130,200,0) 70%)`,
          filter: "blur(10px)",
        }}
      />
      <AbsoluteFill
        style={{
          background: `linear-gradient(180deg, rgba(0,0,0,0) 60%, ${hue}11 100%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/* ------------------------------------------------------------------ yükselen altın parçacıklar */
export const Dust: React.FC<{
  count?: number;
  seed?: string;
  color?: string;
  rise?: number; // px/sn
  area?: { x: number; y: number; w: number; h: number };
  opacity?: number;
  size?: number;
}> = ({ count = 60, seed = "dust", color = C.goldSoft, rise = 40, area = { x: 0, y: 0, w: W, h: H }, opacity = 1, size = 1 }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity }}>
      <defs>
        <radialGradient id={`dust-${seed}`}>
          <stop offset="0" stopColor={color} stopOpacity="1" />
          <stop offset="0.4" stopColor={color} stopOpacity="0.4" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      {new Array(count).fill(0).map((_, i) => {
        const r0 = random(`${seed}${i}`);
        const r1 = random(`${seed}b${i}`);
        const r2 = random(`${seed}c${i}`);
        const speed = rise * (0.5 + r2);
        const life = area.h / speed;
        const p = ((t + r1 * life) % life) / life; // 0..1
        const x = area.x + r0 * area.w + Math.sin(t * (0.6 + r2) + r0 * 10) * 18;
        const y = area.y + area.h * (1 - p);
        const a = Math.sin(p * Math.PI) * (0.4 + 0.6 * r1);
        const s = (2 + r2 * 6) * size;
        return <circle key={i} cx={x} cy={y} r={s} fill={`url(#dust-${seed})`} opacity={a} />;
      })}
    </svg>
  );
};

/* ------------------------------------------------------------------ film greni + vinyet */
export const FilmFinish: React.FC<{ grain?: number; vignette?: number }> = ({ grain = 0.06, vignette = 0.55 }) => {
  const frame = useCurrentFrame();
  const idx = Math.floor(frame / 2) % 8;
  return (
    <>
      <AbsoluteFill
        style={{
          background: `radial-gradient(130% 85% at 50% 50%, rgba(0,0,0,0) 55%, rgba(2,8,20,${vignette}) 100%)`,
          pointerEvents: "none",
        }}
      />
      <Img
        src={staticFile(`textures/grain${idx}.png`)}
        style={{ position: "absolute", inset: 0, width: W, height: H, opacity: grain, mixBlendMode: "overlay" }}
      />
    </>
  );
};

/* ------------------------------------------------------------------ ışık sızıntısı / bloom geçişi */
export const LightBloom: React.FC<{ strength: number; color?: string; x?: string; y?: string }> = ({
  strength,
  color = C.goldSoft,
  x = "50%",
  y = "50%",
}) => {
  if (strength <= 0.001) return null;
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(80% 55% at ${x} ${y}, ${color} 0%, rgba(255,255,255,0) 70%)`,
        opacity: strength,
        mixBlendMode: "screen",
        pointerEvents: "none",
      }}
    />
  );
};
