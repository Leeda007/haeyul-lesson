import type { Activity, AppState, Goal } from "./types";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const DEFAULT_ACTIVITIES: Activity[] = [
  { id: "ar-epoly", name: "AR + 이폴리", criteria: "AR 1권 + 이폴리 진도", points: 10, kind: "point", order: 1, active: true },
  { id: "gaenyeom", name: "개념쎈", criteria: "4장", points: 10, kind: "point", order: 2, active: true },
  { id: "choisangwi", name: "최상위 수학", criteria: "3장", points: 10, kind: "point", order: 3, active: true },
  { id: "dokhae", name: "독해·사회·과학 문제집", criteria: "4장", points: 10, kind: "point", order: 4, active: true },
  { id: "reading", name: "독서", criteria: "책 1권 + 독서통장", points: 10, kind: "point", order: 5, active: true },
  { id: "writing-hw", name: "폴리 쓰기 숙제", criteria: "필수", points: 0, kind: "mandatory", order: 1, active: true },
  { id: "diary", name: "일기", criteria: "필수", points: 0, kind: "mandatory", order: 2, active: true },
];

export function makeFirstGoal(): Goal {
  return {
    id: uid(),
    title: "킥보드",
    targetPoints: 350,
    wonPerPoint: 10000,
    startPoints: 130,
    status: "active",
    createdAt: new Date().toISOString(),
  };
}

export function makeInitialState(): AppState {
  return {
    version: 1,
    goal: makeFirstGoal(),
    pastGoals: [],
    activities: DEFAULT_ACTIVITIES,
    requests: [],
    logs: [],
    homework: {},
    warnings: [],
    settings: { dailyCap: 50, pinHash: null, sound: true },
  };
}
