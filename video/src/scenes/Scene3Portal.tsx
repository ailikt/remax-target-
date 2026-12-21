import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { NightSky, StarField } from "../components/Atmosphere";
import { OpeningDoor, StarPortal } from "../components/Portal";

export const PORTAL_END_ZOOM = 1.32;

export const Scene3Portal: React.FC<{ duration: number; pauseFrames: number }> = ({ duration, pauseFrames }) => {
  const frame = useCurrentFrame();
  const gather = pauseFrames - 4;
  const zoom = interpolate(frame, [0, duration], [1, PORTAL_END_ZOOM], { easing: Easing.in(Easing.quad) });
  const glow = interpolate(frame, [gather + 70, gather + 125], [0, 0.85], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const panels = interpolate(frame, [gather + 95, gather + 135], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  // duraksama sırasında gökyüzü bir an "nefesini tutar"
  const hush = interpolate(frame, [0, pauseFrames * 0.5, pauseFrames + 10], [1, 0.55, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <NightSky glow={0.8} />
      <StarField speed={0.12} seed="s3" brightness={hush} opacity={interpolate(frame, [gather, gather + 60], [1, 0.55], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      <StarPortal gatherStart={gather} zoom={zoom} glow={glow} />
      <OpeningDoor zoom={zoom} open={0} light={0} panelOpacity={panels * 0.85} />
    </AbsoluteFill>
  );
};
