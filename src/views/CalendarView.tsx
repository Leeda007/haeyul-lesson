"use client";

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { earnedOn, fmt, fmtSigned, penaltyOn } from "@/lib/points";
import { WEEKDAYS, daysInMonth, formatDateLabel, makeKey, parseKey, todayKey, weekdayOf } from "@/lib/date";

export default function CalendarView() {
  const { state } = useStore();
  const today = todayKey();
  const t = parseKey(today);
  const [ym, setYm] = useState({ y: t.y, m: t.m });
  const [selected, setSelected] = useState(today);

  const cap = state.settings.dailyCap;
  const mandatoryIds = state.activities.filter((a) => a.kind === "mandatory" && a.active).map((a) => a.id);
  const first = makeKey(ym.y, ym.m, 1);
  const lead = weekdayOf(first);
  const days = daysInMonth(ym.y, ym.m);
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: days }, (_, i) => makeKey(ym.y, ym.m, i + 1)),
  ];

  const move = (delta: number) => {
    const m = ym.m + delta;
    setYm(m < 1 ? { y: ym.y - 1, m: 12 } : m > 12 ? { y: ym.y + 1, m: 1 } : { y: ym.y, m });
  };

  let monthTotal = 0;
  let fullDays = 0;
  for (let d = 1; d <= days; d++) {
    const e = earnedOn(state, makeKey(ym.y, ym.m, d));
    monthTotal += e;
    if (e >= cap) fullDays++;
  }

  const dayLogs = state.logs.filter((l) => l.date === selected).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const dayWarnings = state.warnings.filter((w) => w.date === selected);
  const dayHw = new Set(state.homework[selected] ?? []);
  const mandatory = state.activities.filter((a) => a.kind === "mandatory" && a.active);

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-4">
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => move(-1)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-bg" aria-label="이전 달">
            <ChevronLeft />
          </button>
          <h2 className="text-[20px] font-extrabold">
            {ym.y}년 {ym.m}월
          </h2>
          <button type="button" onClick={() => move(1)} className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-bg" aria-label="다음 달">
            <ChevronRight />
          </button>
        </div>
        <p className="num mb-3 text-center text-[13px] font-semibold text-muted">
          이번 달 {fmt(monthTotal)}점 · 홀로그램 도장 {fullDays}개
        </p>

        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((w, i) => (
            <div key={w} className={`pb-1 text-[12px] font-bold ${i === 0 ? "text-danger" : i === 6 ? "text-[#3b82f6]" : "text-muted"}`}>
              {w}
            </div>
          ))}
          {cells.map((key, i) => {
            if (!key) return <div key={`e${i}`} />;
            const { d } = parseKey(key);
            const e = earnedOn(state, key);
            const minus = penaltyOn(state, key) < 0 || state.warnings.some((w) => w.date === key);
            const hwDone = mandatoryIds.length > 0 && mandatoryIds.every((id) => state.homework[key]?.includes(id));
            const isToday = key === today;
            const isSel = key === selected;
            return (
              <button
                type="button"
                key={key}
                onClick={() => setSelected(key)}
                className={`relative flex aspect-[4/5] flex-col items-center justify-start gap-0.5 rounded-xl pt-1 text-[12px] font-semibold ${
                  isToday ? "bg-mint-soft" : "hover:bg-bg"
                } ${isSel ? "ring-2 ring-navy" : ""}`}
                aria-label={`${formatDateLabel(key)} ${fmt(e)}점`}
              >
                <span>{d}</span>
                {e > 0 && (
                  <span
                    className={`stamp-in num flex h-7 w-7 items-center justify-center rounded-full text-[12px] font-extrabold ${
                      e >= cap ? "holo text-navy" : "border-2 border-mint bg-white text-mint-dark"
                    }`}
                  >
                    {fmt(e)}
                  </span>
                )}
                <span className="mb-1 mt-auto flex h-1.5 gap-0.5">
                  {hwDone && <span className="h-1.5 w-1.5 rounded-full bg-mint" />}
                  {minus && <span className="h-1.5 w-1.5 rounded-full bg-danger" />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-3 text-[12px] text-muted">
          <span className="flex items-center gap-1"><span className="holo h-3 w-3 rounded-full" /> 5점 달성</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-mint" /> 필수 숙제 완료</span>
          <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-danger" /> 벌점·경고</span>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="text-[17px] font-bold">{formatDateLabel(selected)}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          {mandatory.map((a) => (
            <span
              key={a.id}
              className={`flex items-center gap-1 rounded-full px-3 py-1 text-[13px] font-semibold ${
                dayHw.has(a.id) ? "bg-mint-soft text-mint-dark" : "bg-[#EEF1F5] text-muted"
              }`}
            >
              {dayHw.has(a.id) && <Check size={14} />} {a.name}
            </span>
          ))}
        </div>
        {dayLogs.length === 0 && dayWarnings.length === 0 ? (
          <p className="mt-3 text-[14px] text-muted">이날은 기록이 없어요.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-chrome/60">
            {dayLogs.map((l) => (
              <li key={l.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold">{l.title}</p>
                  {l.reason && <p className="text-[13px] text-muted">{l.reason}</p>}
                </div>
                <span className={`num font-extrabold ${l.points < 0 ? "text-danger" : "text-mint-dark"}`}>{fmtSigned(l.points)}</span>
              </li>
            ))}
            {dayWarnings.map((w) => (
              <li key={w.id} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-semibold text-danger">경고</p>
                  <p className="text-[13px] text-muted">{w.reason}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
