import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { IzmirScene } from "../components/Izmir";
import { RepresentativeNote } from "../components/Text";
import { C, FONT, SAFE } from "../theme";

const ease = Easing.bezier(0.22, 1, 0.36, 1);

const Icon: React.FC<{ kind: number }> = ({ kind }) => {
  const st = { fill: "none", stroke: C.white, strokeWidth: 2.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (kind === 0)
    return (
      <svg width={56} height={56} viewBox="0 0 56 56">
        <path d="M6 22 L28 12 L50 22 L28 32 Z" {...st} />
        <path d="M16 27 V38 C16 42 40 42 40 38 V27" {...st} />
        <path d="M50 22 V34" {...st} />
      </svg>
    );
  if (kind === 1)
    return (
      <svg width={56} height={56} viewBox="0 0 56 56">
        <circle cx={28} cy={28} r={20} {...st} />
        <path d="M36 20 L31 31 L20 36 L25 25 Z" {...st} />
      </svg>
    );
  return (
    <svg width={56} height={56} viewBox="0 0 56 56">
      <circle cx={28} cy={20} r={7} {...st} />
      <circle cx={12} cy={24} r={5} {...st} />
      <circle cx={44} cy={24} r={5} {...st} />
      <path d="M16 44 C16 34 40 34 40 44" {...st} />
      <path d="M4 42 C4 36 12 33 18 35" {...st} />
      <path d="M52 42 C52 36 44 33 38 35" {...st} />
    </svg>
  );
};

const LABELS = ["Eğitim", "Mentorluk", "Güçlü bir ekip"];

export const Scene5Izmir: React.FC<{ duration: number; labelFrames: number[] }> = ({ duration, labelFrames }) => {
  const frame = useCurrentFrame();
  const head = interpolate(frame, [6, 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  return (
    <AbsoluteFill>
      <IzmirScene duration={duration} />
      <RepresentativeNote />
      <div style={{ position: "absolute", left: 0, right: 0, top: SAFE.top + 40, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <div style={{ opacity: head, transform: `translateY(${(1 - head) * 16}px)`, display: "flex", alignItems: "center", gap: 18, marginBottom: 30 }}>
          <div style={{ width: 54, height: 2, background: C.red }} />
          <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 30, letterSpacing: "0.42em", color: C.goldSoft }}>İZMİR</div>
          <div style={{ width: 54, height: 2, background: C.red }} />
        </div>
        {LABELS.map((l, i) => {
          const s = labelFrames[i];
          const p = interpolate(frame, [s - 4, s + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
          const bar = interpolate(frame, [s, s + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
          return (
            <div
              key={l}
              style={{
                width: 660,
                height: 112,
                marginBottom: 18,
                borderRadius: 20,
                background: "linear-gradient(90deg, rgba(7,26,53,0.86) 0%, rgba(7,26,53,0.62) 100%)",
                border: "1px solid rgba(255,255,255,0.16)",
                boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
                display: "flex",
                alignItems: "center",
                position: "relative",
                overflow: "hidden",
                opacity: p,
                transform: `translateX(${(1 - p) * -60}px)`,
                filter: `blur(${(1 - p) * 8}px)`,
              }}
            >
              <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 8, background: C.red, transform: `scaleY(${bar})` }} />
              <div style={{ marginLeft: 46, marginRight: 30, opacity: 0.95 }}>
                <Icon kind={i} />
              </div>
              <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 54, color: C.white, letterSpacing: "0.01em" }}>{l}</div>
              {/* parlama geçişi */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  width: 160,
                  left: interpolate(frame, [s + 4, s + 30], [-200, 760], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
                  background: "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.18) 50%, rgba(255,255,255,0) 100%)",
                  transform: "skewX(-20deg)",
                }}
              />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
