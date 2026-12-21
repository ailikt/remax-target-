import React from "react";
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { FilmFinish, LightBloom } from "./components/Atmosphere";
import { Subtitles } from "./components/Text";
import { Scene1Sky } from "./scenes/Scene1Sky";
import { Scene2Notebook } from "./scenes/Scene2Notebook";
import { Scene3Portal } from "./scenes/Scene3Portal";
import { Scene4Office } from "./scenes/Scene4Office";
import { Scene5Izmir } from "./scenes/Scene5Izmir";
import { Scene6Final } from "./scenes/Scene6Final";
import { f, scene, wordFrame } from "./timeline";
import { C } from "./theme";

/** Sahneler arası çakışma (çapraz geçiş) kare sayısı */
const OV = 14;

const Fade: React.FC<{ frames: number; children: React.ReactNode }> = ({ frames, children }) => {
  const frame = useCurrentFrame();
  const o = frames ? interpolate(frame, [0, frames], [0, 1], { extrapolateRight: "clamp" }) : 1;
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

const Bloom: React.FC<{ at: number; color?: string; dur?: number; peak?: number }> = ({ at, color, dur = 24, peak = 0.55 }) => {
  const frame = useCurrentFrame();
  const s = interpolate(frame, [at - dur / 2, at, at + dur / 2], [0, peak, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return <LightBloom strength={s} color={color} />;
};

export const Main: React.FC = () => {
  const s1 = scene("scene1"), s2 = scene("scene2"), s3 = scene("scene3"), s4 = scene("scene4"), s5 = scene("scene5"), s6 = scene("scene6");
  const from = (s: typeof s1, ov: number) => Math.max(0, f(s.start) - ov);
  const len = (s: typeof s1, ov: number) => f(s.end) - from(s, ov) + OV;

  const s2From = from(s2, OV);
  const s5From = from(s5, OV);
  const s6From = from(s6, 6);

  return (
    <AbsoluteFill style={{ background: C.navyDeep }}>
      <Sequence from={0} durationInFrames={len(s1, 0)} name="1 · 21 Aralık gökyüzü">
        <Scene1Sky duration={len(s1, 0)} />
      </Sequence>
      <Sequence from={s2From} durationInFrames={len(s2, OV)} name="2 · Dilek defteri">
        <Fade frames={OV}>
          <Scene2Notebook
            duration={len(s2, OV)}
            wishFrames={[wordFrame("scene2", 0, s2From), wordFrame("scene2", 4, s2From), wordFrame("scene2", 7, s2From)]}
            finalFrame={wordFrame("scene2", 9, s2From)}
          />
        </Fade>
      </Sequence>
      <Sequence from={from(s3, OV)} durationInFrames={len(s3, OV) - OV} name="3 · Işık kapısı">
        <Fade frames={OV}>
          <Scene3Portal duration={len(s3, OV) - OV} pauseFrames={f(s3.voStart - s3.start) + OV} />
        </Fade>
      </Sequence>
      <Sequence from={f(s4.start)} durationInFrames={len(s4, 0)} name="4 · Ofis">
        <Scene4Office duration={len(s4, 0)} />
      </Sequence>
      <Sequence from={s5From} durationInFrames={len(s5, OV)} name="5 · İzmir">
        <Fade frames={OV}>
          <Scene5Izmir
            duration={len(s5, OV)}
            labelFrames={[wordFrame("scene5", 2, s5From), wordFrame("scene5", 3, s5From), wordFrame("scene5", 5, s5From)]}
          />
        </Fade>
      </Sequence>
      <Sequence from={s6From} name="6 · Final">
        <Scene6Final
          duration={f(s6.end) - s6From}
          lineFrames={{
            logo: 10,
            l1: wordFrame("scene6", 0, s6From) + 4,
            l2: wordFrame("scene6", 3, s6From),
            brand: wordFrame("scene6", 5, s6From) + 12,
            cta: wordFrame("scene6", 5, s6From) + 34,
          }}
        />
      </Sequence>

      {/* geçiş parlamaları */}
      <Bloom at={f(s2.start)} />
      <Bloom at={f(s5.start)} color="#ffffff" peak={0.35} />

      <FilmFinish />
      <Subtitles />

      <Audio src={staticFile("audio/music.wav")} />
      <Audio src={staticFile("audio/voiceover.wav")} />
    </AbsoluteFill>
  );
};
