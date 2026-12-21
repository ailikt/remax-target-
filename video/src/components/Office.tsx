import React from "react";
import { AbsoluteFill, Img, interpolate, random, staticFile, useCurrentFrame } from "remotion";
import { ASSETS } from "../assets.config";
import { C, H, W } from "../theme";
import { Dust } from "./Atmosphere";

/* Arkadan aydınlatılmış (kontra ışık) insan siluetleri: detay yerine ışık ve form —
   çizgi film görünümünden kaçınmak için yumuşak kenar + altın kenar ışığı. */
const Seated: React.FC<{ x: number; y: number; s: number; flip?: boolean; blur?: number; nod?: number }> = ({ x, y, s, flip, blur = 0.8, nod = 0 }) => (
  <g transform={`translate(${x},${y}) scale(${flip ? -s : s},${s})`} filter={blur ? `url(#sb${Math.round(blur * 10)})` : undefined}>
    <path
      d="M-62,120 C-64,60 -52,20 -30,8 C-18,2 -12,0 -10,-8 L10,-8 C12,0 18,2 30,8 C52,20 64,60 62,120 Z"
      fill="#0a0f1a"
    />
    <g transform={`rotate(${nod},0,-20)`}>
      <ellipse cx={0} cy={-40} rx={25} ry={30} fill="#0a0f1a" />
      <path d="M-25,-48 C-22,-78 22,-80 26,-46" fill="#0a0f1a" />
      <path d="M22,-62 C30,-44 28,-24 18,-14" stroke={C.goldSoft} strokeWidth={3} fill="none" opacity={0.55} />
    </g>
    <path d="M30,10 C52,22 60,52 61,90" stroke={C.goldSoft} strokeWidth={3} fill="none" opacity={0.45} />
  </g>
);

const Standing: React.FC<{ x: number; y: number; s: number; t: number }> = ({ x, y, s, t }) => {
  const arm = -38 + Math.sin(t * 1.4) * 6;
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} filter="url(#sb12)">
      {/* bacaklar */}
      <path d="M-26,150 L-30,380 L-8,380 L0,190 L8,380 L30,380 L26,150 Z" fill="#0a0f1a" />
      {/* gövde (ceket) */}
      <path d="M-44,10 C-50,60 -40,120 -32,160 L32,160 C40,120 50,60 44,10 C34,0 18,-6 0,-6 C-18,-6 -34,0 -44,10 Z" fill="#0b111d" />
      {/* işaret eden kol */}
      <g transform={`rotate(${arm},40,20)`}>
        <path d="M36,12 L130,16 L132,32 L38,36 Z" fill="#0b111d" />
        <circle cx={134} cy={24} r={9} fill="#0b111d" />
      </g>
      <path d="M-44,14 C-54,60 -50,110 -46,140 L-34,140 C-36,100 -36,60 -30,24 Z" fill="#0a0f1a" />
      <ellipse cx={0} cy={-36} rx={24} ry={29} fill="#0a0f1a" />
      <path d="M-24,-44 C-20,-74 22,-74 25,-42" fill="#0a0f1a" />
      <path d="M-22,-60 C-30,-40 -28,-20 -18,-12" stroke={C.goldSoft} strokeWidth={3} fill="none" opacity={0.6} />
      <path d="M-44,14 C-50,60 -46,110 -42,150" stroke={C.goldSoft} strokeWidth={2.5} fill="none" opacity={0.5} />
    </g>
  );
};

