"use client";

import { Check, Clock, Send, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/Toast";
import { earnedOn, fmt, remainingCap } from "@/lib/points";
import { formatDateLabel, formatTime, todayKey } from "@/lib/date";
import { play } from "@/lib/sound";

export default function TodayView() {
  const { state, requestActivity, cancelRequest, toggleHomework } = useStore();
  const toast = useToast();
  const today = todayKey();
  const sound = state.settings.sound;
  const earned = earnedOn(state, today);
  const capLeft = remainingCap(state, today);
  const done = new Set(state.homework[today] ?? []);

  const mandatory = state.activities.filter((a) => a.kind === "mandatory" && a.active).sort((a, b) => a.order - b.order);
  const activities = state.activities.filter((a) => a.kind === "point" && a.active).sort((a, b) => a.order - b.order);
  const todayRequests = state.requests.filter((r) => r.date === today).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));

  const onRequest = (id: string) => {
    const r = requestActivity(id);
    if (r.ok) play("whoosh", sound);
    toast(r.message, r.ok ? "ok" : "error");
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between px-1">
        <h2 className="text-[22px] font-extrabold">{formatDateLabel(today)}</h2>
        <p className="num text-[15px] font-bold text-muted">
          오늘 <span className="text-mint-dark">{fmt(earned)}</span> / {fmt(state.settings.dailyCap)}점
        </p>
      </div>

      {/* 필수 숙제 */}
      <section className="card p-5">
        <h3 className="text-[17px] font-bold">필수 숙제</h3>
        <p className="text-[13px] text-muted">점수는 없지만 꼭 해야 해요.</p>
        <ul className="mt-3 flex flex-col gap-2">
          {mandatory.map((a) => {
            const on = done.has(a.id);
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    toggleHomework(a.id);
                    play("tap", sound);
                  }}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-left text-[16px] font-semibold transition ${
                    on ? "border-mint bg-mint-soft text-mint-dark" : "border-chrome bg-white"
                  }`}
                  aria-pressed={on}
                >
                  <span className={`flex h-7 w-7 items-center justify-center rounded-lg border-2 ${on ? "border-mint bg-mint text-white" : "border-chrome-dark"}`}>
                    {on && <Check size={18} strokeWidth={3} />}
                  </span>
                  {a.name}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 포인트 활동 */}
      <section className="card p-5">
        <h3 className="text-[17px] font-bold">포인트 활동</h3>
        <p className="text-[13px] text-muted">다 하고 나서 요청하면 부모님이 확인해 주세요. 기준을 다 채워야 점수를 받아요.</p>
        {capLeft <= 0 && (
          <p className="holo-text mt-2 font-bold">오늘은 5점을 다 모았어요! 내일 또 달리자!</p>
        )}
        <ul className="mt-3 flex flex-col gap-2">
          {activities.map((a) => (
            <li key={a.id} className="flex min-h-16 items-center gap-3 rounded-2xl border border-chrome px-4 py-3">
              <div className="flex-1">
                <p className="text-[16px] font-bold">{a.name}</p>
                <p className="text-[13px] text-muted">{a.criteria}</p>
              </div>
              <span className="num rounded-full bg-mint-soft px-2.5 py-1 text-[13px] font-bold text-mint-dark">+{fmt(a.points)}점</span>
              <button
                type="button"
                onClick={() => onRequest(a.id)}
                disabled={capLeft <= 0}
                className="flex h-12 items-center gap-1.5 rounded-xl bg-navy px-4 font-bold text-white disabled:bg-chrome disabled:text-muted"
              >
                <Send size={16} /> 요청
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* 오늘 요청 */}
      {todayRequests.length > 0 && (
        <section className="card p-5">
          <h3 className="text-[17px] font-bold">오늘 보낸 요청</h3>
          <ul className="mt-3 flex flex-col gap-2">
            {todayRequests.map((r) => (
              <li key={r.id} className="flex items-center gap-3 rounded-2xl bg-bg px-4 py-3">
                <div className="flex-1">
                  <p className="font-bold">{r.activityName}</p>
                  <p className="text-[12px] text-muted">
                    {formatTime(r.requestedAt)}
                    {r.status === "rejected" && r.rejectReason ? ` · ${r.rejectReason}` : ""}
                  </p>
                </div>
                {r.status === "pending" && (
                  <>
                    <span className="flex items-center gap-1 rounded-full bg-wait-soft px-2.5 py-1 text-[13px] font-bold text-[#8a5a00]">
                      <Clock size={14} /> 대기 중
                    </span>
                    <button
                      type="button"
                      onClick={() => cancelRequest(r.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-white"
                      aria-label="요청 취소"
                    >
                      <X size={18} />
                    </button>
                  </>
                )}
                {r.status === "approved" && (
                  <span className="num rounded-full bg-mint-soft px-2.5 py-1 text-[13px] font-bold text-mint-dark">
                    승인 +{fmt(r.awardedPoints ?? 0)}점
                  </span>
                )}
                {r.status === "rejected" && (
                  <span className="rounded-full bg-danger-soft px-2.5 py-1 text-[13px] font-bold text-danger">거절</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
