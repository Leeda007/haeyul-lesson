"use client";

// 효과음은 파일 없이 Web Audio로 직접 합성한다 (저작권 걱정 없음).

export type SoundName = "whoosh" | "coin" | "fanfare" | "boing" | "victory" | "tap" | "nav";

// ---- 이 기기의 소리 설정 (가족끼리 공유하지 않음: 아빠 휴대폰에서 꺼도 해율이 태블릿은 그대로) ----
export type AudioPref = "effects" | "music";
const PREF_KEY: Record<AudioPref, string> = {
  effects: "haeyul-homework-calendar:sfx",
  music: "haeyul-homework-calendar:music",
};
const listeners = new Set<() => void>();

export function getAudioPref(p: AudioPref): boolean {
  if (typeof window === "undefined") return true;
  return localStorage.getItem(PREF_KEY[p]) !== "off"; // 처음에는 둘 다 켜짐
}

export function setAudioPref(p: AudioPref, on: boolean) {
  localStorage.setItem(PREF_KEY[p], on ? "on" : "off");
  listeners.forEach((l) => l());
}

export function subscribeAudioPrefs(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(
  ac: AudioContext,
  freq: number,
  start: number,
  dur: number,
  opts: { type?: OscillatorType; gain?: number; slideTo?: number } = {},
) {
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = opts.type ?? "sine";
  osc.frequency.setValueAtTime(freq, start);
  if (opts.slideTo) osc.frequency.exponentialRampToValueAtTime(opts.slideTo, start + dur);
  const peak = opts.gain ?? 0.18;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(peak, start + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

function noiseWhoosh(ac: AudioContext, start: number, dur: number) {
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(400, start);
  filter.frequency.exponentialRampToValueAtTime(3200, start + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(0.25, start + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(start);
  src.stop(start + dur);
}

export function play(name: SoundName, enabled = true) {
  if (!enabled || !getAudioPref("effects")) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  switch (name) {
    case "tap":
      // 맑고 짧은 "틱"
      tone(ac, 1180, t, 0.05, { type: "sine", gain: 0.07, slideTo: 1560 });
      tone(ac, 2360, t, 0.03, { type: "triangle", gain: 0.02 });
      break;
    case "nav":
      // 탭 이동: 두 음이 살짝 올라감
      tone(ac, 784, t, 0.07, { type: "sine", gain: 0.06 });
      tone(ac, 1175, t + 0.055, 0.1, { type: "sine", gain: 0.06 });
      break;
    case "whoosh":
      noiseWhoosh(ac, t, 0.35);
      break;
    case "coin":
      tone(ac, 988, t, 0.09, { type: "square", gain: 0.08 });
      tone(ac, 1319, t + 0.08, 0.35, { type: "square", gain: 0.08 });
      tone(ac, 2637, t + 0.08, 0.3, { type: "sine", gain: 0.05 });
      break;
    case "boing":
      tone(ac, 220, t, 0.35, { type: "triangle", gain: 0.2, slideTo: 110 });
      break;
    case "fanfare":
      [523, 659, 784, 1047].forEach((f, i) =>
        tone(ac, f, t + i * 0.1, i === 3 ? 0.5 : 0.14, { type: "triangle", gain: 0.14 }),
      );
      break;
    case "victory": {
      const notes = [523, 523, 523, 659, 784, 659, 784, 1047];
      const times = [0, 0.12, 0.24, 0.36, 0.6, 0.84, 0.96, 1.2];
      notes.forEach((f, i) =>
        tone(ac, f, t + times[i], i === notes.length - 1 ? 0.9 : 0.2, { type: "triangle", gain: 0.15 }),
      );
      tone(ac, 262, t + 1.2, 0.9, { type: "sine", gain: 0.1 });
      break;
    }
  }
}
