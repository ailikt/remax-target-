import React from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame } from "remotion";
import { Dust, StarField } from "../components/Atmosphere";
import { C, FONT, H, W } from "../theme";

const ease = Easing.bezier(0.33, 0, 0.2, 1);

const flicker = (t: number) =>
  0.86 + 0.07 * Math.sin(t * 9.1) + 0.04 * Math.sin(t * 23.7 + 1.3) + 0.03 * Math.sin(t * 4.3 + 0.5);

const Candle: React.FC<{ x: number; y: number; scale: number; blur: number; t: number; seed: number }> = ({ x, y, scale, blur, t, seed }) => {
  const fl = flicker(t + seed);
  const sway = Math.sin(t * 3.1 + seed) * 2.5 + Math.sin(t * 7.3 + seed) * 1.2;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `scale(${scale})`, transformOrigin: "top left", filter: `blur(${blur}px)` }}>
      {/* hale */}
      <div
        style={{
          position: "absolute",
          left: -260,
          top: -330,
          width: 640,
          height: 640,
          borderRadius: "50%",
          background: `radial-gradient(circle, rgba(255,190,110,${0.6 * fl}) 0%, rgba(255,160,80,${0.25 * fl}) 30%, rgba(255,140,60,0) 65%)`,
        }}
      />
      {/* alev */}
      <svg width={120} height={200} style={{ position: "absolute", left: 0, top: -170 }}>
        <defs>
          <radialGradient id={`fl${seed}`} cx="50%" cy="70%" r="60%">
            <stop offset="0" stopColor="#fffbe8" />
            <stop offset="0.35" stopColor="#ffd98a" />
            <stop offset="0.75" stopColor="#ff9a3c" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ff6a1a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`fc${seed}`} cx="50%" cy="80%" r="50%">
            <stop offset="0" stopColor="#5a7cff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#5a7cff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g transform={`translate(${60 + sway * 0.4},170) scale(${0.95 + (fl - 0.86) * 1.4}, ${fl * 1.05}) skewX(${sway})`}>
          <path d="M0,-120 C22,-80 30,-40 22,-12 C16,6 -16,6 -22,-12 C-30,-40 -22,-80 0,-120 Z" fill={`url(#fl${seed})`} />
          <ellipse cx={0} cy={-8} rx={9} ry={14} fill={`url(#fc${seed})`} />
        </g>
        <line x1={60} y1={170} x2={60} y2={180} stroke="#2a1d14" strokeWidth={3} />
      </svg>
      {/* gövde */}
      <div
        style={{
          position: "absolute",
          left: 8,
          top: 8,
          width: 104,
          height: 420,
          borderRadius: "10px 10px 4px 4px",
          background: "linear-gradient(90deg, #2e2219 0%, #9c8263 28%, #e6d2ae 48%, #a08463 72%, #241a13 100%)",
          boxShadow: "inset 0 18px 24px rgba(255,220,160,0.55)",
        }}
      />
      <div style={{ position: "absolute", left: 8, top: 4, width: 104, height: 18, borderRadius: "50%", background: "radial-gradient(ellipse, #fff2d6 0%, #d8c19a 80%)" }} />
    </div>
  );
};

const WISHES = ["Daha özgür bir kariyer", "Daha büyük hedefler", "Yeni fırsatlar"];

