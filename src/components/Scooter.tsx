"use client";

import { useEffect, useRef, useState } from "react";

// 진행률에 따라 단계별로 완성되는 크롬 킥보드 (바퀴 2개, 검은 손잡이·바퀴)
// 0~20%: 바퀴가 차오름 → 20~40%: 발판 → 40~60%: 기둥 → 60~80%: 손잡이 → 80~100%: 광택

type Part = "wheels" | "deck" | "stem" | "handle";

const PARTS: { id: Part; from: number; box: [number, number, number, number]; dir: "x" | "y" }[] = [
  { id: "wheels", from: 0, box: [36, 168, 248, 64], dir: "x" },
  { id: "deck", from: 0.2, box: [36, 160, 206, 40], dir: "x" },
  { id: "stem", from: 0.4, box: [214, 28, 52, 182], dir: "y" },
  { id: "handle", from: 0.6, box: [196, 20, 70, 44], dir: "x" },
];

function partFill(p: number, from: number) {
  return Math.min(1, Math.max(0, (p - from) / 0.2));
}

function Wheel({ cx }: { cx: number }) {
  return (
    <g>
      <circle cx={cx} cy={200} r={27} fill="#111418" />
      <circle cx={cx} cy={200} r={21} fill="#1E232A" />
      <circle cx={cx} cy={200} r={12} fill="url(#chrome)" />
      <circle cx={cx} cy={200} r={4} fill="#5B6675" />
    </g>
  );
}

function Wheels() {
  return (
    <g>
      <Wheel cx={70} />
      <Wheel cx={250} />
    </g>
  );
}

function Deck() {
  return (
    <g>
      {/* 뒤 브레이크(펜더) */}
      <path d="M42 190 Q48 166 78 168 L96 176 L60 182 Q50 184 46 192 Z" fill="url(#chrome)" stroke="#8E9AA8" strokeWidth="1" />
      {/* 발판 */}
      <rect x="58" y="174" width="176" height="14" rx="7" fill="url(#chrome)" stroke="#8E9AA8" strokeWidth="1" />
      <rect x="70" y="174" width="150" height="4" rx="2" fill="#1B2A4A" opacity="0.85" />
      {/* 앞 접이 부분 */}
      <path d="M222 168 L238 166 L246 186 L228 188 Z" fill="url(#chrome)" stroke="#8E9AA8" strokeWidth="1" />
    </g>
  );
}

function Stem() {
  return (
    <g>
      {/* 앞 포크 */}
      <line x1="250" y1="200" x2="240" y2="160" stroke="url(#chromeH)" strokeWidth="9" strokeLinecap="round" />
      {/* 기둥 */}
      <line x1="241" y1="168" x2="230" y2="44" stroke="url(#chromeH)" strokeWidth="11" strokeLinecap="round" />
      <line x1="238" y1="160" x2="228" y2="50" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
      {/* 높이 조절 클램프 */}
      <rect x="227" y="100" width="16" height="9" rx="3" fill="#111418" transform="rotate(-5 235 104)" />
    </g>
  );
}

function Handle() {
  return (
    <g>
      <line x1="206" y1="46" x2="256" y2="36" stroke="url(#chromeH)" strokeWidth="8" strokeLinecap="round" />
      {/* 검은 그립 */}
      <line x1="204" y1="47" x2="220" y2="44" stroke="#111418" strokeWidth="12" strokeLinecap="round" />
      <line x1="242" y1="39" x2="258" y2="36" stroke="#111418" strokeWidth="12" strokeLinecap="round" />
    </g>
  );
}

const PART_VIEW: Record<Part, () => React.ReactElement> = {
  wheels: Wheels,
  deck: Deck,
  stem: Stem,
  handle: Handle,
};

