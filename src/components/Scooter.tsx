"use client";

import { createContext, useContext, useEffect, useId, useRef, useState } from "react";

// 진행률에 따라 단계별로 완성되는 네오크롬(무지갯빛 크롬) 킥보드
// 바퀴 2개, 검은 바퀴·손잡이, 검은 그립테이프 발판, 뒤 펜더, 앞 삼각 지지대
// 0~20%: 바퀴 → 20~40%: 발판·펜더 → 40~60%: 기둥·포크 → 60~80%: 손잡이 → 100%: 반짝임

type Part = "wheels" | "deck" | "stem" | "handle";

const PARTS: { id: Part; from: number; box: [number, number, number, number]; dir: "x" | "y" }[] = [
  { id: "wheels", from: 0, box: [30, 168, 250, 64], dir: "x" },
  { id: "deck", from: 0.2, box: [28, 156, 196, 36], dir: "x" },
  { id: "stem", from: 0.4, box: [192, 30, 68, 180], dir: "y" },
  { id: "handle", from: 0.6, box: [186, 18, 76, 40], dir: "x" },
];

// 한 화면에 킥보드가 여러 개 있어도 그라데이션·클립 id가 겹치지 않게 한다
const IdContext = createContext("s");
function useGrad() {
  const id = useContext(IdContext);
  return { neo: `url(#${id}-neo)`, neoV: `url(#${id}-neoV)` };
}

function partFill(p: number, from: number) {
  return Math.min(1, Math.max(0, (p - from) / 0.2));
}

