import type { Activity, AppState, DateKey } from "./types";
import { weekdayOf } from "./date";

/** 그날 해야 하는 필수 숙제 (요일이 정해진 숙제는 그 요일에만) */
export function homeworkFor(state: AppState, date: DateKey): Activity[] {
  const wd = weekdayOf(date);
  return state.activities
    .filter((a) => a.kind === "mandatory" && a.active && (!a.days || a.days.length === 0 || a.days.includes(wd)))
    .sort((a, b) => a.order - b.order);
}

/** "그날 필수 숙제 완료" 판단에 쓰는 숙제 (주 1회 숙제는 제외) */
export function requiredOn(state: AppState, date: DateKey): Activity[] {
  return homeworkFor(state, date).filter((a) => a.frequency !== "weekly");
}

export function homeworkDone(state: AppState, date: DateKey): boolean {
  const req = requiredOn(state, date);
  const done = state.homework[date] ?? [];
  return req.length > 0 && req.every((a) => done.includes(a.id));
}
