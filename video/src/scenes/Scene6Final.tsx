import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { ASSETS } from "../assets.config";
import { Dust, StarField } from "../components/Atmosphere";
import { Reveal } from "../components/Text";
import { C, FONT, SAFE, W } from "../theme";

const ease = Easing.bezier(0.22, 1, 0.36, 1);

/** Kırmızı–beyaz ışık geçişleri (çapraz yumuşak hüzmeler) */
const LightSweeps: React.FC = () => {
  const frame = useCurrentFrame();
  const sweep = (start: number, color: string, w: number, op: number) => {
    const x = interpolate(frame, [start, start + 34], [-900, 1500], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });
    return (
      <div
        style={{
          position: "absolute",
          top: -400,
          height: 2800,
          left: x,
          width: w,
          transform: "rotate(18deg)",
          background: `linear-gradient(90deg, rgba(0,0,0,0) 0%, ${color} 50%, rgba(0,0,0,0) 100%)`,
          opacity: op,
          mixBlendMode: "screen",
          filter: "blur(20px)",
        }}
      />
    );
  };
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {sweep(-6, "rgba(220,28,46,0.85)", 520, 1)}
      {sweep(4, "rgba(255,255,255,0.75)", 260, 1)}
      {sweep(40, "rgba(220,28,46,0.5)", 380, 0.8)}
      {sweep(52, "rgba(255,255,255,0.45)", 180, 0.8)}
    </AbsoluteFill>
  );
};

export const Scene6Final: React.FC<{ duration: number; lineFrames: { logo: number; l1: number; l2: number; brand: number; cta: number } }> = ({ lineFrames }) => {
  const frame = useCurrentFrame();
  const intro = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  const underline = interpolate(frame, [lineFrames.l2 + 10, lineFrames.l2 + 34], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const hasLogo = !!ASSETS.logo;
  const logoP = interpolate(frame, [lineFrames.logo, lineFrames.logo + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const pulse = 0.5 + 0.5 * Math.sin(frame / 18);
  return (
    <AbsoluteFill style={{ opacity: intro }}>
      <AbsoluteFill style={{ background: `radial-gradient(110% 70% at 50% 42%, #0f2a55 0%, ${C.navy} 50%, ${C.navyDeep} 100%)` }} />
      <StarField count={260} speed={0.06} seed="s6" opacity={0.55} />
      <Dust count={40} seed="s6d" rise={22} color={C.goldSoft} opacity={0.55} size={0.7} />
      {/* alttan kırmızı ışık */}
      <AbsoluteFill style={{ background: `radial-gradient(70% 22% at 50% 102%, rgba(220,28,46,${0.35 + 0.08 * pulse}) 0%, rgba(220,28,46,0) 100%)` }} />
      <LightSweeps />
      <AbsoluteFill style={{ alignItems: "center" }}>
        {/* resmî logo yuvası — yalnızca orijinal logo dosyası varsa gösterilir */}
        {hasLogo && (
          <div
            style={{
              position: "absolute",
              top: SAFE.top + 10,
              padding: "26px 34px",
              borderRadius: 36,
              background: "#ffffff",
              boxShadow: "0 24px 70px rgba(0,0,0,0.45), 0 0 0 1px rgba(212,183,122,0.5)",
              opacity: logoP,
              transform: `translateY(${(1 - logoP) * 24}px) scale(${0.94 + logoP * 0.06})`,
              filter: `blur(${(1 - logoP) * 10}px)`,
            }}
          >
            {/* Orijinal logo dosyası, değiştirilmeden; mavi yazılar lacivertte kaybolmasın diye beyaz kart üzerinde */}
            <Img src={staticFile(ASSETS.logo!)} style={{ display: "block", height: 280, width: 280 * ASSETS.logoAspect }} />
          </div>
        )}
        <div style={{ position: "absolute", top: hasLogo ? 690 : 470, width: W, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <Reveal at={lineFrames.l1} dur={24}>
            <div style={{ fontFamily: FONT.display, fontWeight: 400, fontSize: 64, lineHeight: 1.18, color: "rgba(255,255,255,0.92)" }}>
              2027'yi sadece
              <br />
              <span style={{ fontWeight: 600, color: C.goldSoft }}>manifest etme.</span>
            </div>
          </Reveal>
          <Reveal at={lineFrames.l2} dur={22} blur={18} rise={34} track={0.12}>
            <div style={{ fontFamily: FONT.display, fontWeight: 800, fontSize: 112, lineHeight: 1, color: C.white, marginTop: 56, letterSpacing: "-0.01em" }}>
              Harekete geç.
            </div>
            <div style={{ height: 10, width: 300, margin: "30px auto 0", background: C.red, borderRadius: 5, transform: `scaleX(${underline})` }} />
          </Reveal>
          <Reveal at={lineFrames.brand} dur={24} track={0.3}>
            <div style={{ marginTop: hasLogo ? 64 : 96, fontFamily: FONT.display, fontWeight: 700, fontSize: 50, letterSpacing: "0.16em", color: C.white }}>
              <span>RE/MAX</span> <span style={{ color: C.white }}>TARGET</span> <span style={{ color: C.goldSoft, fontWeight: 600 }}>İZMİR</span>
            </div>
          </Reveal>
          <Reveal at={lineFrames.cta} dur={24} rise={14}>
            <div
              style={{
                marginTop: 34,
                fontFamily: FONT.body,
                fontWeight: 600,
                fontSize: 38,
                color: C.white,
                padding: "20px 40px",
                borderRadius: 999,
                border: "1.5px solid rgba(212,183,122,0.7)",
                background: "rgba(220,28,46,0.16)",
              }}
            >
              Kariyer fırsatlarımız için bize ulaş.
            </div>
          </Reveal>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
