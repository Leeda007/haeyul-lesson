import type { AppState, DateKey, Goal, PointLog } from "./types";

/** 0.1점 단위 정수 → "1.5" */
export function fmt(tenths: number): string {
  const sign = tenths < 0 ? "-" : "";
  const abs = Math.abs(tenths);
  const whole = Math.floor(abs / 10);
  const dec = abs % 10;
  return dec === 0 ? `${sign}${whole}` : `${sign}${whole}.${dec}`;
}

/** "+1.5" / "-0.5" */
export function fmtSigned(tenths: number): string {
  return tenths > 0 ? `+${fmt(tenths)}` : fmt(tenths);
}

/** "1.5" 같은 입력 → 15. 잘못된 입력이면 null */
export function parsePoints(input: string): number | null {
  const s = input.trim();
  if (!/^\d+(\.\d)?$/.test(s)) return null;
  const [w, d = "0"] = s.split(".");
  return Number(w) * 10 + Number(d);
}

export function won(goal: Goal, tenths: number): string {
  const value = Math.round((tenths * goal.wonPerPoint) / 10);
  return `${value.toLocaleString("ko-KR")}원`;
}

export function goalLogs(state: AppState, goalId = state.goal.id): PointLog[] {
  return state.logs.filter((l) => l.goalId === goalId);
}

/** 현재 목표의 총점 */
export function totalPoints(state: AppState): number {
  return (
    state.goal.startPoints +
    goalLogs(state).reduce((sum, l) => sum + l.points, 0)
  );
}

/** 그날 받은 적립 점수 (공부 + 특별, 벌점 제외) — 모든 목표 합산 */
export function earnedOn(state: AppState, date: DateKey): number {
  return state.logs
    .filter((l) => l.date === date && l.type !== "penalty")
    .reduce((sum, l) => sum + l.points, 0);
}

export function penaltyOn(state: AppState, date: DateKey): number {
  return state.logs
    .filter((l) => l.date === date && l.type === "penalty")
    .reduce((sum, l) => sum + l.points, 0);
}

/** 그날 더 받을 수 있는 점수 */
export function remainingCap(state: AppState, date: DateKey): number {
  return Math.max(0, state.settings.dailyCap - earnedOn(state, date));
}

/** 한도 안에서 실제로 들어갈 점수 */
export function cappedAward(state: AppState, date: DateKey, points: number) {
  return Math.min(points, remainingCap(state, date));
}

/** 0점 아래로 내려가지 않도록 실제로 깎일 점수 (양수) */
export function cappedPenalty(state: AppState, points: number) {
  return Math.min(points, Math.max(0, totalPoints(state)));
}

export function progress(state: AppState): number {
  const t = state.goal.targetPoints;
  if (t <= 0) return 1;
  return Math.min(1, Math.max(0, totalPoints(state) / t));
}
