"use client";

import { Flag } from "lucide-react";

/** 결승선까지 달리는 레이스 트랙. 킥보드 아이콘이 현재 점수 위치에 있다. */
export default function RaceTrack({
  progress,
  targetLabel,
  bump = false,
}: {
  progress: number;
  targetLabel: string;
  bump?: boolean;
}) {
  const p = Math.min(1, Math.max(0, progress));
  const ticks = Array.from({ length: 7 }, (_, i) => i / 7);
  return (
    <div className="relative pt-9 pb-2" aria-hidden>
      {/* 달리는 킥보드 */}
      <div className="track-runner absolute top-0 -translate-x-1/2" style={{ left: `${p * 100}%` }}>
        <svg viewBox="0 0 40 30" className={`h-8 w-10 ${bump ? "bump-back" : ""}`}>
          <circle cx="8" cy="24" r="5" fill="#111418" />
          <circle cx="32" cy="24" r="5" fill="#111418" />
          <rect x="6" y="19" width="24" height="3.5" rx="1.75" fill="#97A3B1" />
          <line x1="31" y1="22" x2="28" y2="4" stroke="#97A3B1" strokeWidth="3" strokeLinecap="round" />
          <line x1="24" y1="5" x2="33" y2="3" stroke="#111418" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      </div>
      {/* 트랙 */}
      <div className="relative h-4 overflow-hidden rounded-full bg-[#E3E8EE] shadow-[inset_0_1px_2px_rgba(27,42,74,0.15)]">
        <div
          className={`track-runner absolute inset-y-0 left-0 rounded-full ${p >= 1 ? "holo" : "bg-mint"}`}
          style={{ width: `${p * 100}%`, transitionProperty: "width" }}
        />
        {ticks.slice(1).map((t) => (
          <span key={t} className="absolute inset-y-1 w-px bg-white/70" style={{ left: `${t * 100}%` }} />
        ))}
      </div>
      {/* 결승선 */}
      <div className="absolute -right-1 top-1 flex flex-col items-center text-navy">
        <Flag size={22} strokeWidth={2.4} />
      </div>
      <div className="mt-1.5 flex justify-between text-[12px] font-semibold text-muted">
        <span>출발</span>
        <span>{targetLabel}</span>
      </div>
    </div>
  );
}
