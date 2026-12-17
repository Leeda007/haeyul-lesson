import type { Activity, AppState, Goal } from "./types";

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export const DEFAULT_ACTIVITIES: Activity[] = [
  { id: "ar-epoly", name: "AR + e-Poly", criteria: "AR 1권 + e-Poly 진도", points: 10, kind: "point", order: 1, active: true },
  { id: "gaenyeom", name: "개념쎈 수학", criteria: "4장", points: 10, kind: "point", order: 2, active: true },
  { id: "choisangwi", name: "최상위 수학", criteria: "3장", points: 10, kind: "point", order: 3, active: true },
  { id: "dokhae", name: "독해·사회·과학 문제집", criteria: "4장", points: 10, kind: "point", order: 4, active: true },
  { id: "reading", name: "독서", criteria: "책 1권 + 독서 통장", points: 10, kind: "point", order: 5, active: true },
  { id: "writing-hw", name: "Poly 쓰기 숙제", criteria: "화·목", points: 0, kind: "mandatory", order: 1, active: true, days: [2, 4] },
  { id: "diary", name: "일기", criteria: "주 1회", points: 0, kind: "mandatory", order: 2, active: true, frequency: "weekly" },
];

/** 예전 기본 이름으로 저장된 기록을 새 이름으로 바꾼다 (부모님이 직접 바꾼 이름은 그대로 둔다) */
const RENAMES: Record<string, { from: Partial<Activity>; to: Partial<Activity> }> = {
  "ar-epoly": { from: { name: "AR + 이폴리", criteria: "AR 1권 + 이폴리 진도" }, to: { name: "AR + e-Poly", criteria: "AR 1권 + e-Poly 진도" } },
  gaenyeom: { from: { name: "개념쎈" }, to: { name: "개념쎈 수학" } },
  reading: { from: { criteria: "책 1권 + 독서통장" }, to: { criteria: "책 1권 + 독서 통장" } },
  "writing-hw": { from: { name: "폴리 쓰기 숙제" }, to: { name: "Poly 쓰기 숙제" } },
  diary: { from: { criteria: "필수" }, to: { criteria: "주 1회", frequency: "weekly" } },
};

export function migrateState(s: AppState): AppState {
  for (const a of s.activities) {
    const r = RENAMES[a.id];
    if (!r) continue;
    for (const [k, v] of Object.entries(r.from) as [keyof Activity, unknown][]) {
      if (a[k] === v) Object.assign(a, { [k]: r.to[k] });
    }
    if (a.id === "diary" && a.criteria === "주 1회" && !a.frequency) a.frequency = "weekly";
    if (a.id === "writing-hw" && (a.criteria === "매일" || a.criteria === "필수") && !a.days) {
      a.criteria = "화·목";
      a.days = [2, 4];
    }
  }
  for (const req of s.requests) {
    if (req.activityName === "AR + 이폴리") req.activityName = "AR + e-Poly";
    if (req.activityName === "개념쎈") req.activityName = "개념쎈 수학";
  }
  for (const l of s.logs) {
    if (l.title === "AR + 이폴리") l.title = "AR + e-Poly";
    if (l.title === "개념쎈") l.title = "개념쎈 수학";
  }
  return s;
}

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
