import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { SUBTITLES, f } from "../timeline";
import { C, FONT, SAFE, W } from "../theme";

const ease = Easing.bezier(0.22, 1, 0.36, 1);

/** Yumuşak, sinematik metin girişi: bulanıklıktan netleşme + hafif yükselme + harf aralığı daralması */
export const Reveal: React.FC<{
  at: number; // kare (Sequence'e göre)
  out?: number; // çıkış karesi
  dur?: number;
  rise?: number;
  blur?: number;
  track?: number; // başlangıç ek harf aralığı (em)
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ at, out, dur = 22, rise = 26, blur = 14, track = 0.08, children, style }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [at, at + dur], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const o = out === undefined ? 1 : interpolate(frame, [out, out + 14], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        opacity: p * o,
        transform: `translateY(${(1 - p) * rise - (1 - o) * 10}px)`,
        filter: `blur(${(1 - p) * blur + (1 - o) * 6}px)`,
        letterSpacing: `${(1 - p) * track}em`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Seslendirmeye senkron Türkçe altyazılar — Reels güvenli alanının alt bandında. */
export const Subtitles: React.FC = () => {
  const frame = useCurrentFrame();
  const cue = SUBTITLES.find((s) => frame >= f(s.start) && frame < f(s.end));
  if (!cue) return null;
  const a = f(cue.start);
  const b = f(cue.end);
  const o = Math.min(
    interpolate(frame, [a, a + 5], [0, 1], { extrapolateRight: "clamp" }),
    interpolate(frame, [b - 5, b], [1, 0], { extrapolateLeft: "clamp" }),
  );
  const y = interpolate(frame, [a, a + 8], [10, 0], { extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute",
          left: SAFE.left + 30,
          width: W - 2 * (SAFE.left + 30),
          top: SAFE.bottom - 150,
          height: 150,
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "center",
          opacity: o,
          transform: `translateY(${y}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONT.body,
            fontWeight: 600,
            fontSize: 44,
            lineHeight: 1.25,
            color: C.white,
            textAlign: "center",
            padding: "14px 30px 16px",
            borderRadius: 18,
            background: "rgba(3,12,28,0.52)",
            boxShadow: "0 10px 40px rgba(0,0,0,0.25)",
            textShadow: "0 2px 10px rgba(0,0,0,0.55)",
            maxWidth: 860,
          }}
        >
          {cue.text}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Altın degrade metin */
export const goldText: React.CSSProperties = {
  background: `linear-gradient(180deg, #F6EBCF 0%, ${C.gold} 55%, ${C.goldDeep} 100%)`,
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
};

/** "Temsilî görsel" ibaresi — illüstrasyonların gerçek Target ofisi sanılmaması için */
export const RepresentativeNote: React.FC<{ opacity?: number }> = ({ opacity = 1 }) => (
  <div
    style={{
      position: "absolute",
      left: SAFE.left,
      top: SAFE.top - 10,
      fontFamily: FONT.body,
      fontWeight: 500,
      fontSize: 22,
      letterSpacing: "0.06em",
      color: "rgba(255,255,255,0.62)",
      opacity,
      textShadow: "0 1px 6px rgba(0,0,0,0.6)",
    }}
  >
    Temsilî görseldir
  </div>
);
