import React from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import { ASSETS } from "../assets.config";
import { C, H, W } from "../theme";
import { Dust } from "./Atmosphere";

/* İzmir Konak Saat Kulesi'nden esinlenen silüet (kamu simgesi; yaklaşık form) */
const ClockTower: React.FC<{ x: number; base: number; s: number }> = ({ x, base, s }) => (
  <g transform={`translate(${x},${base}) scale(${s})`} fill="#0d1526">
    <rect x={-60} y={-20} width={120} height={20} />
    <rect x={-50} y={-110} width={100} height={92} />
    <rect x={-42} y={-200} width={84} height={92} />
    <rect x={-34} y={-280} width={68} height={82} />
    <rect x={-27} y={-345} width={54} height={66} />
    <circle cx={0} cy={-312} r={17} fill="#f3d9a4" opacity={0.9} />
    <path d="M-22,-345 L-22,-370 C-22,-392 22,-392 22,-370 L22,-345 Z" />
    <rect x={-3} y={-420} width={6} height={50} />
    {[-30, 0, 30].map((dx) => (
      <path key={dx} d={`M${dx - 9},-30 L${dx - 9},-70 C${dx - 9},-84 ${dx + 9},-84 ${dx + 9},-70 L${dx + 9},-30 Z`} fill="#e9b87a" opacity={0.75} />
    ))}
    {[-20, 20].map((dx) => (
      <path key={dx} d={`M${dx - 8},-130 L${dx - 8},-170 C${dx - 8},-182 ${dx + 8},-182 ${dx + 8},-170 L${dx + 8},-130 Z`} fill="#e9b87a" opacity={0.6} />
    ))}
  </g>
);

const Palm: React.FC<{ x: number; base: number; s: number; t: number; seed: number }> = ({ x, base, s, t, seed }) => {
  const sway = Math.sin(t * 0.9 + seed) * 2.5;
  return (
    <g transform={`translate(${x},${base}) scale(${s})`} fill="none" stroke="#0a1120" strokeLinecap="round">
      <path d={`M0,0 C6,-120 -8,-240 ${10 + sway},-360`} strokeWidth={14} />
      <g transform={`translate(${10 + sway},-360) rotate(${sway})`}>
        {[-160, -125, -90, -55, -20, 15, 200, 160].map((a, i) => {
          const r = 150 - (i % 3) * 18;
          const ex = Math.cos((a * Math.PI) / 180) * r;
          const ey = Math.sin((a * Math.PI) / 180) * r * 0.55 + 40;
          return <path key={i} d={`M0,0 Q${ex * 0.5},${ey * 0.2 - 50} ${ex},${ey}`} strokeWidth={9} />;
        })}
      </g>
    </g>
  );
};

