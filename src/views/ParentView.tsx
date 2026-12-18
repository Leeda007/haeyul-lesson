"use client";

import { useState } from "react";
import { Check, Lock, Minus, Plus, Trash2, TriangleAlert, Undo2, X } from "lucide-react";
import { useStore, type Result } from "@/lib/store";
import { useToast } from "@/components/Toast";
import { PushSettings } from "@/components/PushSettings";
import { earnedOn, fmt, parsePoints, remainingCap, totalPoints, won } from "@/lib/points";
import { WEEKDAYS, formatDateLabel, formatTime, todayKey } from "@/lib/date";
import { play } from "@/lib/sound";
import { uid } from "@/lib/defaults";
import type { Activity } from "@/lib/types";

type Tab = "approve" | "points" | "goal" | "settings";
const TABS: { id: Tab; label: string }[] = [
  { id: "approve", label: "승인" },
  { id: "points", label: "점수·벌점" },
  { id: "goal", label: "목표" },
  { id: "settings", label: "설정" },
];

const input =
  "h-12 w-full rounded-xl border border-chrome bg-white px-3 text-[16px] outline-none focus:border-mint focus:ring-2 focus:ring-mint/30";

function PinGate() {
  const { hasPin, unlock } = useStore();
  const toast = useToast();
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");

  const submit = async () => {
    if (!hasPin && pin !== confirm) {
      setError("두 PIN이 달라요.");
      return;
    }
    const r = await unlock(pin);
    if (!r.ok) {
      setError(r.message);
      setPin("");
      return;
    }
    toast(r.message, "info");
  };

  return (
    <section className="card mx-auto mt-6 max-w-sm p-6 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-navy text-white">
        <Lock />
      </div>
      <h2 className="mt-3 text-[20px] font-extrabold">부모님 모드</h2>
      <p className="mt-1 text-[14px] text-muted">
        {hasPin ? "PIN 4자리를 입력해 주세요." : "처음이에요! 부모님이 쓸 PIN 4자리를 정해 주세요."}
      </p>
      <form
        className="mt-4 flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          className={`${input} num text-center text-2xl tracking-[0.6em]`}
          inputMode="numeric"
          type="password"
          maxLength={4}
          autoFocus
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ""));
            setError("");
          }}
          aria-label="PIN"
        />
        {!hasPin && (
          <input
            className={`${input} num text-center text-2xl tracking-[0.6em]`}
            inputMode="numeric"
            type="password"
            maxLength={4}
            placeholder="한 번 더"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value.replace(/\D/g, ""));
              setError("");
            }}
            aria-label="PIN 확인"
          />
        )}
        {error && <p className="text-[13px] font-semibold text-danger">{error}</p>}
        <button type="submit" className="mt-1 h-12 rounded-xl bg-navy font-bold text-white">
          {hasPin ? "열기" : "PIN 정하고 열기"}
        </button>
      </form>
    </section>
  );
}

function useResultToast() {
  const toast = useToast();
  return (r: Result) => toast(r.message, r.ok ? "ok" : "error");
}

