import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import type { Photo } from "../assets.config";
import { H, W } from "../theme";
import { Dust } from "./Atmosphere";

/**
 * Fotoğrafları sinematik biçimde sıralar: Ken Burns (yavaş zoom + kaydırma), iki katmanlı parallax
 * (bulanık arka kopya + net ön kopya), yumuşak çapraz geçiş ve videonun lacivert/altın paletine uygun renk düzenlemesi.
 */
export const PhotoSequence: React.FC<{ photos: Photo[]; duration: number; xfade?: number; warmth?: number }> = ({
  photos,
  duration,
  xfade = 14,
  warmth = 1,
}) => {
  const frame = useCurrentFrame();
  const n = photos.length;
  const seg = duration / n;
  return (
    <AbsoluteFill style={{ background: "#071A35", overflow: "hidden" }}>
      {photos.map((ph, i) => {
        const a = i * seg;
        const b = (i + 1) * seg;
        if (frame < a - xfade || frame > b + xfade) return null;
        const o = i === 0 ? 1 : interpolate(frame, [a - xfade / 2, a + xfade / 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const p = interpolate(frame, [a - xfade, b + xfade], [0, 1]);
        const zoomIn = i % 2 === 0;
        const scale = zoomIn ? 1.04 + p * 0.1 : 1.14 - p * 0.1;
        const dx = (ph.pan ?? (i % 2 ? -1 : 1)) * (p - 0.5) * 50;
        const blurIn = i === 0 ? 0 : interpolate(frame, [a - xfade / 2, a + xfade / 2], [8, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const pos = `${ph.focusX ?? 50}% ${ph.focusY ?? 50}%`;
        return (
          <AbsoluteFill key={ph.src} style={{ opacity: o }}>
            {/* arka katman: daha yavaş hareket eden, yumuşatılmış kopya — derinlik hissi */}
            <Img
              src={staticFile(ph.src)}
              style={{ position: "absolute", width: W, height: H, objectFit: "cover", objectPosition: pos, transform: `scale(${scale * 1.06}) translateX(${dx * 0.4}px)`, filter: "blur(14px) brightness(0.8)" }}
            />
            {/* ön katman */}
            <Img
              src={staticFile(ph.src)}
              style={{
                position: "absolute",
                width: W,
                height: H,
                objectFit: "cover",
                objectPosition: pos,
                transform: `translateY(${ph.shiftY ?? 0}px) scale(${scale}) translateX(${dx}px)`,
                filter: `blur(${blurIn}px) saturate(0.9) contrast(1.05)`,
                WebkitMaskImage: "radial-gradient(140% 100% at 50% 50%, #000 70%, rgba(0,0,0,0.85) 100%)",
              }}
            />
          </AbsoluteFill>
        );
      })}
      {/* renk düzenlemesi: gölgelerde lacivert, ışıklarda altın */}
      <AbsoluteFill style={{ background: "#0b2350", mixBlendMode: "multiply", opacity: 0.32 }} />
      <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 70% 30%, rgba(255,214,150,${0.22 * warmth}) 0%, rgba(255,214,150,0) 70%)`, mixBlendMode: "screen" }} />
      <Dust count={26} seed="photo" rise={12} color="#ffe2b0" opacity={0.45} size={0.6} />
    </AbsoluteFill>
  );
};
