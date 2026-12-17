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

/** 알림 권한을 받고 구독해 서버에 저장한다 */
export async function enablePush(sb: SupabaseClient, role: PushRole): Promise<string | null> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return "알림이 허용되지 않았어요. 휴대폰 설정에서 이 앱의 알림을 켜 주세요.";
  }
  const reg = await registration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    }));
  const json = sub.toJSON();
  const { error } = await sb.from(PUSH_TABLE).upsert(
    { endpoint: sub.endpoint, p256dh: json.keys?.p256dh, auth: json.keys?.auth, role },
    { onConflict: "endpoint" },
  );
  if (error) return "알림 등록을 저장하지 못했어요. 잠시 후 다시 해 주세요.";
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
}

export interface PushResult {
  sent: number;
  /** 실패했을 때 사람이 읽을 수 있는 이유 */
  error?: string;
}

/** 다른 가족 기기에 알림을 보낸다 (이 기기는 빼고). 실패해도 앱 사용에는 영향이 없다 */
export async function sendPush(sb: SupabaseClient, msg: PushMessage, includeSelf = false): Promise<PushResult> {
  try {
    const { data } = await sb.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { sent: 0, error: "로그인 정보가 없어요. 다시 로그인해 주세요." };
    const own = await currentSubscription();
    const res = await fetch("/api/push", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...msg, exclude: includeSelf ? undefined : own?.endpoint }),
    });
    const out = (await res.json().catch(() => ({}))) as {
      sent?: number;
      devices?: number;
      failures?: string[];
      error?: string;
    };
    if (!res.ok) return { sent: 0, error: `서버 오류 (${res.status}) ${out.error ?? ""}`.trim() };
    if (!out.devices) return { sent: 0, error: "알림을 받을 기기가 등록되어 있지 않아요." };
    if (!out.sent) return { sent: 0, error: `보내기 실패: ${out.failures?.[0] ?? "알 수 없음"}` };
    return { sent: out.sent };
  } catch (e) {
    return { sent: 0, error: `연결 오류: ${String(e).slice(0, 80)}` };
  }
}
