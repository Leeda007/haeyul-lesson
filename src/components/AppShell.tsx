"use client";

import type { ReactNode } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { StoreProvider, useStore, useStoreLoading } from "@/lib/store";
import { ToastProvider } from "./Toast";
import BottomNav from "./BottomNav";
import Celebration from "./Celebration";

function Header() {
  const { state, setSound } = useStore();
  const on = state.settings.sound;
  return (
    <header className="sticky top-0 z-30 bg-navy/95 text-white backdrop-blur">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between px-4">
        <h1 className="text-[17px] font-bold tracking-tight">
          해율이의 <span className="holo-text-light">홈워크 캘린더</span>
        </h1>
        <button
          type="button"
          onClick={() => setSound(!on)}
          className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
          aria-label={on ? "효과음 끄기" : "효과음 켜기"}
        >
          {on ? <Volume2 size={22} /> : <VolumeX size={22} className="opacity-60" />}
        </button>
      </div>
      <div className="holo h-[2px] opacity-80" />
    </header>
  );
}

function Inner({ children }: { children: ReactNode }) {
  const loading = useStoreLoading();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-muted">불러오는 중…</div>;
  }
  return <Ready>{children}</Ready>;
}

function Ready({ children }: { children: ReactNode }) {
  const { state, markCelebrationSeen } = useStore();
  const showCelebration = state.goal.status === "achieved" && state.celebrationSeenFor !== state.goal.id;
  return (
    <>
      <Header />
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
