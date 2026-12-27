import { createClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";

/**
 * 가족 기기에 푸시 알림을 보낸다.
 * 로그인한 가족 계정의 토큰으로만 동작하고, 보안 규칙(RLS) 때문에 그 가족의 기기에만 보낼 수 있다.
 */
type Target = "parent" | "child" | "all";

interface Body {
  to?: Target;
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
  replaces?: string;
  exclude?: string;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
/** 환경 변수에 실수로 들어간 따옴표·공백·"이름=" 부분을 걷어낸다 */
function cleanKey(v: string | undefined, name: string): string | undefined {
  if (!v) return undefined;
  let k = v.trim();
  if (k.startsWith(`${name}=`)) k = k.slice(name.length + 1).trim();
  k = k.replace(/^["']|["']$/g, "").trim();
  return k || undefined;
}

const VAPID_PUBLIC = cleanKey(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY, "NEXT_PUBLIC_VAPID_PUBLIC_KEY");
const VAPID_PRIVATE = cleanKey(process.env.VAPID_PRIVATE_KEY, "VAPID_PRIVATE_KEY");

export async function POST(request: Request) {
  try {
    return await handle(request);
  } catch (e) {
    return Response.json({ error: `서버 처리 중 오류: ${String((e as Error)?.message ?? e).slice(0, 160)}` }, { status: 500 });
  }
}

async function handle(request: Request): Promise<Response> {
  if (!SUPABASE_URL || !SUPABASE_KEY || !VAPID_PUBLIC || !VAPID_PRIVATE) {
    return Response.json({ error: "알림 설정값이 없어요." }, { status: 503 });
  }
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

  const sb = createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await sb.auth.getUser(token);
  if (userError || !userData.user) return Response.json({ error: "로그인이 필요해요." }, { status: 401 });

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return Response.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }
  const to: Target = body.to === "parent" || body.to === "child" ? body.to : "all";
  const title = String(body.title ?? "").slice(0, 80);
  const text = String(body.body ?? "").slice(0, 200);
  const url = typeof body.url === "string" && body.url.startsWith("/") ? body.url : "/";
  if (!title) return Response.json({ error: "알림 제목이 없어요." }, { status: 400 });

  let query = sb.from("push_subscription").select("endpoint, p256dh, auth").eq("owner", userData.user.id);
  if (to !== "all") query = query.eq("role", to);
  const { data: subs, error } = await query;
  if (error) return Response.json({ error: `기기 목록을 읽지 못했어요: ${error.message}` }, { status: 500 });

  try {
    setVapidDetails("https://haeyul-lesson.vercel.app", VAPID_PUBLIC!, VAPID_PRIVATE!);
  } catch (e) {
    // 키 값 자체는 보여 주지 않고, 길이만 알려 준다
    return Response.json(
      {
        error: `알림 키 형식이 맞지 않아요 (공개 키 ${VAPID_PUBLIC!.length}자, 비밀 키 ${VAPID_PRIVATE!.length}자): ${String((e as Error).message).slice(0, 120)}`,
      },
      { status: 500 },
    );
  }
  const payload = JSON.stringify({ title, body: text, url, tag: body.tag, replaces: body.replaces });
  const targets = (subs ?? []).filter((s) => s.endpoint !== body.exclude);

  let sent = 0;
  const gone: string[] = [];
  const failures: string[] = [];
  await Promise.all(
    targets.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 60 * 60 * 24,
          urgency: "high",
        });
        sent++;
      } catch (e) {
        const err = e as { statusCode?: number; body?: string; message?: string };
        const status = err.statusCode;
        if (status === 404 || status === 410) gone.push(s.endpoint); // 더 이상 없는 기기
        const host = (() => {
          try {
            return new URL(s.endpoint).host;
          } catch {
            return "?";
          }
        })();
        failures.push(`${host} ${status ?? ""} ${String(err.body || err.message || "").slice(0, 120)}`.trim());
      }
    }),
  );
  if (gone.length) await sb.from("push_subscription").delete().in("endpoint", gone);

  return Response.json({ sent, devices: targets.length, removed: gone, failures });
}