export default function Scooter({
  progress,
  riding = false,
  className = "",
}: {
  progress: number;
  riding?: boolean;
  className?: string;
}) {
  const p = Math.min(1, Math.max(0, progress));
  const complete = p >= 1;
  const prevDone = useRef<number | null>(null);
  const [popPart, setPopPart] = useState<Part | null>(null);

  // 새 부품이 완성되면 톡 튀어 오르게
  useEffect(() => {
    const done = PARTS.filter((x) => partFill(p, x.from) >= 1).length;
    if (prevDone.current !== null && done > prevDone.current) {
      setPopPart(PARTS[done - 1].id);
      const t = setTimeout(() => setPopPart(null), 700);
      prevDone.current = done;
      return () => clearTimeout(t);
    }
    prevDone.current = done;
  }, [p]);

  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 300 240" className={`w-full h-auto ${riding ? "scooter-ride" : ""}`} role="img" aria-label={`킥보드 ${Math.round(p * 100)}% 완성`}>
        <defs>
          <linearGradient id="chrome" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FBFCFD" />
            <stop offset="0.45" stopColor="#C9D1DA" />
            <stop offset="0.55" stopColor="#97A3B1" />
            <stop offset="1" stopColor="#E3E8EE" />
          </linearGradient>
          <linearGradient id="chromeH" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#97A3B1" />
            <stop offset="0.4" stopColor="#F4F7FA" />
            <stop offset="1" stopColor="#8E9AA8" />
          </linearGradient>
          <linearGradient id="holo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2EC4B6" />
            <stop offset="0.35" stopColor="#7CC6F2" />
            <stop offset="0.65" stopColor="#A78BFA" />
            <stop offset="1" stopColor="#F9A8D4" />
          </linearGradient>
          {PARTS.map((part) => {
            const f = partFill(p, part.from);
            const [x, y, w, h] = part.box;
            return (
              <clipPath id={`clip-${part.id}`} key={part.id}>
                {part.dir === "x" ? (
                  <rect x={x} y={y} width={w * f} height={h} />
                ) : (
                  <rect x={x} y={y + h * (1 - f)} width={w} height={h * f} />
                )}
              </clipPath>
            );
          })}
        </defs>

        {/* 바닥 그림자 */}
        <ellipse cx="160" cy="230" rx="120" ry="5" fill="#1B2A4A" opacity="0.08" />

        {/* 아직 안 생긴 부분: 점선 윤곽 */}
        <g className="scooter-ghost" fill="none" stroke="#9AA7B5" strokeWidth="1.5" strokeDasharray="4 4">
          <circle cx="70" cy="200" r="27" />
          <circle cx="250" cy="200" r="27" />
          <rect x="58" y="174" width="176" height="14" rx="7" />
          <path d="M42 190 Q48 166 78 168 L96 176" />
          <line x1="250" y1="200" x2="230" y2="44" />
          <line x1="204" y1="47" x2="258" y2="36" />
        </g>

        {/* 채워진 부분 (뒤에서부터 그림: 기둥 → 발판 → 바퀴 → 손잡이) */}
        {(["stem", "deck", "wheels", "handle"] as Part[]).map((id) => {
          const View = PART_VIEW[id];
          const part = PARTS.find((x) => x.id === id)!;
          const f = partFill(p, part.from);
          if (f <= 0) return null;
          return (
            <g key={id} clipPath={`url(#clip-${id})`} className={popPart === id ? "scooter-pop" : ""} style={{ transformOrigin: "160px 200px" }}>
              <View />
            </g>
          );
        })}

        {/* 완성되면 홀로그램 빛이 흐름 */}
        {complete && (
          <g className="holo-sweep-svg" style={{ mixBlendMode: "screen" }}>
            <rect x="58" y="174" width="176" height="14" rx="7" fill="url(#holo)" opacity="0.55" />
            <line x1="241" y1="168" x2="230" y2="44" stroke="url(#holo)" strokeWidth="11" strokeLinecap="round" opacity="0.5" />
          </g>
        )}

        {/* 달릴 때 속도선 */}
        {riding && (
          <g stroke="#2EC4B6" strokeWidth="3" strokeLinecap="round" className="speed-lines">
            <line x1="0" y1="150" x2="30" y2="150" />
            <line x1="6" y1="170" x2="26" y2="170" />
            <line x1="0" y1="190" x2="22" y2="190" />
          </g>
        )}
      </svg>
    </div>
  );
}
