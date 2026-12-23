"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Music, Music2 } from "lucide-react";
import { getAudioPref, setAudioPref, subscribeAudioPrefs } from "@/lib/sound";
import { getTrackId, setTrack, startMusic, subscribeTrack } from "@/lib/music";
import { TRACKS, type TrackId } from "@/lib/tracks";

/** 위쪽 음표 버튼: 배경음악 곡을 고르거나 끈다 */
export default function MusicMenu() {
  const on = useSyncExternalStore(subscribeAudioPrefs, () => getAudioPref("music"), () => true);
  const track = useSyncExternalStore(subscribeTrack, getTrackId, () => TRACKS[0].id);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // 고른 뒤에도 메뉴를 열어 두어 여러 곡을 이어서 들어 볼 수 있다
  const choose = (id: TrackId) => {
    setTrack(id);
    setAudioPref("music", true);
    startMusic();
  };

  const row = "flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-white/10";
  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="relative flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
        aria-label={`배경음악 고르기 (${on ? "켜짐" : "꺼짐"})`}
        aria-expanded={open}
      >
        {on ? <Music size={20} /> : <Music2 size={20} className="opacity-40" />}
        {!on && <span className="absolute h-[2px] w-6 rotate-45 rounded bg-white/70" aria-hidden />}
      </button>
      {open && (
        <div role="group" aria-label="배경음악" className="absolute right-0 top-12 w-64 rounded-2xl border border-white/15 bg-navy p-2 shadow-xl">
          {TRACKS.map((t) => {
            const selected = on && t.id === track;
            return (
              <button key={t.id} type="button" onClick={() => choose(t.id)} aria-pressed={selected} className={`${row} ${selected ? "bg-white/15" : ""}`}>
                <span className="flex-1">
                  <span className="block text-[15px] font-semibold">{t.name}</span>
                  <span className="block text-[13px] text-white/70">{t.desc}</span>
                </span>
                {selected && <Check size={18} aria-hidden />}
              </button>
            );
          })}
          <button type="button" onClick={() => setAudioPref("music", false)} aria-pressed={!on} className={`${row} mt-1 border-t border-white/10 ${on ? "" : "bg-white/15"}`}>
            <span className="flex-1 text-[15px] font-semibold">음악 끄기</span>
            {!on && <Check size={18} aria-hidden />}
          </button>
        </div>
      )}
    </div>
  );
}