/** Sahne 4: modern ofis — eğitim / mentorluk ortamı (temsilî illüstrasyon) */
export const OfficeScene: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const p = frame / duration;
  const cam = 1.08 + p * 0.1;
  const par = (k: number) => `translateX(${(p - 0.5) * -40 * k}px)`;

  if (ASSETS.photos.office) {
    return (
      <AbsoluteFill style={{ overflow: "hidden", background: C.navy }}>
        <Img src={staticFile(ASSETS.photos.office)} style={{ width: W, height: H, objectFit: "cover", transform: `scale(${cam}) ${par(1)}` }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(7,26,53,0.35) 0%, rgba(7,26,53,0) 30%, rgba(7,26,53,0.55) 100%)" }} />
      </AbsoluteFill>
    );
  }

  const horizon = 930;
  const vpX = 540;
  return (
    <AbsoluteFill style={{ background: "#0b1322", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${cam})`, transformOrigin: "50% 52%" }}>
        {/* 1) pencere manzarası: altın saatte körfez */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: par(0.3) }}>
          <defs>
            <linearGradient id="osky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#1d3560" />
              <stop offset="0.45" stopColor="#6d6f86" />
              <stop offset="0.78" stopColor="#e2a874" />
              <stop offset="1" stopColor="#f6d39c" />
            </linearGradient>
            <linearGradient id="osea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#c99b6c" />
              <stop offset="0.25" stopColor="#4c5c78" />
              <stop offset="1" stopColor="#1b2a44" />
            </linearGradient>
            <radialGradient id="osun" cx="50%" cy="50%" r="50%">
              <stop offset="0" stopColor="#fff6dc" stopOpacity="1" />
              <stop offset="0.2" stopColor="#ffd9a0" stopOpacity="0.8" />
              <stop offset="1" stopColor="#ffb870" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect x={-60} y={230} width={W + 120} height={horizon - 230} fill="url(#osky)" />
          <circle cx={700} cy={horizon - 40} r={260} fill="url(#osun)" />
          {/* uzak tepeler */}
          <path d={`M-60 ${horizon} L60 ${horizon - 60} L180 ${horizon - 30} L320 ${horizon - 90} L470 ${horizon - 40} L600 ${horizon - 70} L760 ${horizon - 25} L900 ${horizon - 80} L1140 ${horizon - 30} L1140 ${horizon} Z`} fill="#6b6177" opacity={0.6} />
          <rect x={-60} y={horizon} width={W + 120} height={260} fill="url(#osea)" />
          {/* güneş yansıması */}
          {new Array(16).fill(0).map((_, i) => (
            <rect key={i} x={700 - 40 - i * 4 + Math.sin(t * 2 + i) * 10} y={horizon + 8 + i * 12} width={80 + i * 8} height={3} fill="#ffe2b0" opacity={0.55 - i * 0.03} />
          ))}
        </svg>
        {/* 2) cam duvar kayıtları + tavan */}
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: par(0.7) }}>
          <defs>
            <linearGradient id="ofloor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#3a3438" />
              <stop offset="0.3" stopColor="#1a1d26" />
              <stop offset="1" stopColor="#0b0f18" />
            </linearGradient>
            <linearGradient id="orefl" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f3c58e" stopOpacity="0.35" />
              <stop offset="1" stopColor="#f3c58e" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="oceil" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#05080f" />
              <stop offset="1" stopColor="#141a26" />
            </linearGradient>
            <linearGradient id="otable" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5b4433" />
              <stop offset="0.5" stopColor="#3a2a1f" />
              <stop offset="1" stopColor="#1e1611" />
            </linearGradient>
            {[8, 12, 20, 40].map((b) => (
              <filter key={b} id={`sb${b}`} x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation={b / 10} />
              </filter>
            ))}
            <filter id="oglow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>
          {/* tavan */}
          <path d={`M-80 0 L${W + 80} 0 L${W + 80} 250 L-80 250 Z`} fill="url(#oceil)" />
          {/* lineer tavan ışıkları (perspektif) */}
          {[-3, -1, 1, 3].map((k) => {
            const x0 = vpX + k * 300;
            return (
              <g key={k}>
                <line x1={x0} y1={0} x2={vpX + k * 70} y2={240} stroke="#fff1d6" strokeWidth={6} opacity={0.75} />
                <line x1={x0} y1={0} x2={vpX + k * 70} y2={240} stroke="#ffdca0" strokeWidth={26} opacity={0.18} filter="url(#oglow)" />
              </g>
            );
          })}
          {/* cam duvar kayıtları */}
          <rect x={-80} y={240} width={W + 160} height={14} fill="#06090f" />
          {[0, 270, 540, 810, 1080].map((x) => (
            <rect key={x} x={x - 7} y={240} width={14} height={1170 - 240} fill="#070b12" />
          ))}
          <rect x={-80} y={420} width={W + 160} height={6} fill="#070b12" opacity={0.9} />
          {/* zemin */}
          <rect x={-80} y={1160} width={W + 160} height={H - 1160} fill="url(#ofloor)" />
          <rect x={-80} y={1160} width={W + 160} height={420} fill="url(#orefl)" />
          {/* cam pano (eğitim) + kırmızı yükselen grafik */}
          <g transform="translate(640,560)">
            <rect x={0} y={0} width={330} height={250} rx={6} fill="rgba(255,255,255,0.10)" stroke="rgba(255,255,255,0.45)" strokeWidth={2} />
            <polyline points="30,210 95,170 150,182 210,120 260,96 300,40" fill="none" stroke={C.red} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round"
              strokeDasharray={420} strokeDashoffset={420 * (1 - Math.min(1, Math.max(0, (frame - 30) / 60)))} />
            <path d="M286,40 L304,36 L300,56" fill="none" stroke={C.red} strokeWidth={6} strokeLinecap="round" opacity={frame > 85 ? 1 : 0} />
            {[60, 90, 120].map((yy, i) => <rect key={i} x={30} y={yy - 30} width={110 - i * 20} height={6} rx={3} fill="rgba(255,255,255,0.55)" />)}
            <rect x={150} y={250} width={8} height={180} fill="#0a0f1a" />
          </g>
          {/* sunum yapan mentor */}
          <Standing x={560} y={770} s={1.0} t={t} />
          {/* konferans masası (perspektif) */}
          <path d="M250 1060 L830 1060 L1040 1420 L40 1420 Z" fill="url(#otable)" />
          <path d="M250 1060 L830 1060" stroke="#d9b07c" strokeWidth={3} opacity={0.6} />
          <path d="M40 1420 L1040 1420 L1040 1446 L40 1446 Z" fill="#120d0a" />
          {/* masa üstü: dizüstüler ve fincanlar */}
          {[
            [330, 1120, 0.75],
            [700, 1120, 0.75],
            [250, 1260, 1],
            [760, 1260, 1],
          ].map(([x, y, s], i) => (
            <g key={i} transform={`translate(${x},${y}) scale(${s})`}>
              <path d="M0 0 L70 0 L80 46 L-10 46 Z" fill="#1d2330" />
              <path d="M6 4 L64 4 L71 40 L-1 40 Z" fill="#bcd2ff" opacity={0.18 + 0.05 * Math.sin(t * 2 + i)} />
            </g>
          ))}
          {[[470, 1150], [600, 1300], [420, 1330]].map(([x, y], i) => (
            <g key={i}>
              <ellipse cx={x} cy={y} rx={16} ry={6} fill="#efe6d6" />
              <rect x={x - 16} y={y} width={32} height={20} fill="#e5dccb" />
            </g>
          ))}
          {/* masa çevresindeki danışmanlar */}
          <Seated x={210} y={1010} s={0.82} blur={1.2} nod={Math.sin(t * 1.3) * 3} />
          <Seated x={330} y={960} s={0.68} blur={2} nod={Math.sin(t * 1.1 + 1) * 3} />
          <Seated x={870} y={1010} s={0.82} flip blur={1.2} nod={Math.sin(t * 1.2 + 2) * 3} />
          <Seated x={760} y={960} s={0.68} flip blur={2} nod={Math.sin(t * 0.9 + 3) * 3} />
          <Seated x={90} y={1250} s={1.25} blur={0.8} nod={Math.sin(t * 1.0 + 4) * 2} />
          <Seated x={990} y={1250} s={1.25} flip blur={0.8} nod={Math.sin(t * 1.4 + 5) * 2} />
        </svg>
        {/* 3) pencereden giren ışık hüzmeleri */}
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(115deg, rgba(255,214,150,0) 30%, rgba(255,214,150,0.16) 42%, rgba(255,214,150,0) 50%, rgba(255,214,150,0.10) 60%, rgba(255,214,150,0) 68%)",
            mixBlendMode: "screen",
            transform: `translateX(${Math.sin(t * 0.5) * 20}px)`,
          }}
        />
        <Dust count={40} seed="office" rise={14} color="#ffe2b0" opacity={0.7} size={0.6} />
      </AbsoluteFill>
      {/* 4) ön plan bokeh (sığ alan derinliği) */}
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, transform: par(1.6) }}>
        <defs>
          <radialGradient id="obk">
            <stop offset="0" stopColor="#ffe3b5" stopOpacity="0.55" />
            <stop offset="0.75" stopColor="#ffd08a" stopOpacity="0.25" />
            <stop offset="1" stopColor="#ffd08a" stopOpacity="0" />
          </radialGradient>
        </defs>
        {new Array(9).fill(0).map((_, i) => (
          <circle key={i} cx={random(`bk${i}`) * W} cy={1500 + random(`bky${i}`) * 400} r={40 + random(`bkr${i}`) * 70} fill="url(#obk)" opacity={0.5} />
        ))}
      </svg>
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,10,20,0.45) 0%, rgba(5,10,20,0) 25%, rgba(5,10,20,0) 65%, rgba(5,10,20,0.7) 100%)" }} />
    </AbsoluteFill>
  );
};
