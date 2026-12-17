// 점수는 모두 "0.1점 = 1" 인 정수로 저장한다. (1점 → 10)

export type DateKey = string; // "YYYY-MM-DD" (한국 시간 기준)

export type ActivityKind = "point" | "mandatory";

export interface Activity {
  id: string;
  name: string;
  criteria: string; // 기준 설명 (예: "4장")
  points: number; // 0.1점 단위 정수
  kind: ActivityKind;
  order: number;
  active: boolean;
  /** 필수 숙제 주기 (없으면 매일). 주 1회 숙제는 "오늘 필수 미션 완료" 판단에서 빠진다 */
  frequency?: "daily" | "weekly";
  /** 이 요일에만 나온다 (0=일 … 6=토). 없으면 매일 */
  days?: number[];
}

export type GoalStatus = "active" | "achieved";

export interface Goal {
  id: string;
  title: string;
  targetPoints: number; // 0.1점 단위
  wonPerPoint: number; // 1점당 금액(원)
  startPoints: number; // 시작 점수 (0.1점 단위)
  status: GoalStatus;
  createdAt: string;
  achievedAt?: string;
}

export type RequestStatus = "pending" | "approved" | "rejected";

export interface PointRequest {
  id: string;
  activityId: string;
  activityName: string;
  points: number; // 요청 당시 활동 점수
  date: DateKey;
  status: RequestStatus;
  requestedAt: string;
  decidedAt?: string;
  awardedPoints?: number; // 실제 적립 점수 (한도 때문에 줄어들 수 있음)
  rejectReason?: string;
}

export type LogType = "earn" | "special" | "penalty";

export interface PointLog {
  id: string;
  goalId: string;
  date: DateKey;
  type: LogType;
  points: number; // 적립은 +, 벌점은 −
  title: string;
  reason?: string;
  requestId?: string;
  createdAt: string;
}

export interface Warning {
  id: string;
  date: DateKey;
  reason: string;
  createdAt: string;
}

export interface Settings {
  dailyCap: number; // 0.1점 단위 (기본 50 = 5점)
  pinHash: string | null;
  sound: boolean;
}

export interface AppState {
  version: 1;
  goal: Goal;
  pastGoals: Goal[];
  activities: Activity[];
  requests: PointRequest[];
  logs: PointLog[];
  homework: Record<DateKey, string[]>; // 날짜별 완료한 필수 숙제 id
  warnings: Warning[];
  settings: Settings;
  celebrationSeenFor?: string; // 축하 화면을 본 목표 id
}
