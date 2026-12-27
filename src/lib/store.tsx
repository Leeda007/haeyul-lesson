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
import { makeInitialState, migrateState, uid } from "./defaults";
import { todayKey } from "./date";
import { sendPush, syncPush, type PushMessage } from "./push";
import { fetchRow, getSupabase, insertRow, saveRow, TABLE, type RemoteRow } from "./remote";
import {
  cappedAward,
  cappedPenalty,
  earnedOn,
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
      if (parsed.version === 1) return migrateState(parsed);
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

export type AuthStatus = "local" | "checking" | "signed-out" | "signed-in";

function useStoreValue() {
  // Supabase 설정이 있으면 가족 계정으로 로그인해 서버에 저장, 없으면 이 기기에만 저장
  const sb = getSupabase();
  const [state, setState] = useState<AppState | null>(null);
  const ref = useRef<AppState | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [auth, setAuth] = useState<AuthStatus>(sb ? "checking" : "local");
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const userIdRef = useRef<string | null>(null);
  const remote = useRef<RemoteRow | null>(null); // 서버에 저장된 마지막 상태
  const queue = useRef<Promise<void>>(Promise.resolve()); // 저장은 한 번에 하나씩
  const pending = useRef(0); // 아직 서버에 저장 중인 변경 수

  const apply = useCallback((s: AppState | null) => {
    ref.current = s;
    setState(s);
  }, []);

  // localStorage·sessionStorage는 브라우저에만 있으므로 마운트 후에 읽는다
  useEffect(() => {
    const until = Number(sessionStorage.getItem(UNLOCK_KEY) ?? 0);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (until > Date.now()) setUnlocked(true);
    if (!sb) apply(load());
  }, [sb, apply]);

  // (혼자 모드) 다른 탭에서 바꾼 내용 반영
  useEffect(() => {
    if (sb) return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) apply(load());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [sb, apply]);

  // (가족 모드) 로그인 상태 확인
  useEffect(() => {
    if (!sb) return;
    const setUser = (u: { id: string; email?: string } | null | undefined) => {
      userIdRef.current = u?.id ?? null;
      setUserId(u?.id ?? null);
      setUserEmail(u?.email ?? null);
      setAuth(u ? "signed-in" : "signed-out");
    };
    void sb.auth.getSession().then(({ data }) => setUser(data.session?.user));
    const { data } = sb.auth.onAuthStateChange((_event, session) => setUser(session?.user));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  // (가족 모드) 알림을 켠 기기면 등록이 살아 있는지 확인
  useEffect(() => {
    if (!sb || !userId) return;
    const check = () => {
      if (document.visibilityState === "visible") void syncPush(sb);
    };
    check();
    document.addEventListener("visibilitychange", check);
    return () => document.removeEventListener("visibilitychange", check);
  }, [sb, userId]);

  // (가족 모드) 서버에서 기록을 불러오고, 다른 기기에서 바뀌면 바로 다시 불러온다
  useEffect(() => {
    if (!sb || !userId) return;
    let cancelled = false;
    const refresh = async () => {
      const row = (await fetchRow(sb, userId)) ?? (await insertRow(sb, userId, makeInitialState()));
      if (cancelled) return;
      migrateState(row.state);
      if (!remote.current || row.version > remote.current.version) {
        remote.current = row;
        if (pending.current === 0) apply(row.state);
      }
      setSyncError(null);
    };
    const safeRefresh = () =>
      refresh().catch(() => {
        if (!cancelled) setSyncError("서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.");
      });
    void safeRefresh();
    const channel = sb
      .channel(`family-state-${userId}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: TABLE, filter: `owner=eq.${userId}` }, () => {
        void safeRefresh();
      })
      .subscribe();
    // 앱으로 다시 돌아오면 최신 기록 확인
    const onVisible = () => {
      if (document.visibilityState === "visible") void safeRefresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void sb.removeChannel(channel);
      remote.current = null;
      apply(null);
    };
  }, [sb, userId, apply]);

  /**
   * 상태를 복사해 바꾸고 저장한다.
   * 화면에는 바로 반영하고(낙관적 업데이트), 가족 모드에서는 서버에 순서대로 저장한다.
   * 다른 기기가 먼저 저장했으면 최신 기록에 같은 변경을 다시 적용해 저장한다.
   */
  const mutate = useCallback(
    <R,>(fn: (draft: AppState) => R): R => {
      const draft = structuredClone(ref.current ?? makeInitialState());
      const result = fn(draft);
      apply(draft);
      if (!sb) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
        return result;
      }
      const owner = userIdRef.current;
      if (!owner) return result;
      pending.current++;
      queue.current = queue.current
        .then(async () => {
          for (let attempt = 0; attempt < 5; attempt++) {
            const base = remote.current ?? (await fetchRow(sb, owner));
            if (!base) throw new Error("기록이 없어요");
            const next = structuredClone(base.state);
            fn(next);
            if (await saveRow(sb, owner, next, base.version)) {
              remote.current = { state: next, version: base.version + 1 };
              setSyncError(null);
              return;
            }
            remote.current = await fetchRow(sb, owner); // 다른 기기가 먼저 저장함 → 최신 기록으로 다시
          }
          throw new Error("저장 충돌");
        })
        .catch(() => {
          setSyncError("저장하지 못했어요. 인터넷 연결을 확인한 뒤 다시 해 주세요.");
        })
        .finally(() => {
          pending.current--;
          if (pending.current === 0 && remote.current) apply(remote.current.state);
        });
      return result;
    },
    [sb, apply],
  );

  /** 가족 기기에 알림 (가족 모드에서만). 한 대에도 못 보냈으면 onFail을 부른다 */
  const notify = useCallback(
    (msg: PushMessage, onFail?: () => void) => {
      if (sb) void sendPush(sb, msg).then((r) => r.sent === 0 && onFail?.());
    },
    [sb],
  );

  /** 목표를 막 이뤘으면 모든 기기에 알림 */
  const notifyGoal = useCallback(
    (wasActive: boolean) => {
      const g = ref.current?.goal;
      if (!wasActive || !g || g.status !== "achieved") return;
      notify({ to: "all", title: "🏁 목표 달성!", body: `${fmt(g.targetPoints)}점 달성! '${g.title}' 목표를 이뤘어요`, url: "/", tag: "goal" });
    },
    [notify],
  );

  const signIn = useCallback(
    async (email: string, password: string): Promise<Result> => {
      if (!sb) return { ok: false, message: "서버 설정이 없어요." };
      const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
      if (error) return { ok: false, message: "이메일 또는 비밀번호가 맞지 않아요." };
      return { ok: true, message: "로그인했어요." };
    },
    [sb],
  );

  const signOut = useCallback(async () => {
    if (!sb) return;
    sessionStorage.removeItem(UNLOCK_KEY);
    setUnlocked(false);
    await sb.auth.signOut();
  }, [sb]);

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
    (activityId: string, onPushFail?: () => void): Result => {
      const requestId = uid();
      const res = mutate((d): Result => {
        const a = d.activities.find((x) => x.id === activityId);
        if (!a || !a.active || a.kind !== "point") {
          return { ok: false, message: "요청할 수 없는 활동이에요." };
        }
        const today = todayKey();
        // 심사 중인 요청이 있으면 또 보내지 않는다 (처리된 뒤에는 다시 할 수 있음)
        if (d.requests.some((r) => r.activityId === a.id && r.date === today && r.status === "pending")) {
          return { ok: false, message: "이미 심사 중이에요. 부모님 확인을 기다려요." };
        }
        if (remainingCap(d, today) <= 0) {
          return { ok: false, message: "오늘은 이미 5점을 다 모았어요!" };
        }
        d.requests.push({
          id: requestId,
          activityId: a.id,
          activityName: a.name,
          points: a.points,
          date: today,
          status: "pending",
          requestedAt: new Date().toISOString(),
        });
        return { ok: true, message: `'${a.name}' 승인 요청을 보냈어요.` };
      });
      const a = ref.current?.activities.find((x) => x.id === activityId);
      if (res.ok && a) {
        notify({
          to: "parent",
          title: "승인 요청이 왔어요",
          body: `해율이가 '${a.name} ${a.criteria}'(${fmt(a.points)}점) 승인을 요청했어요`,
          url: "/parent",
          tag: `request-${requestId}`, // 요청마다 따로 보이게
        }, onPushFail);
      }
      return res;
    },
    [mutate, notify],
  );

  const cancelRequest = useCallback(
    (requestId: string, onPushFail?: () => void): Result => {
      const name = ref.current?.requests.find((x) => x.id === requestId)?.activityName;
      const res = mutate((d): Result => {
        const r = d.requests.find((x) => x.id === requestId);
        if (!r || r.status !== "pending") {
          return { ok: false, message: "부모님이 이미 확인한 요청이라 취소할 수 없어요." };
        }
        d.requests = d.requests.filter((x) => x.id !== requestId);
        return { ok: true, message: `'${r.activityName}' 요청을 취소했어요.` };
      });
      if (res.ok) {
        notify({
          to: "parent",
          title: "요청을 취소했어요",
          body: `해율이가 '${name}' 승인 요청을 취소했어요`,
          url: "/parent",
          tag: `cancel-${requestId}`, // 새 알림으로 떠야 소리가 난다
          replaces: `request-${requestId}`, // 남아 있는 요청 알림은 지운다
        }, onPushFail);
      }
      return res;
    },
    [mutate, notify],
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
    (requestId: string): Result => {
      const wasActive = ref.current?.goal.status === "active";
      const res = mutate((d): Result => {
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
      });
      const s = ref.current;
      const r = s?.requests.find((x) => x.id === requestId);
      if (res.ok && s && r) {
        const award = r.awardedPoints ?? 0;
        const today = `(오늘 ${fmt(earnedOn(s, r.date))}/${fmt(s.settings.dailyCap)}점)`;
        notify({
          to: "child",
          title: award > 0 ? `승인! +${fmt(award)}점` : "승인했어요",
          body: award > 0 ? `${r.activityName} 승인! +${fmt(award)}점 ${today}` : `${r.activityName} 승인 (오늘 한도를 다 채워서 0점) ${today}`,
          url: "/",
          tag: `req-${r.id}`,
        });
        notifyGoal(wasActive);
      }
      return res;
    },
    [mutate, notify, notifyGoal],
  );

  const reject = useCallback(
    (requestId: string, reason: string): Result => {
      const res = mutate((d): Result => {
        const r = d.requests.find((x) => x.id === requestId);
        if (!r || r.status !== "pending") return { ok: false, message: "이미 처리된 요청이에요." };
        r.status = "rejected";
        r.decidedAt = new Date().toISOString();
        r.rejectReason = reason.trim() || undefined;
        return { ok: true, message: "거절했어요." };
      });
      const r = ref.current?.requests.find((x) => x.id === requestId);
      if (res.ok && r) {
        notify({
          to: "child",
          title: "다시 해 볼까요?",
          body: `${r.activityName} 요청이 거절됐어요${r.rejectReason ? `: ${r.rejectReason}` : ""}`,
          url: "/today",
          tag: `req-${r.id}`,
        });
      }
      return res;
    },
    [mutate, notify],
  );

  /**
   * 잘못 처리한 요청 되돌리기.
   * "pending": 승인·거절을 없던 일로 하고 다시 승인 대기로 / "delete": 요청과 그 점수를 완전히 지움
   */
  const undoDecision = useCallback(
    (requestId: string, mode: "pending" | "delete"): Result => {
      let removed = 0;
      let name = "";
      let wasApproved = false;
      const res = mutate((d): Result => {
        const r = d.requests.find((x) => x.id === requestId);
        if (!r) return { ok: false, message: "이미 지워진 요청이에요." };
        name = r.activityName;
        wasApproved = r.status === "approved";
        removed = d.logs.filter((l) => l.requestId === r.id).reduce((sum, l) => sum + l.points, 0);
        d.logs = d.logs.filter((l) => l.requestId !== r.id);
        if (mode === "delete") {
          d.requests = d.requests.filter((x) => x.id !== r.id);
        } else {
          r.status = "pending";
          delete r.decidedAt;
          delete r.awardedPoints;
          delete r.rejectReason;
        }
        // 점수가 목표 아래로 내려가면 목표 달성도 되돌린다
        if (d.goal.status === "achieved" && totalPoints(d) < d.goal.targetPoints) {
          d.goal.status = "active";
          delete d.goal.achievedAt;
        }
        const pts = removed > 0 ? ` (${fmt(removed)}점 뺐어요)` : "";
        return mode === "delete"
          ? { ok: true, message: `'${r.activityName}' 기록을 지웠어요${pts}.` }
          : { ok: true, message: `'${r.activityName}'을 다시 승인 대기로 돌렸어요${pts}.` };
      });
      if (res.ok && wasApproved) {
        notify({
          to: "child",
          title: "승인이 취소됐어요",
          body: `${name} 승인이 취소됐어요${removed > 0 ? ` (−${fmt(removed)}점)` : ""}`,
          url: "/today",
          tag: `req-${requestId}`,
        });
      }
      return res;
    },
    [mutate, notify],
  );

  const giveSpecial = useCallback(
    (points: number, reason: string): Result => {
      const wasActive = ref.current?.goal.status === "active";
      let award = 0;
      const res = mutate((d): Result => {
        if (points <= 0) return { ok: false, message: "0.1점 이상 입력해 주세요." };
        if (!reason.trim()) return { ok: false, message: "이유를 적어 주세요." };
        const today = todayKey();
        award = cappedAward(d, today, points);
        if (award <= 0) return { ok: false, message: "오늘은 이미 5점을 다 받았어요." };
        pushLog(d, { date: today, type: "special", points: award, title: "특별 점수", reason: reason.trim() });
        checkAchievement(d);
        return award < points
          ? { ok: true, message: `한도 때문에 ${fmt(award)}점만 적립했어요.` }
          : { ok: true, message: `특별 점수 +${fmt(award)}점!` };
      });
      if (res.ok) {
        notify({ to: "child", title: `특별 점수 +${fmt(award)}점`, body: reason.trim(), url: "/", tag: "special" });
        notifyGoal(wasActive);
      }
      return res;
    },
    [mutate, notify, notifyGoal],
  );

  const givePenalty = useCallback(
    (points: number, reason: string): Result => {
      let applied = 0;
      const res = mutate((d): Result => {
        if (points <= 0) return { ok: false, message: "0.1점 이상 입력해 주세요." };
        if (!reason.trim()) return { ok: false, message: "벌점 이유를 꼭 적어 주세요." };
        applied = cappedPenalty(d, points);
        pushLog(d, { date: todayKey(), type: "penalty", points: -applied, title: "벌점", reason: reason.trim() });
        return applied < points
          ? { ok: true, message: `0점 아래로는 내려가지 않아서 ${fmt(applied)}점만 깎았어요.` }
          : { ok: true, message: `벌점 -${fmt(applied)}점을 기록했어요.` };
      });
      if (res.ok) {
        notify({ to: "child", title: `벌점 −${fmt(applied)}점`, body: reason.trim(), url: "/history", tag: "penalty" });
      }
      return res;
    },
    [mutate, notify],
  );

  const addWarning = useCallback(
    (reason: string): Result => {
      const res = mutate((d): Result => {
        if (!reason.trim()) return { ok: false, message: "경고 이유를 적어 주세요." };
        d.warnings.push({ id: uid(), date: todayKey(), reason: reason.trim(), createdAt: new Date().toISOString() });
        return { ok: true, message: "경고를 기록했어요." };
      });
      if (res.ok) notify({ to: "child", title: "⚠️ 경고", body: reason.trim(), url: "/history", tag: "warning" });
      return res;
    },
    [mutate, notify],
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
    auth,
    isFamilyMode: !!sb,
    supabase: sb,
    userEmail,
    syncError,
    signIn,
    signOut,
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
    undoDecision,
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

/** 로그인 확인·기록 불러오기 상태 (AppShell에서 씀) */
export function useStoreStatus(): { auth: AuthStatus; ready: boolean } {
  const ctx = useContext(StoreContext);
  return { auth: ctx?.auth ?? "checking", ready: !!ctx?.state };
}

/** 로그인 화면처럼 기록이 없어도 쓰는 곳 */
export function useAuth() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("StoreProvider가 필요해요");
  return { signIn: ctx.signIn };
}
