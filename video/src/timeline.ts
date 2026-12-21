import data from "./timeline.json";

export const FPS = data.fps;
export const DURATION_FRAMES = Math.round(data.duration * data.fps);

export type Word = { text: string; start: number; end: number };
export type SceneT = { id: string; start: number; end: number; voStart: number; voDuration: number; words: Word[] };

export const SCENES = data.scenes as SceneT[];
export const SUBTITLES = data.subtitles as { text: string; start: number; end: number }[];

export const scene = (id: string) => {
  const s = SCENES.find((x) => x.id === id);
  if (!s) throw new Error(id);
  return s;
};

export const f = (sec: number) => Math.round(sec * FPS);

/** Sahne içindeki (Sequence'e göre) bir kelimenin başlangıç karesi */
export const wordFrame = (id: string, index: number, sequenceFrom: number) =>
  f(scene(id).words[index].start) - sequenceFrom;
