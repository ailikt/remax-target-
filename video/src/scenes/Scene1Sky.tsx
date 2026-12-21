import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { Dust, NightSky, StarField } from "../components/Atmosphere";
import { Reveal, goldText } from "../components/Text";
import { C, FONT, W, H } from "../theme";

type P = [number, number];
// Özgün, soyut takımyıldız desenleri (ekran koordinatı)
const CONSTELLATIONS: { pts: P[]; edges: [number, number][]; start: number }[] = [
  {
    pts: [[170, 420], [265, 360], [380, 395], [450, 300], [560, 330], [620, 250]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]],
    start: 8,
  },
  {
    pts: [[700, 1180], [790, 1100], [905, 1140], [860, 1250], [760, 1290], [960, 1020]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [2, 5]],
    start: 60,
  },
  {
    pts: [[140, 1240], [235, 1330], [330, 1300], [395, 1400], [300, 1470]],
    edges: [[0, 1], [1, 2], [2, 3], [3, 4]],
    start: 110,
  },
];

const ease = Easing.bezier(0.45, 0, 0.2, 1);

export const Constellations: React.FC<{ zoom: number; opacity?: number }> = ({ zoom, opacity = 1 }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const tf = (p: P): P => [W / 2 + (p[0] - W / 2) * zoom, H / 2 + (p[1] - H / 2) * zoom];
  return (
    <svg width={W} height={H} style={{ position: "absolute", inset: 0, opacity }}>
      <defs>
        <radialGradient id="cstar">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.2" stopColor={C.goldSoft} stopOpacity="0.8" />
          <stop offset="1" stopColor={C.gold} stopOpacity="0" />
        </radialGradient>
        <filter id="cglow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {CONSTELLATIONS.map((c, ci) => (
        <g key={ci}>
          {c.edges.map(([a, b], ei) => {
            const s = c.start + ei * 9;
            const p = interpolate(frame, [s, s + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
            const A = tf(c.pts[a]);
            const B = tf(c.pts[b]);
            return (
              <line
                key={ei}
                x1={A[0]}
                y1={A[1]}
                x2={A[0] + (B[0] - A[0]) * p}
                y2={A[1] + (B[1] - A[1]) * p}
                stroke={C.gold}
                strokeOpacity={0.55}
                strokeWidth={1.6}
                filter="url(#cglow)"
              />
            );
          })}
          {c.pts.map((pt, pi) => {
            const s = c.start + Math.max(0, pi - 1) * 9;
            const a = interpolate(frame, [s, s + 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const P2 = tf(pt);
            const tw = 0.75 + 0.25 * Math.sin(t * 2.2 + pi * 1.7 + ci);
            return (
              <g key={pi} opacity={a * tw}>
                <circle cx={P2[0]} cy={P2[1]} r={22} fill="url(#cstar)" />
                <circle cx={P2[0]} cy={P2[1]} r={3.2} fill="#fff" />
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
};

export const Scene1Sky: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const zoom = interpolate(frame, [0, duration], [1, 1.14]);
  const intro = interpolate(frame, [0, 24], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ opacity: intro }}>
      <NightSky />
      <StarField speed={0.2} seed="s1" />
      <Constellations zoom={zoom} />
      <Dust count={26} seed="s1d" rise={18} opacity={0.6} size={0.7} />
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", transform: `scale(${1 + frame / 4000})` }}>
        <div style={{ textAlign: "center", marginTop: -140 }}>
          <Reveal at={12} dur={34} blur={24} rise={30} track={0.2}>
            <div
              style={{
                fontFamily: FONT.display,
                fontWeight: 300,
                fontSize: 300,
                lineHeight: 1,
                letterSpacing: "-0.02em",
                ...goldText,
                filter: "drop-shadow(0 0 30px rgba(212,183,122,0.35))",
              }}
            >
              21
            </div>
          </Reveal>
          <Reveal at={26} dur={30} blur={18}>
            <div
              style={{
                fontFamily: FONT.serif,
                fontStyle: "italic",
                fontWeight: 500,
                fontSize: 124,
                lineHeight: 1,
                marginTop: -6,
                color: "#F3E6C6",
                textShadow: "0 0 30px rgba(212,183,122,0.35)",
              }}
            >
              Aralık
            </div>
          </Reveal>
          <Reveal at={58} dur={30} blur={8} rise={14}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 22, marginTop: 44 }}>
              <div style={{ width: 70, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
              <div
                style={{
                  fontFamily: FONT.body,
                  fontWeight: 500,
                  fontSize: 30,
                  letterSpacing: "0.32em",
                  color: "rgba(255,255,255,0.78)",
                }}
              >
                YILIN EN UZUN GECESİ
              </div>
              <div style={{ width: 70, height: 1, background: `linear-gradient(270deg, transparent, ${C.gold})` }} />
            </div>
          </Reveal>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