export const Scene2Notebook: React.FC<{ duration: number; wishFrames: number[]; finalFrame: number }> = ({ duration, wishFrames, finalFrame }) => {
  const frame = useCurrentFrame();
  const t = frame / 30;
  const fl = flicker(t);
  const push = interpolate(frame, [0, duration], [1.0, 1.09]);
  const driftX = interpolate(frame, [0, duration], [12, -12]);
  const finalGlow = interpolate(frame, [finalFrame, finalFrame + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  const pageW = 780;
  const pageH = 1020;
  const pageX = (W - pageW) / 2 + 20;
  const pageY = 470;

  return (
    <AbsoluteFill style={{ background: `radial-gradient(90% 60% at 30% 40%, #2a2016 0%, #120e0c 45%, ${C.navyDeep} 100%)` }}>
      {/* pencereden görünen gece — derinlik */}
      <StarField count={140} speed={0.05} seed="s2" opacity={0.35} />
      <AbsoluteFill style={{ transform: `scale(${push}) translateX(${driftX}px)`, transformOrigin: "50% 55%" }}>
        {/* masa yüzeyi */}
        <AbsoluteFill
          style={{
            top: 820,
            background: `linear-gradient(180deg, rgba(40,28,20,0) 0%, #22180f 20%, #160f0a 100%)`,
          }}
        />
        {/* defter (3B eğik) */}
        <div style={{ position: "absolute", inset: 0, perspective: 1600 }}>
          <div
            style={{
              position: "absolute",
              left: pageX,
              top: pageY,
              width: pageW,
              height: pageH,
              transform: "rotateX(16deg) rotateZ(-3deg)",
              transformOrigin: "50% 100%",
            }}
          >
            {/* kapak (lacivert deri) */}
            <div
              style={{
                position: "absolute",
                inset: -26,
                borderRadius: 20,
                background: "linear-gradient(135deg, #10284f 0%, #071a35 60%, #04101f 100%)",
                boxShadow: "0 60px 90px rgba(0,0,0,0.65), inset 0 0 0 2px rgba(212,183,122,0.35)",
              }}
            />
            {/* sayfa */}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 8,
                background: "linear-gradient(170deg, #f6ecd6 0%, #ecdfc1 55%, #d6c39c 100%)",
                boxShadow: "inset 30px 0 50px rgba(120,90,50,0.25), inset 0 -30px 60px rgba(100,70,40,0.2)",
                overflow: "hidden",
              }}
            >
              {/* çizgiler */}
              {new Array(15).fill(0).map((_, i) => (
                <div key={i} style={{ position: "absolute", left: 60, right: 50, top: 210 + i * 62, height: 1.5, background: "rgba(80,90,120,0.16)" }} />
              ))}
              {/* başlık */}
              <div style={{ position: "absolute", left: 70, top: 72, fontFamily: FONT.serif, fontStyle: "italic", fontWeight: 500, fontSize: 52, color: "#7b6136" }}>
                2027 · Dileklerim
              </div>
              <svg width={60} height={60} style={{ position: "absolute", right: 70, top: 70 }}>
                <path d="M30 4 L34 26 L56 30 L34 34 L30 56 L26 34 L4 30 L26 26 Z" fill="#b8954f" opacity={0.85} />
              </svg>
              {/* dilekler — el yazısı gibi soldan sağa açılır */}
              {WISHES.map((w, i) => {
                const s = wishFrames[i];
                const p = interpolate(frame, [s, s + 30], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
                const y = 268 + i * 186;
                const glow = interpolate(frame, [s + 10, s + 30, s + 70], [0, 1, 0.25], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
                return (
                  <div key={i} style={{ position: "absolute", left: 66, top: y, width: pageW - 120 }}>
                    <div style={{ fontFamily: FONT.display, fontWeight: 600, fontSize: 26, letterSpacing: "0.2em", color: "#a8864a", opacity: p > 0 ? 1 : 0 }}>
                      0{i + 1}
                    </div>
                    <div
                      style={{
                        fontFamily: FONT.serif,
                        fontStyle: "italic",
                        fontWeight: 500,
                        fontSize: 78,
                        lineHeight: 1.12,
                        color: "#1b2a48",
                        clipPath: `inset(-20% ${100 - p * 100}% -30% 0)`,
                        textShadow: `0 0 ${18 * glow}px rgba(212,183,122,${0.9 * glow})`,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {w}
                    </div>
                    {/* altın kalem ucu ışığı */}
                    {p > 0 && p < 1 && (
                      <div
                        style={{
                          position: "absolute",
                          left: 40 + p * (w.length * 33),
                          top: 70,
                          width: 18,
                          height: 18,
                          borderRadius: "50%",
                          background: "radial-gradient(circle, #fff 0%, rgba(212,183,122,0.9) 35%, rgba(212,183,122,0) 70%)",
                          boxShadow: "0 0 30px 10px rgba(212,183,122,0.5)",
                        }}
                      />
                    )}
                  </div>
                );
              })}
              {/* "kendi başarı hikâyeni yazmak" — altın çizgi ile imza */}
              <svg width={pageW} height={140} style={{ position: "absolute", left: 0, top: 830 }}>
                <path
                  d={`M90 70 C 220 20, 330 110, 470 60 S 640 40, 690 70`}
                  stroke="#b8954f"
                  strokeWidth={4}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={700}
                  strokeDashoffset={700 * (1 - finalGlow)}
                />
              </svg>
              {/* mum ışığının sayfaya düşüşü */}
              <AbsoluteFill
                style={{
                  background: `radial-gradient(70% 55% at 10% 15%, rgba(255,190,110,${0.32 * fl}) 0%, rgba(255,190,110,0) 70%)`,
                  mixBlendMode: "soft-light",
                }}
              />
              <AbsoluteFill style={{ background: `radial-gradient(60% 50% at 50% 50%, rgba(255,225,160,${0.25 * finalGlow}) 0%, rgba(255,225,160,0) 70%)` }} />
            </div>
            {/* kurdele ayraç */}
            <div style={{ position: "absolute", right: 120, top: pageH - 10, width: 26, height: 120, background: `linear-gradient(180deg, ${C.red}, #8e0f1c)`, clipPath: "polygon(0 0,100% 0,100% 100%,50% 82%,0 100%)" }} />
          </div>
        </div>
        {/* sayfadan yükselen ışık parçacıkları */}
        <Dust count={46} seed="s2d" rise={70} area={{ x: 160, y: 380, w: 760, h: 900 }} opacity={0.85} />
        <Dust count={18} seed="s2e" rise={110} area={{ x: 260, y: 300, w: 560, h: 800 }} opacity={finalGlow} size={1.3} />
      </AbsoluteFill>
      {/* ön plan mumlar — sığ alan derinliği (bokeh) */}
      <Candle x={-20} y={1240} scale={1.25} blur={5} t={t} seed={0.7} />
      <Candle x={890} y={1380} scale={0.9} blur={9} t={t} seed={2.1} />
      <AbsoluteFill style={{ background: `radial-gradient(60% 40% at 10% 70%, rgba(255,170,90,${0.18 * fl}) 0%, rgba(0,0,0,0) 70%)`, mixBlendMode: "screen" }} />
      {/* altın ışık rasgele parıltıları */}
      {new Array(6).fill(0).map((_, i) => {
        const x = random(`sp${i}`) * W;
        const y = 400 + random(`spy${i}`) * 900;
        const ph = (t * 0.6 + random(`spt${i}`)) % 1;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "#fff",
              boxShadow: "0 0 18px 6px rgba(212,183,122,0.6)",
              opacity: Math.sin(ph * Math.PI) * 0.7,
            }}
          />
        );
      })}
      <AbsoluteFill style={{ background: `linear-gradient(180deg, rgba(3,12,28,0.65) 0%, rgba(3,12,28,0) 22%)` }} />
      <div style={{ position: "absolute", width: W, height: H }} />
    </AbsoluteFill>
  );
};