/** Sahne 5: İzmir — altın saatte Kordon & körfez (temsilî illüstrasyon) */
export const IzmirScene: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const p = frame / duration;
  const pan = (k: number) => `translateX(${(0.5 - p) * 90 * k}px)`;
  const hz = 1180;

  const team = ASSETS.photos.team;
  if (team.length) {
    const idx = Math.min(team.length - 1, Math.floor(p * team.length));
    return (
      <AbsoluteFill style={{ overflow: "hidden", background: C.navy }}>
        <Img src={staticFile(team[idx])} style={{ width: W, height: H, objectFit: "cover", transform: `scale(${1.08 + p * 0.08}) ${pan(1)}` }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(7,26,53,0.6) 0%, rgba(7,26,53,0.1) 45%, rgba(7,26,53,0.7) 100%)" }} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ background: C.navy, overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${1.06 + p * 0.06})` }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <linearGradient id="isky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={C.navyDeep} />
              <stop offset="0.35" stopColor={C.navy} />
              <stop offset="0.62" stopColor="#3c4a6e" />
              <stop offset="0.82" stopColor="#c98f6c" />
              <stop offset="1" stopColor="#f2c88f" />
            </linearGradient>
            <linearGradient id="isea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#d6a674" />
              <stop offset="0.2" stopColor="#5b5f7b" />
              <stop offset="1" stopColor="#0d1a33" />
            </linearGradient>
            <radialGradient id="isun">
              <stop offset="0" stopColor="#fff5da" />
              <stop offset="0.15" stopColor="#ffd59a" stopOpacity="0.85" />
              <stop offset="1" stopColor="#ff9f6a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect x={-100} y={0} width={W + 200} height={hz} fill="url(#isky)" />
          {/* yıldızlar hâlâ seçiliyor: hikâyenin devamlılığı */}
          {new Array(50).fill(0).map((_, i) => (
            <circle key={i} cx={random(`iz${i}`) * W} cy={random(`izy${i}`) * 650} r={0.8 + random(`izr${i}`) * 1.4} fill="#fff"
              opacity={(0.3 + 0.4 * Math.sin(t * 2 + i)) * (1 - random(`izy${i}`) * 0.6)} />
          ))}
          <circle cx={300} cy={hz - 30} r={330} fill="url(#isun)" />
        </svg>
        {/* uzak dağlar (Karşıyaka / Yamanlar yönü) */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: pan(0.2) }}>
          <path d={`M-200 ${hz} L-40 ${hz - 120} L120 ${hz - 70} L300 ${hz - 160} L520 ${hz - 90} L700 ${hz - 150} L900 ${hz - 70} L1100 ${hz - 130} L1300 ${hz - 60} L1300 ${hz} Z`} fill="#4f4b66" opacity={0.75} />
          {/* karşı kıyı şehir ışıkları */}
          {new Array(70).fill(0).map((_, i) => (
            <circle key={i} cx={-150 + random(`cl${i}`) * 1400} cy={hz - 6 - random(`cly${i}`) * 30} r={1.6}
              fill={i % 4 === 0 ? "#ffffff" : "#ffd59a"} opacity={0.5 + 0.4 * Math.sin(t * 3 + i)} />
          ))}
        </svg>
        {/* körfez */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: pan(0.4) }}>
          <rect x={-200} y={hz} width={W + 400} height={H - hz} fill="url(#isea)" />
          {new Array(22).fill(0).map((_, i) => (
            <rect key={i} x={300 - 60 - i * 6 + Math.sin(t * 1.7 + i * 0.8) * 16} y={hz + 6 + i * 13} width={120 + i * 12} height={3} fill="#ffe0ae" opacity={0.6 - i * 0.025} />
          ))}
        </svg>
        {/* modern kuleler + Saat Kulesi + Kordon */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: pan(0.8) }}>
          <defs>
            <linearGradient id="itw" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#141f36" />
              <stop offset="1" stopColor="#0b1222" />
            </linearGradient>
          </defs>
          {[
            [700, 300, 90],
            [800, 420, 110],
            [930, 360, 80],
            [1030, 260, 120],
          ].map(([x, h, w], i) => (
            <g key={i}>
              <rect x={x} y={hz + 120 - h - 300} width={w} height={h + 300} fill="url(#itw)" />
              {new Array(Math.floor((h + 260) / 26)).fill(0).map((_, r) => (
                <rect key={r} x={x + 8} y={hz + 120 - h - 290 + r * 26} width={w - 16} height={3}
                  fill="#ffd59a" opacity={random(`tw${i}-${r}`) > 0.55 ? 0.55 : 0.08} />
              ))}
              <rect x={x} y={hz + 120 - h - 300} width={3} height={h + 300} fill="#f2c88f" opacity={0.35} />
            </g>
          ))}
          <ClockTower x={420} base={hz + 120} s={0.95} />
          {/* Kordon rıhtımı */}
          <rect x={-200} y={hz + 110} width={W + 400} height={40} fill="#0b1222" />
          <rect x={-200} y={hz + 110} width={W + 400} height={3} fill="#f2c88f" opacity={0.5} />
          <Palm x={140} base={hz + 115} s={1.05} t={t} seed={0} />
          <Palm x={610} base={hz + 115} s={0.8} t={t} seed={1.3} />
          {/* sokak lambaları */}
          {[60, 300, 520, 760, 980].map((x, i) => (
            <g key={i}>
              <rect x={x} y={hz + 20} width={4} height={92} fill="#0b1222" />
              <circle cx={x + 2} cy={hz + 18} r={7} fill="#fff1d0" />
              <circle cx={x + 2} cy={hz + 18} r={26} fill="#ffd59a" opacity={0.22} />
            </g>
          ))}
        </svg>
        {/* ön plan: Kordon'da yürüyen danışman ve müşteriler (kontra ışık siluet) */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: pan(1.3) }}>
          <defs>
            <filter id="ib" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="1.4" />
            </filter>
          </defs>
          <rect x={-200} y={hz + 150} width={W + 400} height={H} fill="#070d19" />
          {[
            [250 + t * 14, 1.0],
            [335 + t * 14, 0.96],
            [430 + t * 14, 1.02],
          ].map(([x, s], i) => {
            const step = Math.sin(t * 4 + i) * 10;
            return (
              <g key={i} transform={`translate(${x},${hz + 150}) scale(${s})`} filter="url(#ib)" fill="#05080f">
                <ellipse cx={0} cy={-232} rx={19} ry={23} />
                <path d="M-32,-200 C-36,-150 -30,-110 -26,-90 L26,-90 C30,-110 36,-150 32,-200 C24,-210 -24,-210 -32,-200 Z" />
                <path d={`M-22,-92 L${-24 + step},0 L${-10 + step},0 L0,-80 L${10 - step},0 L${24 - step},0 L22,-92 Z`} />
                <path d="M22,-196 C34,-180 38,-150 36,-120" stroke={C.goldSoft} strokeWidth={2.5} fill="none" opacity={0.6} />
                <path d="M14,-250 C22,-240 22,-222 14,-212" stroke={C.goldSoft} strokeWidth={2.5} fill="none" opacity={0.6} />
                {i === 0 && <rect x={24} y={-160} width={30} height={40} rx={3} fill="#cfe0ff" opacity={0.35} />}
              </g>
            );
          })}
        </svg>
        <Dust count={30} seed="izmir" rise={12} color="#ffe2b0" opacity={0.5} size={0.6} />
      </AbsoluteFill>
      {/* üst bölge koyulaştırma — kartlar ve yazılar okunsun */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(3,12,28,0.75) 0%, rgba(3,12,28,0.25) 45%, rgba(3,12,28,0) 60%, rgba(3,12,28,0.5) 100%)" }} />
    </AbsoluteFill>
  );
};
