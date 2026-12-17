"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, TriangleAlert } from "lucide-react";
import Scooter from "@/components/Scooter";
import RaceTrack from "@/components/RaceTrack";
import { useStore } from "@/lib/store";
import { earnedOn, fmt, fmtSigned, progress, totalPoints, won } from "@/lib/points";
import { formatDateLabel, todayKey } from "@/lib/date";
import { play } from "@/lib/sound";
import { useCountUp } from "@/lib/useCountUp";

const SEEN_KEY = "haeyul-homework-calendar:lastSeen";

export default function HomeView() {
  const { state } = useStore();
  const goal = state.goal;
  const total = totalPoints(state);
  const today = todayKey();
  const earned = earnedOn(state, today);
  const cap = state.settings.dailyCap;
  const pending = state.requests.filter((r) => r.status === "pending");
  const mandatory = state.activities.filter((a) => a.kind === "mandatory" && a.active);
  const doneHw = new Set(state.homework[today] ?? []);

  // 마지막으로 본 점수와 비교해서 올라가면 코인 소리, 내려가면 뒤로 밀리기
  // (이 화면은 저장소를 불러온 뒤 브라우저에서만 그려지므로 localStorage를 바로 읽어도 된다)
  const seenKey = `${SEEN_KEY}:${goal.id}`;
  const [from] = useState(() => Number(localStorage.getItem(seenKey) ?? total));
  const [now] = useState(() => Date.now());
  const bump = total < from;
  useEffect(() => {
    if (total > from) play("coin", state.settings.sound);
    if (total < from) play("boing", state.settings.sound);
    localStorage.setItem(seenKey, String(total));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, seenKey]);

  const shown = useCountUp(total, from);
  const remaining = Math.max(0, goal.targetPoints - total);

  const recentMinus = [
    ...state.logs
      .filter((l) => l.type === "penalty")
      .map((l) => ({ id: l.id, date: l.date, text: `벌점 ${fmtSigned(l.points)}점`, reason: l.reason ?? "", at: l.createdAt })),
    ...state.warnings.map((w) => ({ id: w.id, date: w.date, text: "경고", reason: w.reason, at: w.createdAt })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((x) => now - new Date(x.at).getTime() < 3 * 24 * 3600 * 1000)
    .slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      {/* 킥보드 + 진행 */}
      <section className={`card overflow-hidden p-5 ${total >= goal.targetPoints ? "holo-border" : ""}`}>
        <div className="flex items-baseline justify-between">
          <p className="text-sm font-semibold text-muted">나의 목표 · {goal.title}</p>
          <p className="text-sm font-semibold text-muted">{Math.floor(progress(state) * 100)}%</p>
        </div>
        <Scooter progress={progress(state)} riding={total >= goal.targetPoints} className="mx-auto mt-2 w-full max-w-sm" />
        <div className="mt-1 text-center">
          <p className="num text-[44px] font-extrabold leading-none">
            {fmt(shown)}
            <span className="text-2xl font-bold text-chrome-dark"> / {fmt(goal.targetPoints)}점</span>
          </p>
          <p className="num mt-2 text-[15px] font-semibold text-muted">
            {won(goal, total)} / {won(goal, goal.targetPoints)}
          </p>
        </div>
        <RaceTrack progress={progress(state)} targetLabel={`${fmt(goal.targetPoints)}점 결승`} bump={bump} />
        <p className="mt-2 text-center text-[15px] font-bold">
          {remaining > 0 ? (
            <>
              결승선까지 <span className="num text-mint-dark">{fmt(remaining)}점</span> 남았어요!
            </>
          ) : (
            <span className="holo-text">결승선 통과! 목표 달성!</span>
          )}
        </p>
      </section>

      {/* 오늘 */}
      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-bold">오늘 · {formatDateLabel(today)}</h2>
          <Link href="/today" className="flex items-center text-sm font-semibold text-mint-dark">
            할 일 <ChevronRight size={16} />
          </Link>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="flex flex-1 gap-1.5" aria-label={`오늘 ${fmt(earned)}점 / ${fmt(cap)}점`}>
            {Array.from({ length: Math.ceil(cap / 10) }, (_, i) => {
              const fill = Math.min(1, Math.max(0, (earned - i * 10) / 10));
              return (
                <div key={i} className="h-3 flex-1 overflow-hidden rounded-full bg-[#E3E8EE]">
                  <div className={`h-full ${earned >= cap ? "holo" : "bg-mint"}`} style={{ width: `${fill * 100}%` }} />
                </div>
              );
            })}
          </div>
          <p className="num w-16 text-right font-extrabold">
            {fmt(earned)} / {fmt(cap)}
          </p>
        </div>
        {earned >= cap && <p className="holo-text mt-2 text-sm font-bold">오늘 한도 달성! 최고야!</p>}

        <div className="mt-4 flex flex-wrap gap-2">
          {mandatory.map((a) => (
            <span
              key={a.id}
              className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${
                doneHw.has(a.id) ? "bg-mint-soft text-mint-dark" : "bg-[#EEF1F5] text-muted"
              }`}
            >
              {doneHw.has(a.id) ? "✓ " : ""}
              {a.name}
            </span>
          ))}
          {pending.length > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-wait-soft px-3 py-1.5 text-[13px] font-semibold text-[#8a5a00]">
              <Clock size={14} /> 승인 대기 {pending.length}건
            </span>
          )}
        </div>
      </section>

      {/* 최근 벌점·경고 */}
      {recentMinus.length > 0 && (
        <section className="card border-danger/30 p-5">
          <h2 className="flex items-center gap-1.5 text-[15px] font-bold text-danger">
            <TriangleAlert size={18} /> 최근 벌점·경고
          </h2>
          <ul className="mt-2 flex flex-col gap-1.5">
            {recentMinus.map((x) => (
              <li key={x.id} className="text-[14px]">
                <span className="font-bold">{x.text}</span>
                <span className="text-muted"> · {formatDateLabel(x.date)} · {x.reason}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
