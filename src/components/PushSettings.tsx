"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff, Share, Smartphone } from "lucide-react";
import { useStore } from "@/lib/store";
import { useToast } from "@/components/Toast";
import {
  countDevices,
  currentSubscription,
  disablePush,
  enablePush,
  pushSupport,
  savedRole,
  syncPush,
  testPush,
  type PushRole,
  type PushSupport,
} from "@/lib/push";

const ROLE_LABEL: Record<PushRole, string> = { parent: "부모님 기기", child: "해율이 기기" };
const ROLE_HINT: Record<PushRole, string> = {
  parent: "승인 요청이 오면 알려 줘요",
  child: "승인·거절, 특별 점수, 벌점·경고를 알려 줘요",
};

/** 부모님 설정 → 이 기기 알림 켜기/끄기 */
export function PushSettings() {
  const { isFamilyMode, supabase } = useStore();
  const toast = useToast();
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [role, setRole] = useState<PushRole | null>(null);
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<Record<PushRole, number> | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // 휴대폰의 기억만 믿지 않고, 서버에 등록돼 있는지 확인(필요하면 복구)한 뒤에 보여 준다
    void (async () => {
      const error = supabase ? await syncPush(supabase) : null;
      const sub = await currentSubscription();
      if (!alive) return;
      setSupport(pushSupport());
      setRole(sub && !error ? savedRole() : null);
      setLastError(error);
    })();
    return () => {
      alive = false;
    };
  }, [supabase]);

  // 켜고 끈 뒤에도 다시 센다
  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void countDevices(supabase).then((d) => {
      if (alive) setDevices(d);
    });
    return () => {
      alive = false;
    };
  }, [supabase, role, busy]);

  if (!isFamilyMode || !supabase) {
    return (
      <p className="mt-1 text-[14px] text-muted">지금은 이 기기에만 저장하는 혼자 모드라서 알림을 쓸 수 없어요.</p>
    );
  }
  if (support === null) return <p className="mt-1 text-[14px] text-muted">확인하는 중…</p>;
  if (support === "no-config") {
    return <p className="mt-1 text-[14px] text-muted">알림 설정값이 아직 없어요. 서버 설정을 확인해 주세요.</p>;
  }
  if (support === "ios-install") {
    return (
      <div className="mt-2 rounded-xl bg-[#EEF1F5] p-3 text-[14px] leading-relaxed">
        <p className="flex items-center gap-1 font-bold">
          <Smartphone size={16} /> 아이폰·아이패드는 먼저 홈 화면에 추가해 주세요
        </p>
        <ol className="mt-1 list-decimal pl-5 text-muted">
          <li>
            Safari 아래쪽 <Share size={14} className="inline align-[-2px]" /> 공유 버튼 → <b>홈 화면에 추가</b>
          </li>
          <li>홈 화면에 생긴 아이콘으로 앱을 열기</li>
          <li>다시 여기로 와서 알림 켜기</li>
        </ol>
      </div>
    );
  }
  if (support === "unsupported") {
    return <p className="mt-1 text-[14px] text-muted">이 브라우저는 알림을 받을 수 없어요. Chrome이나 Safari를 써 주세요.</p>;
  }

  const deviceList = devices && (
    <div className="mt-3 rounded-xl bg-[#EEF1F5] p-3 text-[13px]">
      <p className="font-bold">
        알림이 켜진 기기: 부모님 {devices.parent}대 · 해율이 {devices.child}대
      </p>
      {devices.parent === 0 && (
        <p className="mt-1 text-[#B42318]">승인 요청을 받을 부모님 기기가 없어요. 부모님 휴대폰에서 이 화면을 열고 &lsquo;부모님 기기&rsquo;를 눌러 주세요.</p>
      )}
    </div>
  );

  const errorBox = lastError && (
    <p className="mt-2 break-all rounded-lg bg-[#FDECEC] p-2 text-[12px] text-[#B42318]">마지막 오류: {lastError}</p>
  );

  const turnOn = async (r: PushRole) => {
    setBusy(true);
    const err = await enablePush(supabase, r);
    setBusy(false);
    setLastError(err);
    if (err) return toast("알림을 켜지 못했어요. 아래 오류를 확인해 주세요.", "error");
    setRole(r);
    toast(`이 기기를 ${ROLE_LABEL[r]}로 등록했어요.`, "ok");
  };

  const turnOff = async () => {
    setBusy(true);
    await disablePush(supabase);
    setBusy(false);
    setRole(null);
    toast("이 기기 알림을 껐어요.", "info");
  };

  const test = async () => {
    if (!role) return;
    setBusy(true);
    const r = await testPush(
      supabase,
      { to: role, title: "알림 테스트", body: `${ROLE_LABEL[role]} 알림이 잘 와요!`, url: "/parent?tab=settings", tag: "test" },
    );
    setBusy(false);
    if (r.sent > 0) {
      setLastError(null);
      toast(`테스트 알림을 보냈어요 (${r.sent}대). 몇 초 안에 안 오면 휴대폰 알림 설정을 확인해 주세요.`, "ok");
    } else {
      setLastError(r.error ?? "알 수 없는 오류");
      toast(r.error ?? "알림을 보내지 못했어요.", "error");
    }
  };

  if (role) {
    return (
      <div className="mt-2">
        <p className="flex items-center gap-2 text-[15px] font-bold text-mint-dark">
          <Bell size={18} /> 이 기기: {ROLE_LABEL[role]} 알림 켜짐
        </p>
        <p className="mt-0.5 text-[13px] text-muted">{ROLE_HINT[role]}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={test} className="h-11 rounded-xl bg-navy font-bold text-white disabled:opacity-50">
            테스트 알림
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={turnOff}
            className="flex h-11 items-center justify-center gap-1 rounded-xl border border-chrome bg-white font-bold text-muted disabled:opacity-50"
          >
            <BellOff size={16} /> 알림 끄기
          </button>
        </div>
        {deviceList}
        {errorBox}
        <p className="mt-2 text-[11px] text-muted">
          알림 권한: {typeof Notification !== "undefined" ? Notification.permission : "없음"}
        </p>
      </div>
    );
  }

  return (
    <div className="mt-2">
      <p className="text-[14px] text-muted">이 기기는 누구의 기기인가요? 고르면 알림 허용 창이 떠요.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {(["parent", "child"] as const).map((r) => (
          <button
            key={r}
            type="button"
            disabled={busy}
            onClick={() => turnOn(r)}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-chrome bg-white px-2 py-3 font-bold disabled:opacity-50"
          >
            <Bell size={18} className="text-mint-dark" />
            {ROLE_LABEL[r]}
            <span className="text-center text-[11px] font-semibold text-muted">{ROLE_HINT[r]}</span>
          </button>
        ))}
      </div>
      {deviceList}
      {errorBox}
    </div>
  );
}
