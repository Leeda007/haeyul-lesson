// 게임 요소: 라이더 레벨, 연속 기록, 체크포인트, 업적
import type { AppState, DateKey } from "./types";
import { earnedOn, totalPoints } from "./points";
import { makeKey, parseKey, todayKey } from "./date";

const XP_PER_LEVEL = 50; // 5점마다 레벨 업 (0.1점 단위)

const RANKS = [
  { from: 1, title: "루키 라이더" },
  { from: 3, title: "스트리트 라이더" },
  { from: 5, title: "프로 라이더" },
  { from: 7, title: "레이싱 에이스" },
  { from: 9, title: "레전드 라이더" },
];

/** 경험치: 지금까지 받은 적립 점수 합 (벌점은 빼지 않아요 — 레벨은 내려가지 않음) */
export function lifetimeXp(state: AppState): number {
  const first = state.pastGoals[0] ?? state.goal;
  const earned = state.logs.filter((l) => l.type !== "penalty").reduce((s, l) => s + l.points, 0);
  return first.startPoints + earned;
}

export function riderLevel(state: AppState) {
  const xp = lifetimeXp(state);
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const into = xp % XP_PER_LEVEL;
  const rank = [...RANKS].reverse().find((r) => level >= r.from)!.title;
  return { level, rank, xp, into, need: XP_PER_LEVEL, ratio: into / XP_PER_LEVEL };
}

function addDays(key: DateKey, delta: number): DateKey {
  const { y, m, d } = parseKey(key);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return makeKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** 지금 이어지고 있는 연속 공부 일수 (오늘 아직 안 했으면 어제까지 센다) */
export function currentStreak(state: AppState): number {
  let day = todayKey();
  if (earnedOn(state, day) <= 0) day = addDays(day, -1);
  let n = 0;
  while (earnedOn(state, day) > 0) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function bestStreak(state: AppState): number {
  const days = [...new Set(state.logs.filter((l) => l.type !== "penalty" && l.points > 0).map((l) => l.date))].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

/** 25%·50%·75%·100% 체크포인트 */
export function checkpoints(state: AppState) {
  const target = state.goal.targetPoints;
  const total = totalPoints(state);
  const marks = [0.25, 0.5, 0.75, 1].map((r) => ({ ratio: r, points: Math.round(target * r), passed: total >= Math.round(target * r) }));
  const next = marks.find((m) => !m.passed) ?? null;
  return { marks, next, toNext: next ? next.points - total : 0 };
}

export type Badge = {
  id: string;
  name: string;
  desc: string;
  icon: "zap" | "flame" | "rocket" | "book" | "calc" | "flag" | "trophy" | "crown";
  unlocked: boolean;
};

export function badges(state: AppState): Badge[] {
  const approved = state.requests.filter((r) => r.status === "approved" && (r.awardedPoints ?? 0) > 0);
  const count = (ids: string[]) => approved.filter((r) => ids.includes(r.activityId)).length;
  const days = [...new Set(state.logs.map((l) => l.date))];
  const fullDay = days.some((d) => earnedOn(state, d) >= state.settings.dailyCap);
  const best = bestStreak(state);
  const total = totalPoints(state);
  const goalsDone = state.pastGoals.length + (state.goal.status === "achieved" ? 1 : 0);

  return [
    { id: "first", name: "첫 클리어", desc: "퀘스트를 처음 클리어", icon: "zap", unlocked: approved.length > 0 },
    { id: "full", name: "풀 부스트", desc: "하루 5점 꽉 채우기", icon: "rocket", unlocked: fullDay },
    { id: "streak3", name: "3일 질주", desc: "3일 연속 공부", icon: "flame", unlocked: best >= 3 },
    { id: "streak7", name: "7일 질주", desc: "7일 연속 공부", icon: "flame", unlocked: best >= 7 },
    { id: "book", name: "독서왕", desc: "책 5권 읽기", icon: "book", unlocked: count(["reading"]) >= 5 },
    { id: "math", name: "수학 마스터", desc: "수학 퀘스트 10번", icon: "calc", unlocked: count(["gaenyeom", "choisangwi"]) >= 10 },
    { id: "half", name: "반환점", desc: "목표의 절반 돌파", icon: "flag", unlocked: goalsDone > 0 || total * 2 >= state.goal.targetPoints },
    { id: "goal", name: "챔피언", desc: "목표 달성", icon: "crown", unlocked: goalsDone > 0 },
  ];
}
