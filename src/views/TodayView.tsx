"use client";

import {
  BookMarked,
  BookOpen,
  Calculator,
  Check,
  Clock,
  Coins,
  Microscope,
  NotebookPen,
  PenLine,
  ShieldCheck,
  Sigma,
  Target,
  X,
  type LucideIcon,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/Toast";
import { earnedOn, fmt, remainingCap } from "@/lib/points";
import { formatDateLabel, formatTime, todayKey } from "@/lib/date";
import { play } from "@/lib/sound";
import { homeworkDone, homeworkFor, requiredOn } from "@/lib/activities";

const QUEST_ICONS: Record<string, LucideIcon> = {
  "ar-epoly": BookMarked,
  gaenyeom: Calculator,
  choisangwi: Sigma,
  dokhae: Microscope,
  reading: BookOpen,
  "writing-hw": PenLine,
  diary: NotebookPen,
};

/** CLEAR를 빠르게 두 번 누르면 같은 자리의 취소가 눌리므로, 방금 보낸 요청은 잠깐 취소를 막는다 */
function justSent(requestedAt?: string): boolean {
  return !!requestedAt && Math.abs(Date.now() - Date.parse(requestedAt)) < 800;
}

export default function TodayView() {
  const { state, requestActivity, cancelRequest, toggleHomework } = useStore();
  const toast = useToast();
  const today = todayKey();
  const sound = state.settings.sound;
  const earned = earnedOn(state, today);
  const cap = state.settings.dailyCap;
  const capLeft = remainingCap(state, today);
  const done = new Set(state.homework[today] ?? []);

  const mandatory = homeworkFor(state, today);
  const activities = state.activities.filter((a) => a.kind === "point" && a.active).sort((a, b) => a.order - b.order);
  const todayRequests = state.requests.filter((r) => r.date === today).sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  const missionDone = homeworkDone(state, today);
  const noDailyToday = requiredOn(state, today).length === 0;

  const onRequest = (id: string) => {
    const r = requestActivity(id, () =>
      toast("요청은 됐어요! 알림은 못 보냈으니 부모님께 말해 주세요", "info"),
    );
    if (r.ok) play("whoosh", sound);
    toast(r.ok ? "클리어 요청! 부모님 확인을 기다려요" : r.message, r.ok ? "ok" : "error");
  };

  const onCancel = (requestId: string) => {
    if (justSent(state.requests.find((r) => r.id === requestId)?.requestedAt)) return;
    const r = cancelRequest(requestId, () =>
      toast("취소는 됐어요! 알림은 못 보냈으니 부모님께 말해 주세요", "info"),
    );
    if (r.ok) play("tap", sound);
    toast(r.message, r.ok ? "info" : "error");
  };

  return (
    <div className="flex flex-col gap-4">
      {/* 퀘스트 보드 헤더 */}
      <section className="stage px-5 py-4">
        <div className="relative flex items-end justify-between">
          <div>
            <p className="font-game text-[11px] font-semibold tracking-[0.2em] text-[#5eead4]">QUEST BOARD</p>
            <h2 className="text-[20px] font-extrabold">{formatDateLabel(today)}</h2>
          </div>
          <p className="font-game text-[28px] font-black leading-none">
            {fmt(earned)}
            <span className="text-[15px] text-white/50">/{fmt(cap)}</span>
          </p>
        </div>
        <div className="relative mt-3 flex gap-1.5">
          {Array.from({ length: Math.ceil(cap / 10) }, (_, i) => {
            const fill = Math.min(1, Math.max(0, (earned - i * 10) / 10));
            return (
              <div key={i} className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/12 ring-1 ring-white/10">
                <div className={`h-full ${earned >= cap ? "holo" : "bg-mint glow-mint"}`} style={{ width: `${fill * 100}%` }} />
              </div>
            );
          })}
        </div>
        <p className="relative mt-2 text-[13px] text-white/70">
          {capLeft <= 0 ? <span className="holo-text-light font-bold">풀 부스트! 오늘은 여기까지, 내일 또 달리자!</span> : `오늘 ${fmt(capLeft)}점 더 모을 수 있어요`}
        </p>
      </section>

      {/* 필수 미션 */}
      <section className={`card p-5 ${missionDone ? "holo-border" : ""}`}>
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-[17px] font-extrabold">
            <ShieldCheck size={20} className="text-navy" /> 필수 미션
          </h3>
          {noDailyToday ? (
            <span className="text-[12px] font-semibold text-muted">오늘은 Poly 숙제 없는 날</span>
          ) : missionDone ? (
            <span className="font-game holo rounded-full px-2.5 py-1 text-[10px] font-black text-navy">COMPLETE</span>
          ) : (
            <span className="text-[12px] font-semibold text-muted">점수 없음 · 꼭 하기</span>
          )}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {mandatory.map((a) => {
            const on = done.has(a.id);
            const Icon = QUEST_ICONS[a.id] ?? Target;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    toggleHomework(a.id);
                    play("tap", sound);
                  }}
                  className={`flex h-full min-h-20 w-full flex-col items-start justify-between gap-2 rounded-2xl border-2 p-3 text-left transition ${
                    on ? "border-mint bg-mint-soft" : "border-[#E3E8EE] bg-white"
                  }`}
                  aria-pressed={on}
                >
                  <span className="flex w-full items-center justify-between">
                    <Icon size={22} className={on ? "text-mint-dark" : "text-chrome-dark"} />
                    <span className={`flex h-6 w-6 items-center justify-center rounded-full border-2 ${on ? "border-mint bg-mint text-white" : "border-chrome"}`}>
                      {on && <Check size={14} strokeWidth={3.5} />}
                    </span>
                  </span>
                  <span className="flex flex-col">
                    <span className={`text-[15px] font-bold leading-tight ${on ? "text-mint-dark" : ""}`}>{a.name}</span>
                    {a.criteria && a.criteria !== "필수" && <span className="text-[11px] font-semibold text-muted">{a.criteria}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 포인트 퀘스트 */}
      <section className="flex flex-col gap-3">
        <h3 className="px-1 text-[17px] font-extrabold">포인트 퀘스트</h3>
        {activities.map((a) => {
          const Icon = QUEST_ICONS[a.id] ?? Target;
          const mine = todayRequests.filter((r) => r.activityId === a.id);
          const cleared = mine.filter((r) => r.status === "approved").length;
          const pendingReqs = mine.filter((r) => r.status === "pending");
          const waiting = pendingReqs.length;
          return (
            <div key={a.id} className="card flex items-center gap-3 p-3.5">
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-navy text-[#5eead4] shadow-[inset_0_1px_0_rgba(255,255,255,0.15)]">
                <Icon size={26} />
                {cleared > 0 && (
                  <span className="font-game absolute -right-1.5 -top-1.5 rounded-full bg-mint px-1.5 text-[11px] font-black text-navy ring-2 ring-white">
                    ×{cleared}
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[16px] font-extrabold">{a.name}</p>
                <p className="truncate text-[13px] text-muted">{a.criteria}</p>
                <div className="mt-1 flex items-center gap-1 whitespace-nowrap">
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[12px] font-extrabold text-[#92400E]">
                    <Coins size={13} /> <span className="font-game">+{fmt(a.points)}</span>
                  </span>
                  {waiting > 0 && (
                    <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-wait-soft px-2 py-0.5 text-[12px] font-bold text-[#8a5a00]">
                      <Clock size={12} /> 심사 중{waiting > 1 ? ` ${waiting}` : ""}
                    </span>
                  )}
                </div>
              </div>
              {waiting > 0 ? (
                <button
                  type="button"
                  onClick={() => onCancel(pendingReqs[0].id)}
                  aria-label={`${a.name} 클리어 요청 취소`}
                  className="btn-game flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 border-2 border-danger bg-white text-danger [--btn-shadow:#E9B4B4]"
                >
                  <X size={20} strokeWidth={3} aria-hidden />
                  <span className="text-[12px] font-extrabold leading-none">취소</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onRequest(a.id)}
                  disabled={capLeft <= 0}
                  aria-label={`${a.name} 클리어 요청`}
                  className="btn-game flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5 bg-gradient-to-b from-[#5eead4] to-mint text-navy [--btn-shadow:#14857b] disabled:from-[#E3E8EE] disabled:to-[#E3E8EE] disabled:text-chrome-dark"
                >
                  <Check size={22} strokeWidth={3} aria-hidden />
                  <span className="font-game text-[8px] font-black tracking-[0.12em]">CLEAR</span>
                </button>
              )}
            </div>
          );
        })}
        <p className="px-1 text-[12px] text-muted">기준을 다 채운 뒤에 눌러요. 부모님이 확인하면 점수가 들어와요.</p>
      </section>

      {/* 오늘 보낸 요청 */}
      {todayRequests.length > 0 && (
        <section className="card p-5">
          <h3 className="text-[16px] font-extrabold">오늘 기록</h3>
          <ul className="mt-2 divide-y divide-chrome/50">
            {todayRequests.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{r.activityName}</p>
                  <p className="text-[12px] text-muted">
                    {formatTime(r.requestedAt)}
                    {r.status === "rejected" && r.rejectReason ? ` · ${r.rejectReason}` : ""}
                  </p>
                </div>
                {r.status === "pending" && (
                  <>
                    <span className="flex items-center gap-1 rounded-full bg-wait-soft px-2.5 py-1 text-[12px] font-bold text-[#8a5a00]">
                      <Clock size={13} /> 심사 중
                    </span>
                    <button
                      type="button"
                      onClick={() => onCancel(r.id)}
                      className="flex h-8 items-center gap-0.5 rounded-full border border-chrome bg-white px-2.5 text-[12px] font-bold text-muted active:scale-95"
                      aria-label={`${r.activityName} 요청 취소`}
                    >
                      <X size={14} strokeWidth={2.5} /> 취소
                    </button>
                  </>
                )}
                {r.status === "approved" && (
                  <span className="font-game rounded-full bg-mint-soft px-2.5 py-1 text-[12px] font-black text-mint-dark">
                    CLEAR +{fmt(r.awardedPoints ?? 0)}
                  </span>
                )}
                {r.status === "rejected" && (
                  <span className="rounded-full bg-danger-soft px-2.5 py-1 text-[12px] font-bold text-danger">다시 도전</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
