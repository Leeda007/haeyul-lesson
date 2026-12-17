"use client";

import { useState } from "react";
import { useStore } from "@/lib/store";
import { fmt, fmtSigned, totalPoints } from "@/lib/points";
import { badges, bestStreak, riderLevel } from "@/lib/game";
import BadgeIcon from "@/components/BadgeIcon";
import { formatDateLabel, formatTime } from "@/lib/date";

type Filter = "all" | "earn" | "special" | "penalty" | "warning";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "earn", label: "적립" },
  { id: "special", label: "특별 점수" },
  { id: "penalty", label: "벌점" },
  { id: "warning", label: "경고" },
];

type Row = { id: string; date: string; at: string; kind: Exclude<Filter, "all">; title: string; reason?: string; points?: number };

export default function HistoryView() {
  const { state } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const allBadges = badges(state);

  const rows: Row[] = [
    ...state.logs
      .filter((l) => l.goalId === state.goal.id)
      .map((l) => ({ id: l.id, date: l.date, at: l.createdAt, kind: l.type, title: l.title, reason: l.reason, points: l.points })),
    ...state.warnings.map((w) => ({ id: w.id, date: w.date, at: w.createdAt, kind: "warning" as const, title: "경고", reason: w.reason })),
  ]
    .filter((r) => filter === "all" || r.kind === filter)
    .sort((a, b) => b.at.localeCompare(a.at));

  const groups = new Map<string, Row[]>();
  rows.forEach((r) => groups.set(r.date, [...(groups.get(r.date) ?? []), r]));

  return (
    <div className="flex flex-col gap-4">
      <section className="stage grid grid-cols-3 gap-2 p-4 text-center">
        <div className="glass relative rounded-2xl py-3">
          <p className="text-[11px] font-semibold text-white/60">총점</p>
          <p className="font-game text-[22px] font-black neon">{fmt(totalPoints(state))}</p>
        </div>
        <div className="glass relative rounded-2xl py-3">
          <p className="text-[11px] font-semibold text-white/60">라이더 레벨</p>
          <p className="font-game text-[22px] font-black">{riderLevel(state).level}</p>
        </div>
        <div className="glass relative rounded-2xl py-3">
          <p className="text-[11px] font-semibold text-white/60">최고 연속</p>
          <p className="font-game text-[22px] font-black">{bestStreak(state)}<span className="text-[12px] text-white/60">일</span></p>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="text-[17px] font-extrabold">
          업적 <span className="font-game text-[14px] text-mint-dark">{allBadges.filter((b) => b.unlocked).length}/{allBadges.length}</span>
        </h3>
        <ul className="mt-3 grid grid-cols-4 gap-x-2 gap-y-4">
          {allBadges.map((b) => (
            <li key={b.id} className="flex flex-col items-center gap-1 text-center">
              <BadgeIcon badge={b} size={58} />
              <span className={`text-[12px] font-extrabold leading-tight ${b.unlocked ? "" : "text-chrome-dark"}`}>{b.name}</span>
              <span className="text-[10px] leading-tight text-muted">{b.desc}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12px] text-muted">시작 점수 {fmt(state.goal.startPoints)}점 · 경고 {state.warnings.length}회</p>
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFilter(f.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-[14px] font-bold ${
              filter === f.id ? "bg-navy text-white" : "border border-chrome bg-white text-muted"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="card p-6 text-center text-muted">아직 기록이 없어요.</p>
      ) : (
        [...groups.entries()].map(([date, list]) => (
          <section key={date} className="card p-4">
            <h3 className="px-1 text-[14px] font-bold text-muted">{formatDateLabel(date)}</h3>
            <ul className="mt-1 divide-y divide-chrome/60">
              {list.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-1 py-3">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[12px] font-bold ${
                      r.kind === "penalty" || r.kind === "warning"
                        ? "bg-danger-soft text-danger"
                        : r.kind === "special"
                          ? "bg-[#efe9ff] text-[#6d28d9]"
                          : "bg-mint-soft text-mint-dark"
                    }`}
                  >
                    {FILTERS.find((f) => f.id === r.kind)?.label}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.title}</p>
                    <p className="text-[12px] text-muted">
                      {formatTime(r.at)}
                      {r.reason ? ` · ${r.reason}` : ""}
                    </p>
                  </div>
                  {r.points !== undefined && (
                    <span className={`num text-[17px] font-extrabold ${r.points < 0 ? "text-danger" : "text-mint-dark"}`}>
                      {fmtSigned(r.points)}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
