import React from "react";
import { Composition, Still } from "remotion";
import "./fonts";
import { Cover } from "./Cover";
import { Main } from "./Main";
import { DURATION_FRAMES, FPS } from "./timeline";
import { H, W } from "./theme";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Main" component={Main} durationInFrames={DURATION_FRAMES} fps={FPS} width={W} height={H} />
    <Still id="Cover" component={Cover} width={W} height={H} />
  </>
);
