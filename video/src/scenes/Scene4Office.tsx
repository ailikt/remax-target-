import React from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { NightSky } from "../components/Atmosphere";
import { OfficeScene } from "../components/Office";
import { OpeningDoor, StarPortal } from "../components/Portal";
import { RepresentativeNote } from "../components/Text";
import { PORTAL_END_ZOOM } from "./Scene3Portal";

export const Scene4Office: React.FC<{ duration: number }> = ({ duration }) => {
  const frame = useCurrentFrame();
  const open = interpolate(frame, [0, 22], [0, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const zoom = interpolate(frame, [0, 30], [PORTAL_END_ZOOM, 3.4], { extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const flash = interpolate(frame, [10, 26, 46], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const officeIn = interpolate(frame, [24, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      {frame < 40 && (
        <AbsoluteFill>
          <NightSky glow={0.8} />
          <StarPortal gatherStart={-400} zoom={zoom} glow={0.85} />
          <OpeningDoor zoom={zoom} open={open} light={interpolate(frame, [0, 10], [0.15, 1], { extrapolateRight: "clamp" })} panelOpacity={0.85} />
        </AbsoluteFill>
      )}
      <AbsoluteFill style={{ opacity: officeIn }}>
        <OfficeScene duration={duration} />
        <RepresentativeNote opacity={interpolate(frame, [45, 60], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 50%, #ffffff 0%, #fff4dc 45%, #f1dcb0 100%)", opacity: flash }} />
    </AbsoluteFill>
  );
};
