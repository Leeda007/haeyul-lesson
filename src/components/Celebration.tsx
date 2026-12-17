"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import Scooter from "./Scooter";
import { useStore } from "@/lib/store";
import { play } from "@/lib/sound";
import { fmt, won } from "@/lib/points";

const COLORS = ["#2EC4B6", "#7CC6F2", "#A78BFA", "#F9A8D4", "#C9D1DA", "#F5B83D"];

export default function Celebration({ onClose }: { onClose: () => void }) {
  const { state } = useStore();
  const goal = state.goal;

  useEffect(() => {
    play("victory", state.settings.sound);
  }, [state.settings.sound]);

  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        // 고정된 의사 난수 (렌더링마다 같은 값)
        left: (i * 37) % 100,
        delay: ((i * 13) % 15) / 10,
        dur: 2.5 + ((i * 7) % 20) / 10,
        color: COLORS[i % COLORS.length],
      })),
    [],
  );

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-hidden bg-navy/85 p-6" role="dialog" aria-modal="true" aria-label="목표 달성">
      {pieces.map((c, i) => (
        <span
          key={i}
          className="confetti"
          style={{ left: `${c.left}%`, background: c.color, animationDelay: `${c.delay}s`, animationDuration: `${c.dur}s` }}
        />
      ))}
      <div className="card holo-border relative w-full max-w-md p-6 text-center">
        <p className="text-sm font-semibold text-muted">목표 달성</p>
        <h2 className="holo-text mt-1 text-3xl font-extrabold">축하해, 해율아!</h2>
        <Scooter progress={1} riding className="mx-auto my-4 w-64" />
        <p className="text-lg font-bold">
          <span className="num">{fmt(goal.targetPoints)}점</span> · <span className="num">{won(goal, goal.targetPoints)}</span>
        </p>
        <p className="mt-1 text-muted">&lsquo;{goal.title}&rsquo; 목표를 이뤘어요!</p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/parent?tab=goal" onClick={onClose} className="holo rounded-2xl py-3.5 font-bold text-navy">
            부모님: 새 목표 정하기
          </Link>
          <button type="button" onClick={onClose} className="rounded-2xl py-3 font-semibold text-muted">
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
