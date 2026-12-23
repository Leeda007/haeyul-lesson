"use client";

// 배경음악 재생기: 고른 곡(tracks.ts)을 조금씩 앞서 예약하며 연주한다.

import { getAudioContext, unlockAudio } from "./sound";
import { createRig, TRACKS, type Rig, type Track, type TrackId } from "./tracks";

// ---- 이 기기에서 고른 곡 (소리 설정처럼 가족끼리 공유하지 않음) ----
const TRACK_KEY = "haeyul-homework-calendar:track";
const listeners = new Set<() => void>();

function currentTrack(): Track {
  const saved = typeof window === "undefined" ? null : localStorage.getItem(TRACK_KEY);
  return TRACKS.find((t) => t.id === saved) ?? TRACKS[0];
}

export function getTrackId(): TrackId {
  return currentTrack().id;
}

export function subscribeTrack(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** 곡을 바꾼다. 재생 중이면 바로 새 곡으로 넘어간다 */
export function setTrack(id: TrackId) {
  if (id === getTrackId()) return;
  localStorage.setItem(TRACK_KEY, id);
  listeners.forEach((l) => l());
  if (now) {
    stopMusic();
    startMusic();
  }
}

let now: { ac: AudioContext; rig: Rig; timer: ReturnType<typeof setInterval> } | null = null;

/** 사용자가 화면을 누른 뒤에 불러야 소리가 난다 (브라우저 자동 재생 규칙) */
export function startMusic() {
  const ac = getAudioContext();
  if (!ac) return;
  unlockAudio();
  if (now) return;
  const track = currentTrack();
  const rig = createRig(ac, track);
  let step = 0;
  let nextTime = ac.currentTime + 0.1;
  const tick = () => {
    while (nextTime < ac.currentTime + 0.25) {
      track.play(rig, step++, nextTime);
      nextTime += rig.step;
    }
  };
  rig.out.gain.setValueAtTime(0.0001, ac.currentTime);
  rig.out.gain.linearRampToValueAtTime(track.level, ac.currentTime + 1.5);
  tick();
  now = { ac, rig, timer: setInterval(tick, 100) };
}

export function stopMusic() {
  if (!now) return;
  const { ac, rig, timer } = now;
  now = null;
  clearInterval(timer);
  const g = rig.out.gain;
  g.cancelScheduledValues(ac.currentTime);
  g.setValueAtTime(g.value, ac.currentTime);
  g.linearRampToValueAtTime(0.0001, ac.currentTime + 0.8);
  setTimeout(() => rig.out.disconnect(), 1200);
}