function ApproveTab() {
  const { state, approve, reject, undoDecision } = useStore();
  const show = useResultToast();
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const pending = state.requests.filter((r) => r.status === "pending").sort((a, b) => a.requestedAt.localeCompare(b.requestedAt));
  const recent = state.requests
    .filter((r) => r.status !== "pending")
    .sort((a, b) => (b.decidedAt ?? "").localeCompare(a.decidedAt ?? ""))
    .slice(0, 8);

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-5">
        <h3 className="text-[17px] font-bold">승인 대기 {pending.length}건</h3>
        {pending.length === 0 && <p className="mt-2 text-[14px] text-muted">기다리는 요청이 없어요.</p>}
        <ul className="mt-3 flex flex-col gap-2">
          {pending.map((r) => {
            const left = remainingCap(state, r.date);
            return (
              <li key={r.id} className="rounded-2xl border border-wait/60 bg-wait-soft/50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[16px] font-bold">{r.activityName}</p>
                    <p className="text-[13px] text-muted">
                      {formatDateLabel(r.date)} {formatTime(r.requestedAt)} · 그날 {fmt(earnedOn(state, r.date))}/{fmt(state.settings.dailyCap)}점
                    </p>
                    {left < r.points && (
                      <p className="mt-1 text-[13px] font-semibold text-[#8a5a00]">
                        한도 때문에 {fmt(left)}점만 들어가요.
                      </p>
                    )}
                  </div>
                  <span className="num shrink-0 rounded-full bg-white px-2.5 py-1 text-[13px] font-bold text-mint-dark">+{fmt(r.points)}</span>
                </div>
                {rejecting === r.id ? (
                  <div className="mt-3 flex gap-2">
                    <input className={input} placeholder="거절 이유 (선택)" value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
                    <button
                      type="button"
                      className="h-12 shrink-0 rounded-xl bg-danger px-4 font-bold text-white"
                      onClick={() => {
                        show(reject(r.id, reason));
                        setRejecting(null);
                        setReason("");
                      }}
                    >
                      거절
                    </button>
                    <button type="button" className="h-12 shrink-0 px-2 text-muted" onClick={() => setRejecting(null)} aria-label="취소">
                      <X />
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 grid grid-cols-[2fr_1fr] gap-2">
                    <button
                      type="button"
                      className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-mint font-bold text-navy"
                      onClick={() => {
                        const res = approve(r.id);
                        if (res.ok) play("coin", state.settings.sound);
                        show(res);
                      }}
                    >
                      <Check size={18} /> 승인
                    </button>
                    <button type="button" className="h-12 rounded-xl border border-chrome bg-white font-bold text-muted" onClick={() => setRejecting(r.id)}>
                      거절
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {recent.length > 0 && (
        <section className="card p-5">
          <h3 className="text-[15px] font-bold text-muted">최근 처리한 요청</h3>
          <ul className="mt-2 divide-y divide-chrome/60">
            {recent.map((r) => (
              <li key={r.id} className="py-2 text-[14px]">
                <div className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate">
                    {r.activityName} <span className="text-muted">· {formatDateLabel(r.date)}</span>
                  </span>
                  <span className={`shrink-0 font-bold ${r.status === "approved" ? "text-mint-dark" : "text-danger"}`}>
                    {r.status === "approved" ? `+${fmt(r.awardedPoints ?? 0)}` : "거절"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setUndoing(undoing === r.id ? null : r.id)}
                    aria-expanded={undoing === r.id}
                    className="flex h-8 shrink-0 items-center gap-0.5 rounded-full border border-chrome bg-white px-2.5 text-[12px] font-bold text-muted"
                  >
                    <Undo2 size={13} /> {r.status === "approved" ? "승인 취소" : "되돌리기"}
                  </button>
                </div>
                {undoing === r.id && (
                  <div className="mt-2 rounded-xl bg-[#EEF1F5] p-3">
                    <p className="text-[13px] text-muted">
                      {r.status === "approved"
                        ? `들어간 ${fmt(r.awardedPoints ?? 0)}점을 빼요. 벌점 기록은 남지 않아요.`
                        : "거절한 것을 없던 일로 해요."}
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        className="h-10 rounded-lg bg-navy text-[13px] font-bold text-white"
                        onClick={() => {
                          show(undoDecision(r.id, "pending"));
                          setUndoing(null);
                        }}
                      >
                        승인 대기로 되돌리기
                      </button>
                      <button
                        type="button"
                        className="flex h-10 items-center justify-center gap-1 rounded-lg border border-danger/40 bg-white text-[13px] font-bold text-danger"
                        onClick={() => {
                          show(undoDecision(r.id, "delete"));
                          setUndoing(null);
                        }}
                      >
                        <Trash2 size={14} /> 완전히 삭제
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function PointsInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const step = (d: number) => {
    const cur = parsePoints(value) ?? 0;
    const next = Math.max(1, cur + d);
    onChange(fmt(next));
  };
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => step(-1)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-chrome bg-white" aria-label="0.1점 빼기">
        <Minus size={18} />
      </button>
      <input className={`${input} num text-center text-xl font-bold`} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} aria-label="점수" />
      <button type="button" onClick={() => step(1)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-chrome bg-white" aria-label="0.1점 더하기">
        <Plus size={18} />
      </button>
      <span className="shrink-0 font-bold">점</span>
    </div>
  );
}

function PointsTab() {
  const { state, giveSpecial, givePenalty, addWarning } = useStore();
  const show = useResultToast();
  const toast = useToast();
  const sound = state.settings.sound;
  const [sp, setSp] = useState("1");
  const [spReason, setSpReason] = useState("");
  const [pe, setPe] = useState("0.5");
  const [peReason, setPeReason] = useState("");
  const [wReason, setWReason] = useState("");
  const left = remainingCap(state, todayKey());

  const withPoints = (raw: string, fn: (p: number) => Result) => {
    const p = parsePoints(raw);
    if (p === null || p <= 0) {
      toast("점수는 0.1 단위로 입력해 주세요. (예: 0.5)", "error");
      return null;
    }
    return fn(p);
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-5">
        <h3 className="text-[17px] font-bold">특별 점수</h3>
        <p className="text-[13px] text-muted">집안일, 특별 지시 등 · 오늘 {fmt(left)}점 더 줄 수 있어요.</p>
        <div className="mt-3 flex flex-col gap-2">
          <PointsInput value={sp} onChange={setSp} />
          <input className={input} placeholder="이유 (예: 설거지 도와줌)" value={spReason} onChange={(e) => setSpReason(e.target.value)} />
          <button
            type="button"
            className="h-12 rounded-xl bg-mint font-bold text-navy"
            onClick={() => {
              const r = withPoints(sp, (p) => giveSpecial(p, spReason));
              if (!r) return;
              if (r.ok) {
                play("coin", sound);
                setSpReason("");
              }
              show(r);
            }}
          >
            특별 점수 주기
          </button>
        </div>
      </section>

      <section className="card border-danger/30 p-5">
        <h3 className="text-[17px] font-bold text-danger">벌점</h3>
        <p className="text-[13px] text-muted">이유를 꼭 적어 주세요. 해율이 화면에도 보여요. 0점 아래로는 내려가지 않아요.</p>
        <div className="mt-3 flex flex-col gap-2">
          <PointsInput value={pe} onChange={setPe} />
          <input className={input} placeholder="이유 (필수)" value={peReason} onChange={(e) => setPeReason(e.target.value)} />
          <button
            type="button"
            className="h-12 rounded-xl bg-danger font-bold text-white"
            onClick={() => {
              const r = withPoints(pe, (p) => givePenalty(p, peReason));
              if (!r) return;
              if (r.ok) {
                play("boing", sound);
                setPeReason("");
              }
              show(r);
            }}
          >
            벌점 주기
          </button>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="flex items-center gap-1.5 text-[17px] font-bold">
          <TriangleAlert size={18} className="text-wait" /> 경고 기록
        </h3>
        <p className="text-[13px] text-muted">점수는 그대로, 횟수만 기록해요. 지금까지 {state.warnings.length}회</p>
        <div className="mt-3 flex gap-2">
          <input className={input} placeholder="이유" value={wReason} onChange={(e) => setWReason(e.target.value)} />
          <button
            type="button"
            className="h-12 shrink-0 rounded-xl bg-navy px-4 font-bold text-white"
            onClick={() => {
              const r = addWarning(wReason);
              if (r.ok) setWReason("");
              show(r);
            }}
          >
            기록
          </button>
        </div>
      </section>
    </div>
  );
}

function GoalTab() {
  const { state, editGoal, startNewGoal } = useStore();
  const show = useResultToast();
  const toast = useToast();
  const goal = state.goal;
  const achieved = goal.status === "achieved";
  const [title, setTitle] = useState(achieved ? "" : goal.title);
  const [target, setTarget] = useState(achieved ? "" : fmt(goal.targetPoints));
  const [wonPer, setWonPer] = useState(String(goal.wonPerPoint));
  const [start, setStart] = useState(fmt(goal.startPoints));

  const save = () => {
    const t = parsePoints(target);
    const s = parsePoints(start);
    const w = Number(wonPer.replace(/,/g, ""));
    if (t === null || t <= 0 || !Number.isFinite(w) || w <= 0 || (!achieved && s === null)) {
      toast("숫자를 확인해 주세요.", "error");
      return;
    }
    if (achieved) show(startNewGoal({ title, targetPoints: t, wonPerPoint: w }));
    else show(editGoal({ title, targetPoints: t, wonPerPoint: w, startPoints: s! }));
  };

  return (
    <div className="flex flex-col gap-4">
      <section className={`card p-5 ${achieved ? "holo-border" : ""}`}>
        <p className="text-sm font-semibold text-muted">지금 목표 {achieved ? "· 달성!" : ""}</p>
        <p className="text-[20px] font-extrabold">{goal.title}</p>
        <p className="num text-muted">
          {fmt(totalPoints(state))} / {fmt(goal.targetPoints)}점 · {won(goal, goal.targetPoints)}
        </p>
      </section>

      <section className="card p-5">
        <h3 className="text-[17px] font-bold">{achieved ? "새 목표 정하기" : "목표 수정"}</h3>
        {achieved && <p className="text-[13px] text-muted">목표보다 더 모은 점수는 새 목표로 넘어가요.</p>}
        <div className="mt-3 flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-[14px] font-semibold">
            목표 이름
            <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 킥보드" />
          </label>
          <label className="flex flex-col gap-1 text-[14px] font-semibold">
            목표 점수
            <input className={`${input} num`} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="35" />
          </label>
          <label className="flex flex-col gap-1 text-[14px] font-semibold">
            1점당 금액 (원)
            <input className={`${input} num`} inputMode="numeric" value={wonPer} onChange={(e) => setWonPer(e.target.value)} />
          </label>
          {!achieved && (
            <label className="flex flex-col gap-1 text-[14px] font-semibold">
              시작 점수 (앱 쓰기 전에 모은 점수)
              <input className={`${input} num`} inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} />
            </label>
          )}
          <button type="button" onClick={save} className={`h-12 rounded-xl font-bold ${achieved ? "holo text-navy" : "bg-navy text-white"}`}>
            {achieved ? "새 목표 시작" : "저장"}
          </button>
        </div>
      </section>

      {state.pastGoals.length > 0 && (
        <section className="card p-5">
          <h3 className="text-[15px] font-bold text-muted">지난 목표</h3>
          <ul className="mt-2 divide-y divide-chrome/60">
            {state.pastGoals.map((g) => (
              <li key={g.id} className="flex justify-between py-2 text-[14px]">
                <span className="font-semibold">{g.title}</span>
                <span className="text-muted">
                  {fmt(g.targetPoints)}점 · {g.achievedAt ? formatDateLabel(g.achievedAt.slice(0, 10)) : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ActivityRow({ a }: { a: Activity }) {
  const { saveActivity } = useStore();
  const show = useResultToast();
  const toast = useToast();
  const [name, setName] = useState(a.name);
  const [criteria, setCriteria] = useState(a.criteria);
  const [pts, setPts] = useState(fmt(a.points));
  const dirty = name !== a.name || criteria !== a.criteria || pts !== fmt(a.points);

  return (
    <li className={`rounded-2xl border border-chrome p-3 ${a.active ? "" : "opacity-50"}`}>
      <div className="grid grid-cols-[1fr_1fr_72px] gap-2">
        <input className={input} value={name} onChange={(e) => setName(e.target.value)} aria-label="활동 이름" />
        <input className={input} value={criteria} onChange={(e) => setCriteria(e.target.value)} aria-label="기준" />
        {a.kind === "point" ? (
          <input className={`${input} num text-center`} value={pts} onChange={(e) => setPts(e.target.value)} aria-label="점수" inputMode="decimal" />
        ) : (
          <span className="flex items-center justify-center text-[13px] text-muted">필수</span>
        )}
      </div>
      {a.kind === "mandatory" && (
        <div className="mt-2 flex items-center gap-1">
          <span className="mr-1 text-[12px] font-semibold text-muted">요일</span>
          {WEEKDAYS.map((w, i) => {
            const on = !a.days || a.days.length === 0 || a.days.includes(i);
            return (
              <button
                key={w}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  const cur = a.days && a.days.length > 0 ? a.days : [0, 1, 2, 3, 4, 5, 6];
                  const next = on ? cur.filter((d) => d !== i) : [...cur, i].sort();
                  if (next.length === 0) return toast("요일을 하루 이상 골라 주세요.", "error");
                  show(saveActivity({ ...a, days: next.length === 7 ? undefined : next }));
                }}
                className={`h-8 w-8 rounded-lg text-[12px] font-bold ${on ? "bg-navy text-white" : "bg-[#EEF1F5] text-chrome-dark"}`}
              >
                {w}
              </button>
            );
          })}
        </div>
      )}
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="h-9 rounded-lg px-3 text-[13px] font-bold text-muted" onClick={() => show(saveActivity({ ...a, active: !a.active }))}>
          {a.active ? "숨기기" : "다시 보이기"}
        </button>
        {dirty && (
          <button
            type="button"
            className="h-9 rounded-lg bg-navy px-3 text-[13px] font-bold text-white"
            onClick={() => {
              const p = a.kind === "point" ? parsePoints(pts) : 0;
              if (p === null) {
                toast("점수는 0.1 단위로 입력해 주세요.", "error");
                return;
              }
              show(saveActivity({ ...a, name: name.trim(), criteria: criteria.trim(), points: p }));
            }}
          >
            저장
          </button>
        )}
      </div>
    </li>
  );
}

function SettingsTab() {
  const { state, saveActivity, setDailyCap, changePin, resetAll, lock, isFamilyMode, userEmail, signOut } = useStore();
  const show = useResultToast();
  const toast = useToast();
  const [cap, setCap] = useState(fmt(state.settings.dailyCap));
  const [pin, setPin] = useState("");

  const addActivity = (kind: Activity["kind"]) => {
    const order = Math.max(0, ...state.activities.filter((a) => a.kind === kind).map((a) => a.order)) + 1;
    saveActivity({ id: uid(), name: kind === "point" ? "새 활동" : "새 필수 숙제", criteria: kind === "point" ? "기준" : "필수", points: kind === "point" ? 10 : 0, kind, order, active: true });
  };

  const points = state.activities.filter((a) => a.kind === "point").sort((a, b) => a.order - b.order);
  const mandatory = state.activities.filter((a) => a.kind === "mandatory").sort((a, b) => a.order - b.order);

  return (
    <div className="flex flex-col gap-4">
      <section className="card p-5">
        <h3 className="text-[17px] font-bold">포인트 활동</h3>
        <p className="text-[13px] text-muted">이름 · 기준 · 점수</p>
        <ul className="mt-3 flex flex-col gap-2">
          {points.map((a) => (
            <ActivityRow key={a.id} a={a} />
          ))}
        </ul>
        <button type="button" onClick={() => addActivity("point")} className="mt-2 flex h-11 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-chrome-dark font-bold text-muted">
          <Plus size={16} /> 활동 추가
        </button>
      </section>

      <section className="card p-5">
        <h3 className="text-[17px] font-bold">필수 숙제</h3>
        <ul className="mt-3 flex flex-col gap-2">
          {mandatory.map((a) => (
            <ActivityRow key={a.id} a={a} />
          ))}
        </ul>
        <button type="button" onClick={() => addActivity("mandatory")} className="mt-2 flex h-11 w-full items-center justify-center gap-1 rounded-xl border border-dashed border-chrome-dark font-bold text-muted">
          <Plus size={16} /> 필수 숙제 추가
        </button>
      </section>

      <section className="card p-5">
        <h3 className="text-[17px] font-bold">하루 최대 점수</h3>
        <div className="mt-3 flex gap-2">
          <input className={`${input} num`} inputMode="decimal" value={cap} onChange={(e) => setCap(e.target.value)} />
          <button
            type="button"
            className="h-12 shrink-0 rounded-xl bg-navy px-4 font-bold text-white"
            onClick={() => {
              const c = parsePoints(cap);
              if (c === null || c <= 0) return toast("점수를 확인해 주세요.", "error");
              setDailyCap(c);
              toast("저장했어요.");
            }}
          >
            저장
          </button>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="text-[17px] font-bold">PIN 바꾸기</h3>
        <div className="mt-3 flex gap-2">
          <input className={`${input} num`} inputMode="numeric" type="password" maxLength={4} placeholder="새 PIN 4자리" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))} />
          <button
            type="button"
            className="h-12 shrink-0 rounded-xl bg-navy px-4 font-bold text-white"
            onClick={async () => {
              const r = await changePin(pin);
              if (r.ok) setPin("");
              show(r);
            }}
          >
            바꾸기
          </button>
        </div>
      </section>

      <section className="card p-5">
        <h3 className="text-[17px] font-bold">이 기기 알림</h3>
        <PushSettings />
      </section>

      <section className="card flex flex-col gap-2 p-5">
        <button type="button" onClick={lock} className="h-12 rounded-xl border border-chrome bg-white font-bold">
          부모님 모드 잠그기
        </button>
        {isFamilyMode && (
          <button
            type="button"
            onClick={() => {
              if (window.confirm("이 기기에서 가족 계정 로그아웃할까요? 기록은 서버에 그대로 남아요.")) void signOut();
            }}
            className="h-12 rounded-xl border border-chrome bg-white font-bold text-muted"
          >
            이 기기 로그아웃{userEmail ? ` (${userEmail})` : ""}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (window.confirm(`${isFamilyMode ? "모든 기기의" : "이 기기의"} 모든 기록을 지우고 처음(13점)부터 다시 시작할까요? 되돌릴 수 없어요.`)) {
              resetAll();
              toast("처음 상태로 되돌렸어요.", "info");
            }
          }}
          className="h-12 rounded-xl font-bold text-danger"
        >
          모든 기록 지우기
        </button>
      </section>
    </div>
  );
}

export default function ParentView() {
  const { unlocked, state } = useStore();
  // 이 화면은 브라우저에서만 그려지므로 주소의 ?tab= 을 바로 읽는다
  const [tab, setTab] = useState<Tab>(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    return TABS.some((x) => x.id === t) ? (t as Tab) : "approve";
  });
  const pending = state.requests.filter((r) => r.status === "pending").length;

  if (!unlocked) return <PinGate />;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white p-1 ring-1 ring-chrome">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`relative h-11 rounded-xl text-[14px] font-bold ${tab === t.id ? "bg-navy text-white" : "text-muted"}`}
          >
            {t.label}
            {t.id === "approve" && pending > 0 && (
              <span className="ml-1 rounded-full bg-wait px-1.5 text-[11px] text-navy">{pending}</span>
            )}
          </button>
        ))}
      </div>
      {tab === "approve" && <ApproveTab />}
      {tab === "points" && <PointsTab />}
      {tab === "goal" && <GoalTab key={state.goal.id + state.goal.status} />}
      {tab === "settings" && <SettingsTab />}
    </div>
  );
}
