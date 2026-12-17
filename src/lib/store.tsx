"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Activity, AppState, Goal, PointLog } from "./types";
import { makeInitialState, uid } from "./defaults";
import { todayKey } from "./date";
import {
  cappedAward,
  cappedPenalty,
  fmt,
  remainingCap,
  totalPoints,
} from "./points";

const STORAGE_KEY = "haeyul-homework-calendar:v1";
const UNLOCK_KEY = "haeyul-homework-calendar:unlock";
export const LOCK_AFTER_MS = 5 * 60 * 1000;

export type Result = { ok: true; message: string } | { ok: false; message: string };

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed.version === 1) return parsed;
    }
  } catch {
    // 저장된 값이 깨졌으면 새로 시작
  }
  return makeInitialState();
}

async function hashPin(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`haeyul-hc:${pin}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** 목표 점수에 도달했으면 달성 처리 */
function checkAchievement(s: AppState) {
  if (s.goal.status === "active" && totalPoints(s) >= s.goal.targetPoints) {
    s.goal.status = "achieved";
    s.goal.achievedAt = new Date().toISOString();
  }
}

function pushLog(s: AppState, log: Omit<PointLog, "id" | "goalId" | "createdAt">) {
  s.logs.push({
    ...log,
    id: uid(),
    goalId: s.goal.id,
    createdAt: new Date().toISOString(),
  });
}

function useStoreValue() {
  const [state, setState] = useState<AppState | null>(null);
  const ref = useRef<AppState | null>(null);
  const [unlocked, setUnlocked] = useState(false);

  // localStorage는 브라우저에만 있으므로, 서버 렌더와 맞추기 위해 마운트 후에 불러온다
  useEffect(() => {
    const s = load();
    ref.current = s;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(s);
    const until = Number(sessionStorage.getItem(UNLOCK_KEY) ?? 0);
    if (until > Date.now()) setUnlocked(true);
  }, []);

  // 다른 탭에서 바꾼 내용 반영
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const s = load();
        ref.current = s;
        setState(s);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  /** 상태를 복사해 바꾸고 저장한다 */
  const mutate = useCallback(<R,>(fn: (draft: AppState) => R): R => {
    const draft = structuredClone(ref.current ?? load());
    const result = fn(draft);
    ref.current = draft;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    setState(draft);
    return result;
  }, []);

  // ---- 부모님 잠금 ----
  const touchUnlock = useCallback(() => {
    sessionStorage.setItem(UNLOCK_KEY, String(Date.now() + LOCK_AFTER_MS));
  }, []);

  const lock = useCallback(() => {
    sessionStorage.removeItem(UNLOCK_KEY);
    setUnlocked(false);
  }, []);

  useEffect(() => {
    if (!unlocked) return;
    touchUnlock();
    const events = ["pointerdown", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, touchUnlock, { passive: true }));
    const timer = setInterval(() => {
      const until = Number(sessionStorage.getItem(UNLOCK_KEY) ?? 0);
      if (until <= Date.now()) lock();
    }, 5000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, touchUnlock));
      clearInterval(timer);
    };
  }, [unlocked, touchUnlock, lock]);

  const hasPin = !!state?.settings.pinHash;

  const unlock = useCallback(
    async (pin: string): Promise<Result> => {
      const s = ref.current;
      if (!s) return { ok: false, message: "잠시 후 다시 시도해 주세요." };
      if (!/^\d{4}$/.test(pin)) return { ok: false, message: "숫자 4자리를 입력해 주세요." };
      const h = await hashPin(pin);
      if (!s.settings.pinHash) {
        mutate((d) => {
          d.settings.pinHash = h;
        });
      } else if (s.settings.pinHash !== h) {
        return { ok: false, message: "PIN이 맞지 않아요." };
      }
      setUnlocked(true);
      return { ok: true, message: "부모님 모드가 열렸어요." };
    },
    [mutate],
  );

  const changePin = useCallback(
    async (pin: string): Promise<Result> => {
      if (!/^\d{4}$/.test(pin)) return { ok: false, message: "숫자 4자리를 입력해 주세요." };
      const h = await hashPin(pin);
      mutate((d) => {
        d.settings.pinHash = h;
      });
      return { ok: true, message: "PIN을 바꿨어요." };
    },
    [mutate],
  );

  // ---- 해율이 ----
  const requestActivity = useCallback(
    (activityId: string): Result =>
      mutate((d) => {
        const a = d.activities.find((x) => x.id === activityId);
        if (!a || !a.active || a.kind !== "point") {
          return { ok: false, message: "요청할 수 없는 활동이에요." };
        }
        const today = todayKey();
        if (remainingCap(d, today) <= 0) {
          return { ok: false, message: "오늘은 이미 5점을 다 모았어요!" };
        }
        d.requests.push({
          id: uid(),
          activityId: a.id,
          activityName: a.name,
          points: a.points,
          date: today,
          status: "pending",
          requestedAt: new Date().toISOString(),
        });
        return { ok: true, message: `'${a.name}' 승인 요청을 보냈어요.` };
      }),
    [mutate],
  );

  const cancelRequest = useCallback(
    (requestId: string) =>
      mutate((d) => {
        d.requests = d.requests.filter(
          (r) => !(r.id === requestId && r.status === "pending"),
        );
      }),
    [mutate],
  );

  const toggleHomework = useCallback(
    (activityId: string, date = todayKey()) =>
      mutate((d) => {
        const done = new Set(d.homework[date] ?? []);
        if (done.has(activityId)) done.delete(activityId);
        else done.add(activityId);
        d.homework[date] = [...done];
      }),
    [mutate],
  );

  // ---- 부모님 ----
  const approve = useCallback(
    (requestId: string): Result =>
      mutate((d) => {
        const r = d.requests.find((x) => x.id === requestId);
        if (!r || r.status !== "pending") return { ok: false, message: "이미 처리된 요청이에요." };
        const award = cappedAward(d, r.date, r.points);
        r.status = "approved";
        r.decidedAt = new Date().toISOString();
        r.awardedPoints = award;
        if (award > 0) {
          pushLog(d, {
            date: r.date,
            type: "earn",
            points: award,
            title: r.activityName,
            requestId: r.id,
          });
          checkAchievement(d);
        }
        if (award === 0) return { ok: true, message: "하루 한도를 다 채워서 0점으로 승인했어요." };
        if (award < r.points) return { ok: true, message: `한도 때문에 ${fmt(award)}점만 적립했어요.` };
        return { ok: true, message: `+${fmt(award)}점 적립!` };
      }),
    [mutate],
  );

  const reject = useCallback(
    (requestId: string, reason: string): Result =>
      mutate((d) => {
        const r = d.requests.find((x) => x.id === requestId);
        if (!r || r.status !== "pending") return { ok: false, message: "이미 처리된 요청이에요." };
        r.status = "rejected";
        r.decidedAt = new Date().toISOString();
        r.rejectReason = reason.trim() || undefined;
        return { ok: true, message: "거절했어요." };
      }),
    [mutate],
  );

  const giveSpecial = useCallback(
    (points: number, reason: string): Result =>
      mutate((d) => {
        if (points <= 0) return { ok: false, message: "0.1점 이상 입력해 주세요." };
        if (!reason.trim()) return { ok: false, message: "이유를 적어 주세요." };
        const today = todayKey();
        const award = cappedAward(d, today, points);
        if (award <= 0) return { ok: false, message: "오늘은 이미 5점을 다 받았어요." };
        pushLog(d, { date: today, type: "special", points: award, title: "특별 점수", reason: reason.trim() });
        checkAchievement(d);
        return award < points
          ? { ok: true, message: `한도 때문에 ${fmt(award)}점만 적립했어요.` }
          : { ok: true, message: `특별 점수 +${fmt(award)}점!` };
      }),
    [mutate],
  );

  const givePenalty = useCallback(
    (points: number, reason: string): Result =>
      mutate((d) => {
        if (points <= 0) return { ok: false, message: "0.1점 이상 입력해 주세요." };
        if (!reason.trim()) return { ok: false, message: "벌점 이유를 꼭 적어 주세요." };
        const applied = cappedPenalty(d, points);
        pushLog(d, { date: todayKey(), type: "penalty", points: -applied, title: "벌점", reason: reason.trim() });
        return applied < points
          ? { ok: true, message: `0점 아래로는 내려가지 않아서 ${fmt(applied)}점만 깎았어요.` }
          : { ok: true, message: `벌점 -${fmt(applied)}점을 기록했어요.` };
      }),
    [mutate],
  );

  const addWarning = useCallback(
    (reason: string): Result =>
      mutate((d) => {
        if (!reason.trim()) return { ok: false, message: "경고 이유를 적어 주세요." };
        d.warnings.push({ id: uid(), date: todayKey(), reason: reason.trim(), createdAt: new Date().toISOString() });
        return { ok: true, message: "경고를 기록했어요." };
      }),
    [mutate],
  );

  const startNewGoal = useCallback(
    (g: Pick<Goal, "title" | "targetPoints" | "wonPerPoint">): Result =>
      mutate((d) => {
        if (!g.title.trim()) return { ok: false, message: "목표 이름을 적어 주세요." };
        if (g.targetPoints <= 0) return { ok: false, message: "목표 점수를 확인해 주세요." };
        const extra = Math.max(0, totalPoints(d) - d.goal.targetPoints);
        d.pastGoals.push(d.goal);
        d.goal = {
          id: uid(),
          title: g.title.trim(),
          targetPoints: g.targetPoints,
          wonPerPoint: g.wonPerPoint,
          startPoints: extra,
          status: "active",
          createdAt: new Date().toISOString(),
        };
        return { ok: true, message: `새 목표 '${d.goal.title}'를 시작해요!` };
      }),
    [mutate],
  );

  const editGoal = useCallback(
    (g: Pick<Goal, "title" | "targetPoints" | "wonPerPoint" | "startPoints">): Result =>
      mutate((d) => {
        if (!g.title.trim()) return { ok: false, message: "목표 이름을 적어 주세요." };
        if (g.targetPoints <= 0) return { ok: false, message: "목표 점수를 확인해 주세요." };
        Object.assign(d.goal, { ...g, title: g.title.trim() });
        if (d.goal.status === "achieved" && totalPoints(d) < d.goal.targetPoints) {
          d.goal.status = "active";
          d.goal.achievedAt = undefined;
        }
        checkAchievement(d);
        return { ok: true, message: "목표를 저장했어요." };
      }),
    [mutate],
  );

  const markCelebrationSeen = useCallback(
    () =>
      mutate((d) => {
        d.celebrationSeenFor = d.goal.id;
      }),
    [mutate],
  );

  const saveActivity = useCallback(
    (a: Activity): Result =>
      mutate((d) => {
        if (!a.name.trim()) return { ok: false, message: "활동 이름을 적어 주세요." };
        const i = d.activities.findIndex((x) => x.id === a.id);
        if (i >= 0) d.activities[i] = a;
        else d.activities.push(a);
        return { ok: true, message: "활동을 저장했어요." };
      }),
    [mutate],
  );

  const setSound = useCallback(
    (on: boolean) =>
      mutate((d) => {
        d.settings.sound = on;
      }),
    [mutate],
  );

  const setDailyCap = useCallback(
    (cap: number) =>
      mutate((d) => {
        d.settings.dailyCap = cap;
      }),
    [mutate],
  );

  const resetAll = useCallback(() => {
    mutate((d) => {
      const fresh = makeInitialState();
      fresh.settings.pinHash = d.settings.pinHash;
      Object.assign(d, fresh);
    });
  }, [mutate]);

  return {
    state,
    unlocked,
    hasPin,
    unlock,
    lock,
    changePin,
    requestActivity,
    cancelRequest,
    toggleHomework,
    approve,
    reject,
    giveSpecial,
    givePenalty,
    addWarning,
    startNewGoal,
    editGoal,
    markCelebrationSeen,
    saveActivity,
    setSound,
    setDailyCap,
    resetAll,
  };
}

type Store = ReturnType<typeof useStoreValue>;
type ReadyStore = Omit<Store, "state"> & { state: AppState };

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** state가 준비된 뒤에만 쓰는 훅 (AppShell이 로딩 중엔 화면을 그리지 않음) */
export function useStore(): ReadyStore {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("StoreProvider가 필요해요");
  return ctx as ReadyStore;
}

export function useStoreLoading(): boolean {
  const ctx = useContext(StoreContext);
  return !ctx?.state;
}
