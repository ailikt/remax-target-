import React from "react";
import { AbsoluteFill } from "remotion";
import { FilmFinish, NightSky, StarField } from "./components/Atmosphere";
import { goldText } from "./components/Text";
import { Constellations } from "./scenes/Scene1Sky";
import { StarPortal } from "./components/Portal";
import { C, FONT } from "./theme";

/** Reels kapak görseli (output/cover.png). Önemli içerik 4:5 / 1:1 kırpmada da görünür kalacak şekilde ortada. */
export const Cover: React.FC = () => (
  <AbsoluteFill>
    <NightSky />
    <StarField seed="cover" />
    <div style={{ position: "absolute", inset: 0, opacity: 0.55 }}>
      <StarPortal gatherStart={-200} zoom={1.0} glow={0.55} />
    </div>
    <Constellations zoom={1.08} opacity={0.6} />
    <AbsoluteFill style={{ background: "radial-gradient(60% 35% at 50% 50%, rgba(3,12,28,0.65) 0%, rgba(3,12,28,0) 100%)" }} />
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      <div style={{ fontFamily: FONT.body, fontWeight: 600, fontSize: 32, letterSpacing: "0.38em", color: C.goldSoft, marginBottom: 20 }}>MANIFEST</div>
      <div style={{ fontFamily: FONT.display, fontWeight: 300, fontSize: 280, lineHeight: 1, ...goldText }}>21</div>
      <div style={{ fontFamily: FONT.serif, fontStyle: "italic", fontWeight: 500, fontSize: 120, lineHeight: 1, color: "#F3E6C6", marginTop: -4 }}>Aralık</div>
      <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 52, lineHeight: 1.25, color: C.white, marginTop: 60 }}>
        Evrenden beklediğin
        <br />
        işaret bu olabilir mi?
      </div>
      <div style={{ width: 120, height: 6, background: C.red, borderRadius: 3, marginTop: 40 }} />
      <div style={{ fontFamily: FONT.display, fontWeight: 700, fontSize: 34, letterSpacing: "0.18em", color: C.white, marginTop: 34 }}>
        RE/MAX TARGET <span style={{ color: C.goldSoft }}>İZMİR</span>
      </div>
    </AbsoluteFill>
    <FilmFinish grain={0.05} />
  </AbsoluteFill>
);