function Wheel({ cx, spin }: { cx: number; spin?: boolean }) {
  const g = useGrad();
  return (
    <g>
      <circle cx={cx} cy={200} r={26} fill="#0B0D11" />
      <circle cx={cx} cy={200} r={20} fill="#16191F" stroke="#262B33" strokeWidth="1" />
      {/* 바퀴살 (굴러갈 때 돈다) */}
      <g className={spin ? "wheel-spin" : ""}>
        {[0, 45, 90, 135].map((a) => (
          <rect key={a} x={cx - 1.6} y={182} width={3.2} height={36} rx={1.6} fill="#2A3039" transform={`rotate(${a} ${cx} 200)`} />
        ))}
        <circle cx={cx} cy={200} r={7} fill="#0B0D11" stroke="#3A414C" strokeWidth="1.5" />
      </g>
      <circle cx={cx} cy={200} r={3} fill={g.neo} />
      {/* 타이어 하이라이트 */}
      <path d={`M${cx - 18} ${188} A22 22 0 0 1 ${cx + 4} ${178}`} stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="2" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Wheels({ spin }: { spin?: boolean }) {
  return (
    <g>
      <Wheel cx={62} spin={spin} />
      <Wheel cx={248} spin={spin} />
    </g>
  );
}

function Deck() {
  const g = useGrad();
  return (
    <g>
      {/* 뒤 펜더(브레이크) */}
      <path d="M74 176 Q70 160 54 161 Q38 162 34 176 L41 177 Q45 169 55 168.5 Q64 168 66 177 Z" fill={g.neo} stroke="#5B21B6" strokeOpacity="0.35" strokeWidth="0.8" />
      {/* 그립테이프 (윗면) */}
      <path d="M70 168 L206 168 L212 175 L64 175 Z" fill="#14171C" />
      {/* 흰 화살표 (앞쪽을 가리킴) */}
      <path d="M96 169.5 L100 171.5 L96 173.5 M101 169.5 L105 171.5 L101 173.5" stroke="#FFFFFF" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* 발판 옆면 (네오크롬) */}
      <rect x="62" y="175" width="152" height="10" rx="3" fill={g.neo} />
      <rect x="62" y="175" width="152" height="2.5" rx="1.2" fill="#FFFFFF" opacity="0.45" />
      {/* 뒤 바퀴 축 연결 */}
      <path d="M62 180 L58 198 L66 198 L70 182 Z" fill={g.neoV} />
    </g>
  );
}

function Stem({ spin }: { spin?: boolean }) {
  const g = useGrad();
  void spin;
  return (
    <g>
      {/* 앞 삼각 지지대 */}
      <path d="M198 185 L214 175 L234 152 L226 146 L204 170 Z" fill={g.neo} />
      <path d="M206 172 L226 149" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="1.5" />
      {/* 앞 포크 */}
      <path d="M232 156 L240 154 L252 198 L244 200 Z" fill={g.neoV} />
      <circle cx="248" cy="200" r="3.2" fill="#C9D1DA" />
      {/* 헤드셋 링 */}
      <rect x="225" y="144" width="16" height="5" rx="2" fill="#1F232A" transform="rotate(-6 233 146)" />
      <rect x="226" y="138" width="15" height="4" rx="2" fill="#3A414C" transform="rotate(-6 233 140)" />
      {/* 기둥 (아래 굵은 관 + 위 가는 관) */}
      <path d="M226 138 L237 137 L231 96 L221 97 Z" fill={g.neoV} />
      <path d="M223 98 L230 97 L224 44 L217 45 Z" fill={g.neoV} />
      <path d="M226 136 L222 99" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M224 96 L219 48" stroke="#FFFFFF" strokeOpacity="0.55" strokeWidth="1.3" strokeLinecap="round" />
      {/* 높이 조절 클램프 2개 */}
      <rect x="218" y="92" width="16" height="9" rx="2" fill={g.neo} stroke="#312E81" strokeOpacity="0.4" strokeWidth="0.8" transform="rotate(-6 226 96)" />
      <circle cx="232" cy="96" r="1.6" fill="#1F232A" />
      <rect x="215" y="66" width="13" height="7" rx="2" fill={g.neo} stroke="#312E81" strokeOpacity="0.4" strokeWidth="0.8" transform="rotate(-6 221 69)" />
    </g>
  );
}

function Handle() {
  const g = useGrad();
  return (
    <g>
      {/* T바 */}
      <path d="M200 42 L242 36" stroke={g.neo} strokeWidth="6" strokeLinecap="round" />
      <path d="M218 46 L222 38" stroke={g.neoV} strokeWidth="6" strokeLinecap="round" />
      {/* 검은 폼 그립 + 무늬 */}
      <g stroke="#0B0D11" strokeWidth="13" strokeLinecap="round">
        <line x1="190" y1="43.5" x2="206" y2="41.2" />
        <line x1="238" y1="36.8" x2="256" y2="34.2" />
      </g>
      <g stroke="#2A3039" strokeWidth="1" strokeLinecap="round">
        {[0, 4, 8, 12].map((d) => (
          <line key={`l${d}`} x1={191 + d} y1={39} x2={192 + d} y2={48} />
        ))}
        {[0, 4, 8, 12, 16].map((d) => (
          <line key={`r${d}`} x1={239 + d} y1={32.5} x2={240 + d} y2={41.5} />
        ))}
      </g>
    </g>
  );
}

const PART_VIEW: Record<Part, (props: { spin?: boolean }) => React.ReactElement> = {
  wheels: Wheels,
  deck: Deck,
  stem: Stem,
  handle: Handle,
};

const SPARKLES = [
  { x: 214, y: 120, d: 0 },
  { x: 120, y: 164, d: 0.5 },
  { x: 250, y: 30, d: 1 },
  { x: 48, y: 160, d: 1.4 },
  { x: 236, y: 168, d: 0.8 },
];

export default function Scooter({
  progress,
  riding = false,
  moving = false,
  dark = false,
  className = "",
}: {
  progress: number;
  riding?: boolean;
  /** 바퀴가 굴러가는 애니메이션 */
  moving?: boolean;
  /** 어두운 배경 위에 그릴 때 */
  dark?: boolean;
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

  const ghost = dark ? "#5EEAD4" : "#9AA7B5";
  const uid = useId().replace(/:/g, "");

  return (
    <IdContext.Provider value={uid}>
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 300 240" className={`h-auto w-full ${riding ? "scooter-ride" : ""}`} role="img" aria-label={`네오크롬 킥보드 ${Math.round(p * 100)}% 완성`}>
        <defs>
          {/* 네오크롬: 파랑 → 보라 → 분홍 → 금색 → 초록 → 하늘, 천천히 흐른다 */}
          <linearGradient id={`${uid}-neo`} x1="0" y1="0" x2="1" y2="0.35" spreadMethod="reflect">
            <stop offset="0" stopColor="#38BDF8" />
            <stop offset="0.18" stopColor="#6366F1" />
            <stop offset="0.36" stopColor="#C026D3" />
            <stop offset="0.52" stopColor="#F472B6" />
            <stop offset="0.68" stopColor="#FBBF24" />
            <stop offset="0.84" stopColor="#34D399" />
            <stop offset="1" stopColor="#22D3EE" />
            <animateTransform attributeName="gradientTransform" type="translate" values="0 0; 0.5 0; 0 0" dur="6s" repeatCount="indefinite" />
          </linearGradient>
          <linearGradient id={`${uid}-neoV`} x1="0" y1="1" x2="0.3" y2="0" spreadMethod="reflect">
            <stop offset="0" stopColor="#34D399" />
            <stop offset="0.2" stopColor="#22D3EE" />
            <stop offset="0.4" stopColor="#6366F1" />
            <stop offset="0.6" stopColor="#C026D3" />
            <stop offset="0.8" stopColor="#F472B6" />
            <stop offset="1" stopColor="#FBBF24" />
            <animateTransform attributeName="gradientTransform" type="translate" values="0 0; 0 0.5; 0 0" dur="6s" repeatCount="indefinite" />
          </linearGradient>
          {PARTS.map((part) => {
            const f = partFill(p, part.from);
            const [x, y, w, h] = part.box;
            return (
              <clipPath id={`${uid}-clip-${part.id}`} key={part.id}>
                {part.dir === "x" ? <rect x={x} y={y} width={w * f} height={h} /> : <rect x={x} y={y + h * (1 - f)} width={w} height={h * f} />}
              </clipPath>
            );
          })}
        </defs>

        {/* 바닥 그림자 */}
        <ellipse cx="155" cy="229" rx="125" ry="5" fill={dark ? "#A78BFA" : "#1B2A4A"} opacity={dark ? 0.3 : 0.1} />

        {/* 아직 안 생긴 부분: 점선 윤곽 */}
        <g fill="none" stroke={ghost} strokeWidth="1.5" strokeDasharray="4 4" opacity={complete ? 0 : dark ? 0.5 : 0.8}>
          <circle cx="62" cy="200" r="26" />
          <circle cx="248" cy="200" r="26" />
          <path d="M70 168 L206 168 L214 175 L214 185 L62 185 L62 175 Z" />
          <path d="M74 176 Q70 160 54 161 Q38 162 34 176" />
          <path d="M204 170 L230 146 L224 44" />
          <path d="M236 154 L248 200" />
          <path d="M190 43.5 L256 34.2" />
        </g>

        {/* 채워진 부분 (뒤에서부터: 기둥 → 발판 → 바퀴 → 손잡이) */}
        {(["stem", "deck", "wheels", "handle"] as Part[]).map((id) => {
          const View = PART_VIEW[id];
          const part = PARTS.find((x) => x.id === id)!;
          const f = partFill(p, part.from);
          if (f <= 0) return null;
          return (
            <g key={id} clipPath={`url(#${uid}-clip-${id})`} className={popPart === id ? "scooter-pop" : ""} style={{ transformOrigin: "155px 200px" }}>
              <View spin={moving || riding} />
            </g>
          );
        })}

        {/* 완성되면 반짝반짝 */}
        {complete &&
          SPARKLES.map((s, i) => (
            <path
              key={i}
              d={`M${s.x} ${s.y - 7} L${s.x + 1.8} ${s.y - 1.8} L${s.x + 7} ${s.y} L${s.x + 1.8} ${s.y + 1.8} L${s.x} ${s.y + 7} L${s.x - 1.8} ${s.y + 1.8} L${s.x - 7} ${s.y} L${s.x - 1.8} ${s.y - 1.8} Z`}
              fill="#FFFFFF"
              className="star-pop"
              style={{ animationDelay: `${s.d}s`, transformOrigin: `${s.x}px ${s.y}px` }}
            />
          ))}

        {/* 달릴 때 속도선 */}
        {riding && (
          <g stroke="#A78BFA" strokeWidth="3" strokeLinecap="round" className="speed-lines">
            <line x1="0" y1="150" x2="26" y2="150" />
            <line x1="4" y1="170" x2="22" y2="170" />
            <line x1="0" y1="190" x2="18" y2="190" />
          </g>
        )}
      </svg>
    </div>
    </IdContext.Provider>
  );
}
