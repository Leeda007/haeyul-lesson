"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { CloudOff, Music, Music2, Volume2, VolumeX } from "lucide-react";
import { getAudioPref, play, setAudioPref, subscribeAudioPrefs, unlockAudio, type AudioPref } from "@/lib/sound";
import { startMusic, stopMusic } from "@/lib/music";
import { StoreProvider, useStore, useStoreStatus } from "@/lib/store";
import Login from "./Login";
import { ToastProvider } from "./Toast";
import BottomNav from "./BottomNav";
import Celebration from "./Celebration";

function useAudioPref(p: AudioPref) {
  return useSyncExternalStore(subscribeAudioPrefs, () => getAudioPref(p), () => true);
}

/** 배경음악 재생과 모든 버튼 효과음 (이 기기 설정을 따름) */
function useAppAudio() {
  const music = useAudioPref("music");

  useEffect(() => {
    // 브라우저는 화면을 한 번 누른 뒤에만 소리를 낼 수 있어서, 첫 터치에 음악을 시작한다
    let touched = false;
    // 휴대폰은 손가락을 뗄 때(click·touchend)에 소리를 허락하므로 여러 동작에서 시도한다
    const onGesture = () => {
      touched = true;
      unlockAudio();
      if (getAudioPref("music") && !document.hidden) startMusic();
    };
    const onDown = (e: PointerEvent) => {
      const el = (e.target as Element | null)?.closest("button, a, [role='button'], input[type='checkbox']");
      if (!el || (el as HTMLButtonElement).disabled || el.closest("[data-sfx='off']")) return;
      play(el.closest("nav") ? "nav" : "tap");
    };
    const onVisible = () => {
      if (document.hidden) stopMusic();
      else if (touched && getAudioPref("music")) startMusic();
    };
    const gestures = ["pointerup", "touchend", "click", "keydown"] as const;
    document.addEventListener("pointerdown", onDown, { capture: true });
    gestures.forEach((g) => document.addEventListener(g, onGesture, { capture: true, passive: true }));
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("pointerdown", onDown, { capture: true });
      gestures.forEach((g) => document.removeEventListener(g, onGesture, { capture: true }));
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  useEffect(() => {
    if (!music) stopMusic();
  }, [music]);
}

function Header() {
  const effects = useAudioPref("effects");
  const music = useAudioPref("music");
  return (
    <header className="sticky top-0 z-30 bg-navy/95 text-white backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <h1 className="text-[17px] font-bold tracking-tight">
          해율이의 <span className="holo-text-light">홈워크 캘린더</span>
        </h1>
        <div className="flex items-center" data-sfx="off">
          <button
            type="button"
            onClick={() => {
              setAudioPref("music", !music);
              if (!music) startMusic();
            }}
            className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
            aria-label={music ? "배경음악 끄기" : "배경음악 켜기"}
            aria-pressed={music}
          >
            {music ? <Music size={20} /> : <Music2 size={20} className="opacity-40" />}
            {!music && <span className="absolute h-[2px] w-6 rotate-45 rounded bg-white/70" aria-hidden />}
          </button>
          <button
            type="button"
            onClick={() => {
              setAudioPref("effects", !effects);
              if (!effects) play("tap");
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
            aria-label={effects ? "효과음 끄기" : "효과음 켜기"}
            aria-pressed={effects}
          >
            {effects ? <Volume2 size={22} /> : <VolumeX size={22} className="opacity-60" />}
          </button>
        </div>
      </div>
      <div className="holo h-[2px] opacity-80" />
    </header>
  );
}

function Inner({ children }: { children: ReactNode }) {
  const { auth, ready } = useStoreStatus();
  if (auth === "signed-out") return <Login />;
  if (auth === "checking" || !ready) {
    return <div className="flex min-h-screen items-center justify-center text-muted">불러오는 중…</div>;
  }
  return <Ready>{children}</Ready>;
}

function Ready({ children }: { children: ReactNode }) {
  const { state, markCelebrationSeen, syncError } = useStore();
  const showCelebration = state.goal.status === "achieved" && state.celebrationSeenFor !== state.goal.id;
  useAppAudio();
  return (
    <>
      <Header />
      {syncError && (
        <div className="sticky top-[58px] z-20 mx-auto flex max-w-2xl items-center gap-2 bg-danger px-4 py-2 text-[13px] font-semibold text-white" role="alert">
          <CloudOff size={16} /> {syncError}
        </div>
      )}
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-4">{children}</main>
      <BottomNav />
      {showCelebration && <Celebration onClose={markCelebrationSeen} />}
    </>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  return (
    <StoreProvider>
      <ToastProvider>
        <Inner>{children}</Inner>
      </ToastProvider>
    </StoreProvider>
  );
}
