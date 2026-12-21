#!/usr/bin/env node
/**
 * Render betiği.
 *   node scripts/render.mjs            -> video + kapak + loudness normalizasyonu (output/)
 *   node scripts/render.mjs stills 0,60,120 [klasör]  -> kontrol kareleri (PNG)
 *
 * Ortam değişkeni BROWSER ile Chrome/Chromium yolu verilebilir.
 */
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "output");
fs.mkdirSync(out, { recursive: true });

const defaultShell = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell";
const browserExecutable = process.env.BROWSER || (fs.existsSync(defaultShell) ? defaultShell : null);

const [, , mode = "video", arg, dir] = process.argv;

console.log("Bundling…");
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
const common = { serveUrl, browserExecutable, chromiumOptions: { gl: "swangle" } };

if (mode === "stills") {
  const frames = (arg || "0").split(",").map(Number);
  const target = dir || path.join(out, "stills");
  fs.mkdirSync(target, { recursive: true });
  const composition = await selectComposition({ ...common, id: "Main" });
  for (const frame of frames) {
    const file = path.join(target, `f${String(frame).padStart(4, "0")}.png`);
    await renderStill({ ...common, composition, frame, output: file, scale: Number(process.env.SCALE || 0.5) });
    console.log(file);
  }
  process.exit(0);
}

// Kapak
const cover = await selectComposition({ ...common, id: "Cover" });
await renderStill({ ...common, composition: cover, output: path.join(out, "cover.png") });
console.log("✓ output/cover.png");

// Video
const composition = await selectComposition({ ...common, id: "Main" });
const raw = path.join(out, ".raw.mp4");
let last = -1;
await renderMedia({
  ...common,
  composition,
  codec: "h264",
  outputLocation: raw,
  crf: 16,
  pixelFormat: "yuv420p",
  audioCodec: "aac",
  audioBitrate: "320k",
  concurrency: Number(process.env.CONCURRENCY || 4),
  onProgress: ({ progress }) => {
    const p = Math.floor(progress * 100);
    if (p !== last && p % 5 === 0) {
      last = p;
      console.log(`render ${p}%`);
    }
  },
});

// Instagram için ses: -14 LUFS / -1.5 dBTP (iki geçişli loudnorm)
const final = path.join(out, "remax-target-21-aralik.mp4");
const ffErr = (args) => execFileSync("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"] });
const res = execFileSync("bash", ["-c", `ffmpeg -hide_banner -i "${raw}" -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null - 2>&1`], { encoding: "utf8" });
const j = JSON.parse(res.slice(res.lastIndexOf("{"), res.lastIndexOf("}") + 1));
const ln = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`;
// Video: Remotion tam aralıklı (yuvj420p) yazar; Instagram uyumluluğu için TV aralığı yuv420p'ye çevrilir.
ffErr(["-y", "-hide_banner", "-i", raw, "-t", String(composition.durationInFrames / composition.fps),
  "-vf", "scale=in_range=full:out_range=tv,format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "17",
  "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-r", "30", "-af", `${ln},aresample=48000`, "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", final]);
fs.unlinkSync(raw);
console.log("✓ output/remax-target-21-aralik.mp4");
