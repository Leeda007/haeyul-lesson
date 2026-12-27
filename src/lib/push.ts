import type { SupabaseClient } from "@supabase/supabase-js";

/** 이 기기가 누구의 기기인지: 부모님 기기는 승인 요청을, 해율이 기기는 승인·벌점 알림을 받는다 */
export type PushRole = "parent" | "child";
export type PushTarget = PushRole | "all";

export const PUSH_TABLE = "push_subscription";
const ROLE_KEY = "haeyul-homework-calendar:pushRole";
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export type PushSupport =
  | "ok"
  | "no-config" // 서버 설정값이 없음
  | "ios-install" // 아이폰: 홈 화면에 추가해야 함
  | "unsupported"; // 이 브라우저는 알림을 못 받음

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function pushSupport(): PushSupport {
  if (!VAPID_PUBLIC_KEY) return "no-config";
  const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  if (isIos() && !isStandalone()) return "ios-install";
  return supported ? "ok" : "unsupported";
}

export function savedRole(): PushRole | null {
  const r = localStorage.getItem(ROLE_KEY);
  return r === "parent" || r === "child" ? r : null;
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

/** 이 기기의 현재 구독 (없으면 null) */
export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!("serviceWorker" in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array): boolean {
  if (!a) return true; // 브라우저가 키를 알려 주지 않으면 그대로 쓴다
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

// 등록 작업은 한 번에 하나씩 (앱을 열 때의 확인과 버튼이 겹치지 않게)
let saving: Promise<unknown> = Promise.resolve();

/**
 * 이 기기의 구독을 서버에 저장한다. 문제가 있으면 이유를 돌려준다.
 * 휴대폰에는 구독이 있는데 서버 목록에 없으면, 죽은 주소라 지워진 것일 수 있어서 새 주소로 다시 구독한다.
 */
function saveSubscription(sb: SupabaseClient, role: PushRole): Promise<string | null> {
  const run = async (): Promise<string | null> => {
    try {
      const reg = await registration();
      const key = urlBase64ToUint8Array(VAPID_PUBLIC_KEY);
      let sub = await reg.pushManager.getSubscription();
      if (sub) {
        const { data, error } = await sb.from(PUSH_TABLE).select("endpoint").eq("endpoint", sub.endpoint);
        if (error) return `기기 목록을 읽지 못했어요: ${error.message}`;
        if (!data.length || !sameKey(sub.options.applicationServerKey, key)) {
          await sub.unsubscribe();
          sub = null;
        }
      }
      sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const json = sub.toJSON();
      const { error } = await sb.from(PUSH_TABLE).upsert(
        { endpoint: sub.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth, role },
        { onConflict: "endpoint" },
      );
      return error ? `알림 등록을 저장하지 못했어요: ${error.message}` : null;
    } catch (e) {
      return `알림 등록에 실패했어요: ${String(e).slice(0, 120)}`;
    }
  };
  const result = saving.then(run);
  saving = result;
  return result;
}

/** 알림을 켠 기기의 등록이 서버에 살아 있는지 확인하고, 아니면 다시 등록한다. 문제가 있으면 이유를 돌려준다 */
export async function syncPush(sb: SupabaseClient): Promise<string | null> {
  const role = savedRole();
  if (!role || pushSupport() !== "ok") return null;
  if (Notification.permission !== "granted") return "휴대폰 설정에서 이 앱의 알림이 꺼져 있어요.";
  return saveSubscription(sb, role);
}

/** 이 기기의 역할로 테스트 알림을 보낸다. 죽은 주소였으면 새로 등록해 한 번 더 보낸다 */
export async function testPush(sb: SupabaseClient, msg: PushMessage): Promise<PushResult> {
  let result: PushResult = { sent: 0 };
  for (let attempt = 0; attempt < 2; attempt++) {
    const error = await syncPush(sb);
    if (error) return { sent: 0, error };
    const own = await currentSubscription();
    result = await sendPush(sb, msg);
    if (!own || !result.removed?.includes(own.endpoint)) return result;
  }
  return result;
}

/** 이 가족 계정에 알림이 켜진 기기 수 (읽지 못하면 null) */
export async function countDevices(sb: SupabaseClient): Promise<Record<PushRole, number> | null> {
  const { data, error } = await sb.from(PUSH_TABLE).select("role");
  if (error || !data) return null;
  return {
    parent: data.filter((d) => d.role === "parent").length,
    child: data.filter((d) => d.role === "child").length,
  };
}

/** 알림 권한을 받고 구독해 서버에 저장한다 */
export async function enablePush(sb: SupabaseClient, role: PushRole): Promise<string | null> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return "알림이 허용되지 않았어요. 휴대폰 설정에서 이 앱의 알림을 켜 주세요.";
  }
  const error = await saveSubscription(sb, role);
  if (error) return error;
  localStorage.setItem(ROLE_KEY, role);
  return null;
}

export async function disablePush(sb: SupabaseClient): Promise<void> {
  const sub = await currentSubscription();
  if (sub) {
    await sb.from(PUSH_TABLE).delete().eq("endpoint", sub.endpoint);
    await sub.unsubscribe();
  }
  localStorage.removeItem(ROLE_KEY);
}

export interface PushMessage {
  to: PushTarget;
  title: string;
  body: string;
  url?: string;
  tag?: string;
  /** 이 이름표로 남아 있는 앞 알림을 지운다 */
  replaces?: string;
}

export interface PushResult {
  sent: number;
  /** 실패했을 때 사람이 읽을 수 있는 이유 */
  error?: string;
  /** 더 이상 없는 주소라 서버 목록에서 지운 기기 */
  removed?: string[];
}

/**
 * 가족 기기에 알림을 보낸다. 실패해도 앱 사용에는 영향이 없다.
 * 부모님/해율이를 정해 보낼 때는 이 기기도 그 역할이면 받고, 모두에게 보낼 때만 이 기기를 뺀다.
 */
export async function sendPush(sb: SupabaseClient, msg: PushMessage): Promise<PushResult> {
  try {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { sent: 0, error: "로그인 정보가 없어요. 다시 로그인해 주세요." };
    const own = msg.to === "all" ? await currentSubscription() : null;
    const res = await fetch("/api/push", {
      method: "POST",
      keepalive: true, // 누르자마자 앱을 닫아도 끝까지 보낸다
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...msg, exclude: own?.endpoint }),
    });
    const out = (await res.json().catch(() => ({}))) as {
      sent?: number;
      devices?: number;
      failures?: string[];
      removed?: string[];
      error?: string;
    };
    if (!res.ok) return { sent: 0, error: `서버 오류 (${res.status}) ${out.error ?? ""}`.trim() };
    if (!out.devices) return { sent: 0, error: "알림을 받을 기기가 등록되어 있지 않아요." };
    if (!out.sent) return { sent: 0, error: `보내기 실패: ${out.failures?.[0] ?? "알 수 없음"}`, removed: out.removed };
    return { sent: out.sent, removed: out.removed };
  } catch (e) {
    return { sent: 0, error: `연결 오류: ${String(e).slice(0, 80)}` };
  }
}
