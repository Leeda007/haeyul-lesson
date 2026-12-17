"use client";

import { Flag } from "lucide-react";

/** 결승선까지 달리는 레이스 트랙. 체크포인트와 현재 위치를 보여 준다. */
export default function RaceTrack({
  progress,
  checkpoints = [0.25, 0.5, 0.75],
  bump = false,
}: {
  progress: number;
  checkpoints?: number[];
  bump?: boolean;
}) {
  const p = Math.min(1, Math.max(0, progress));
  return (
    <div className="relative pt-8" aria-hidden>
      {/* 현재 위치 표시 */}
      <div className="track-runner absolute top-0 -translate-x-1/2" style={{ left: `${p * 100}%` }}>
        <div className={`flex flex-col items-center ${bump ? "bump-back" : ""}`}>
          <span className="font-game rounded-md bg-mint px-1.5 py-0.5 text-[10px] font-black text-navy">{Math.floor(p * 100)}%</span>
          <span className="h-2 w-0.5 bg-mint" />
        </div>
      </div>
      {/* 트랙 */}
      <div className="relative h-3.5 rounded-full bg-white/10 ring-1 ring-white/15">
        <div
          className={`track-runner absolute inset-y-0 left-0 rounded-full shine ${p >= 1 ? "holo" : "bg-gradient-to-r from-mint-dark to-mint glow-mint"}`}
          style={{ width: `${p * 100}%`, transitionProperty: "width" }}
        />
        {checkpoints.map((c) => (
          <span
            key={c}
            className={`absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
              p >= c ? "border-white bg-mint" : "border-white/40 bg-navy"
            }`}
            style={{ left: `${c * 100}%` }}
          />
        ))}
        <Flag className="absolute -right-1 -top-6 text-white" size={20} strokeWidth={2.4} />
      </div>
    </div>
  );
}
