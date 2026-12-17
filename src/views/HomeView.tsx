"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, Flame, Gauge, Swords, TriangleAlert } from "lucide-react";
import Scooter from "@/components/Scooter";
import RaceTrack from "@/components/RaceTrack";
import BadgeIcon from "@/components/BadgeIcon";
import { useStore } from "@/lib/store";
import { earnedOn, fmt, fmtSigned, progress, totalPoints, won } from "@/lib/points";
import { badges, checkpoints, currentStreak, riderLevel } from "@/lib/game";
import { formatDateLabel, todayKey } from "@/lib/date";
import { play } from "@/lib/sound";
import { homeworkFor } from "@/lib/activities";
import { useCountUp } from "@/lib/useCountUp";

const SEEN_KEY = "haeyul-homework-calendar:lastSeen";

// 무대 배경 별 (고정 위치)
const STARS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 47) % 100,
  top: (i * 29) % 45,
  delay: (i % 7) * 0.4,
}));

export default function HomeView() {
  const { state } = useStore();
  const goal = state.goal;
  const total = totalPoints(state);
  const p = progress(state);
  const today = todayKey();
  const earned = earnedOn(state, today);
  const cap = state.settings.dailyCap;
  const pending = state.requests.filter((r) => r.status === "pending");
  const mandatory = homeworkFor(state, today);
  const doneHw = new Set(state.homework[today] ?? []);
  const lv = riderLevel(state);
  const streak = currentStreak(state);
  const cp = checkpoints(state);
  const allBadges = badges(state);
  const unlockedCount = allBadges.filter((b) => b.unlocked).length;
  const achieved = total >= goal.targetPoints;

  // 마지막으로 본 점수와 비교: 올라가면 코인 소리 + "+1" 떠오르기, 내려가면 뒤로 밀리기
  // (이 화면은 저장소를 불러온 뒤 브라우저에서만 그려지므로 localStorage를 바로 읽어도 된다)
  const seenKey = `${SEEN_KEY}:${goal.id}`;
  const [from] = useState(() => Number(localStorage.getItem(seenKey) ?? total));
  const [now] = useState(() => Date.now());
  const bump = total < from;
  const gained = total - from;
  useEffect(() => {
    if (total > from) play("coin", state.settings.sound);
    if (total < from) play("boing", state.settings.sound);
    localStorage.setItem(seenKey, String(total));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, seenKey]);

  const shown = useCountUp(total, from, 1400);

  const recentMinus = [
    ...state.logs
      .filter((l) => l.type === "penalty")
      .map((l) => ({ id: l.id, date: l.date, text: `벌점 ${fmtSigned(l.points)}`, reason: l.reason ?? "", at: l.createdAt })),
    ...state.warnings.map((w) => ({ id: w.id, date: w.date, text: "경고", reason: w.reason, at: w.createdAt })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .filter((x) => now - new Date(x.at).getTime() < 3 * 24 * 3600 * 1000)
    .slice(0, 3);

  return (
    <div className="flex flex-col gap-4">
      {/* ===== 메인 무대 ===== */}
      <section className="stage px-5 pb-5 pt-4">
        {STARS.map((s, i) => (
          <span key={i} className="star" style={{ left: `${s.left}%`, top: `${s.top}%`, animationDelay: `${s.delay}s` }} />
        ))}

        {/* 라이더 HUD */}
        <div className="relative flex items-center gap-3">
          <div className="holo flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl p-[3px]">
            <div className="flex h-full w-full flex-col items-center justify-center rounded-[13px] bg-navy">
              <span className="font-game text-[9px] font-semibold text-white/60">LV</span>
              <span className="font-game -mt-1 text-[22px] font-black leading-none">{lv.level}</span>
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-white/60">{lv.rank}</p>
            <p className="text-[17px] font-extrabold leading-tight">해율 라이더</p>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                <div className="holo h-full rounded-full" style={{ width: `${lv.ratio * 100}%` }} />
              </div>
              <span className="font-game text-[10px] text-white/60">
                {fmt(lv.into)}/{fmt(lv.need)} XP
              </span>
            </div>
          </div>
          <div className="glass flex shrink-0 flex-col items-center rounded-2xl px-3 py-1.5" title="연속 공부 일수">
            <Flame size={20} className={streak > 0 ? "flicker text-[#FB923C]" : "text-white/40"} fill={streak > 0 ? "#FDBA74" : "none"} />
            <span className="font-game text-[13px] font-black leading-tight">{streak}</span>
            <span className="text-[10px] text-white/60">일 연속</span>
          </div>
        </div>

        {/* 킥보드 */}
        <div className="relative mt-2">
          <Scooter progress={p} moving riding={achieved} dark className="mx-auto w-full max-w-[340px]" />
        </div>

        {/* 점수 */}
        <div className="relative -mt-2 text-center">
          {gained > 0 && (
            <span className="float-up font-game absolute left-1/2 top-0 -translate-x-1/2 text-2xl font-black text-[#5eead4]">
              +{fmt(gained)}
            </span>
          )}
          <p className="font-game leading-none">
            <span className={`text-[56px] font-black ${achieved ? "holo-text-light" : "neon"}`}>{fmt(shown)}</span>
            <span className="text-2xl font-semibold text-white/50"> / {fmt(goal.targetPoints)}</span>
          </p>
          <p className="mt-1.5 text-[14px] font-semibold text-white/70">
            <span className="font-game">{won(goal, total).replace("원", "")}</span>원 모았어요 · 목표 {won(goal, goal.targetPoints)}
          </p>
        </div>

        {/* 트랙 */}
        <div className="relative mt-4">
          <RaceTrack progress={p} bump={bump} />
          <p className="mt-3 text-center text-[14px] font-bold">
            {achieved ? (
              <span className="holo-text-light">결승선 통과! 챔피언!</span>
            ) : cp.next && cp.next.ratio < 1 ? (
              <>
                다음 체크포인트까지 <span className="font-game text-[#5eead4]">{fmt(cp.toNext)}</span>점
                <span className="text-white/50"> · 결승까지 {fmt(goal.targetPoints - total)}점</span>
              </>
            ) : (
              <>
                결승선까지 <span className="font-game text-[#5eead4]">{fmt(goal.targetPoints - total)}</span>점!
              </>
            )}
          </p>
        </div>
      </section>

      {/* ===== 오늘의 부스터 ===== */}
      <section className="card p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-mint-dark">
              <Gauge size={16} /> 오늘의 부스터
            </p>
            <h2 className="text-[17px] font-extrabold">{formatDateLabel(today)}</h2>
          </div>
          <p className="font-game text-[26px] font-black">
            {fmt(earned)}
            <span className="text-[16px] text-chrome-dark">/{fmt(cap)}</span>
          </p>
        </div>
        <div className="mt-3 flex gap-1.5" aria-label={`오늘 ${fmt(earned)}점 / ${fmt(cap)}점`}>
          {Array.from({ length: Math.ceil(cap / 10) }, (_, i) => {
            const fill = Math.min(1, Math.max(0, (earned - i * 10) / 10));
            return (
              <div key={i} className="relative h-7 flex-1 overflow-hidden rounded-lg bg-[#E8EDF3] [clip-path:polygon(8%_0,100%_0,92%_100%,0_100%)]">
                <div
                  className={`shine relative h-full ${earned >= cap ? "holo" : "bg-gradient-to-r from-mint-dark to-mint"}`}
                  style={{ width: `${fill * 100}%` }}
                />
              </div>
            );
          })}
        </div>
        {earned >= cap ? (
          <p className="holo-text mt-2 text-[14px] font-extrabold">풀 부스트 달성! 오늘 최고였어!</p>
        ) : (
          <p className="mt-2 text-[13px] text-muted">퀘스트를 깨서 부스터를 가득 채워 보자!</p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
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
              <Clock size={14} /> 심사 중 {pending.length}
            </span>
          )}
        </div>

        <Link
          href="/today"
          className="btn-game mt-4 flex h-14 items-center justify-center gap-2 bg-navy text-[16px] text-white [--btn-shadow:#0e1730]"
        >
          <Swords size={20} /> 퀘스트 하러 가기
        </Link>
      </section>

      {/* ===== 업적 ===== */}
      <section className="card p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-extrabold">
            업적 <span className="font-game text-[14px] text-mint-dark">{unlockedCount}/{allBadges.length}</span>
          </h2>
          <Link href="/history" className="flex items-center text-sm font-semibold text-mint-dark">
            전체 보기 <ChevronRight size={16} />
          </Link>
        </div>
        <div className="-mx-1 mt-3 flex gap-3 overflow-x-auto px-1 pb-1">
          {allBadges.map((b) => (
            <div key={b.id} className="flex w-16 shrink-0 flex-col items-center gap-1 text-center">
              <BadgeIcon badge={b} />
              <span className={`text-[11px] font-bold leading-tight ${b.unlocked ? "" : "text-chrome-dark"}`}>{b.name}</span>
            </div>
          ))}
        </div>
      </section>

      {/* ===== 최근 벌점·경고 ===== */}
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
