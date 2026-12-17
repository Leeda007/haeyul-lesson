import type { DateKey } from "./types";

const TZ = "Asia/Seoul";

/** 한국 시간 기준 날짜 키 (YYYY-MM-DD) */
export function toDateKey(d: Date = new Date()): DateKey {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
  return parts; // en-CA 형식은 YYYY-MM-DD
}

export function todayKey(): DateKey {
  return toDateKey(new Date());
}

export function parseKey(key: DateKey): { y: number; m: number; d: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { y, m, d };
}

export function makeKey(y: number, m: number, d: number): DateKey {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function weekdayOf(key: DateKey): number {
  const { y, m, d } = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** "12월 17일 (목)" */
export function formatDateLabel(key: DateKey): string {
  const { m, d } = parseKey(key);
  return `${m}월 ${d}일 (${WEEKDAYS[weekdayOf(key)]})`;
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export { WEEKDAYS };
