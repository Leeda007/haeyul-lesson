"use client";

/**
 * 배경음악: 파일 없이 Web Audio로 직접 연주하는 잔잔한 신스웨이브 (저작권 걱정 없음).
 * 느린 템포(78 BPM)에 부드러운 패드 화음, 반짝이는 아르페지오, 낮은 베이스, 작은 하이햇.
 * 화음 진행: Am9 → Fmaj7 → Cmaj7 → G6 (마지막 바퀴마다 Em7로 살짝 바뀜)
 */

const BPM = 78;
const STEP = 60 / BPM / 4; // 16분음표 길이(초)
const MASTER = 0.5; // 전체 음량 (아래 각 소리의 음량과 곱해짐)

// 각 화음: 패드 음들, 베이스 음, 아르페지오 음들 (Hz)
const n = (semi: number) => 440 * Math.pow(2, (semi - 9) / 12); // 0 = C4
const CHORDS = [
  { pad: [n(-3), n(0), n(4), n(7), n(11)], bass: n(-27), arp: [n(9), n(12), n(16), n(19), n(23), n(19), n(16), n(12)] }, // Am9
  { pad: [n(-7), n(-3), n(0), n(4), n(9)], bass: n(-31), arp: [n(5), n(9), n(12), n(16), n(21), n(16), n(12), n(9)] }, // Fmaj7
  { pad: [n(-12), n(-5), n(4), n(7), n(11)], bass: n(-36), arp: [n(12), n(16), n(19), n(23), n(24), n(23), n(19), n(16)] }, // Cmaj7
  { pad: [n(-5), n(2), n(4), n(7), n(11)], bass: n(-29), arp: [n(7), n(11), n(14), n(16), n(19), n(16), n(14), n(11)] }, // G6
  { pad: [n(-8), n(-5), n(2), n(4), n(7)], bass: n(-32), arp: [n(4), n(7), n(11), n(14), n(16), n(14), n(11), n(7)] }, // Em7
];
const PROGRESSIONS = [
  [0, 1, 2, 3],
  [0, 1, 2, 4],
];

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let fx: { reverb: ConvolverNode; delay: DelayNode } | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextTime = 0;
let step = 0;
let playing = false;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ac) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  return ac;
}

function setup(a: AudioContext) {
  if (master && fx) return;
  master = a.createGain();
  master.gain.value = 0.0001;
  master.connect(a.destination);

  // 공간감: 짧게 만든 잔향
  const reverb = a.createConvolver();
  const len = Math.floor(a.sampleRate * 2.8);
  const ir = a.createBuffer(2, len, a.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  reverb.buffer = ir;
  const wet = a.createGain();
  wet.gain.value = 0.55;
  reverb.connect(wet).connect(master);

  // 아르페지오 메아리
  const delay = a.createDelay(1);
  delay.delayTime.value = STEP * 3;
  const fb = a.createGain();
  fb.gain.value = 0.32;
  const delayOut = a.createGain();
  delayOut.gain.value = 0.35;
  delay.connect(fb).connect(delay);
  delay.connect(delayOut).connect(master);

  fx = { reverb, delay };
}

function voice(
  a: AudioContext,
  freq: number,
  t: number,
  dur: number,
  o: { type: OscillatorType; gain: number; attack: number; release: number; cutoff: number; detune?: number; send?: number; echo?: number },
) {
  if (!master || !fx) return;
  const g = a.createGain();
  const f = a.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = o.cutoff;
  f.Q.value = 0.7;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.gain, t + o.attack);
  g.gain.setValueAtTime(o.gain, t + Math.max(o.attack, dur - o.release));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  f.connect(g);
  g.connect(master);
  if (o.send) {
    const s = a.createGain();
    s.gain.value = o.send;
    g.connect(s).connect(fx.reverb);
  }
  if (o.echo) {
    const e = a.createGain();
    e.gain.value = o.echo;
    g.connect(e).connect(fx.delay);
  }
  const detunes = o.detune ? [-o.detune, o.detune] : [0];
  for (const dt of detunes) {
    const osc = a.createOscillator();
    osc.type = o.type;
    osc.frequency.value = freq;
    osc.detune.value = dt;
    osc.connect(f);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

function hat(a: AudioContext, t: number, gain: number) {
  if (!master) return;
  const len = Math.floor(a.sampleRate * 0.05);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const hp = a.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 7000;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(hp).connect(g).connect(master);
  src.start(t);
}

/** 16분음표 하나 분량을 예약한다 */
function schedule(a: AudioContext, s: number, t: number) {
  const bar = Math.floor(s / 16);
  const inBar = s % 16;
  const prog = PROGRESSIONS[Math.floor(bar / 4) % PROGRESSIONS.length];
  const chord = CHORDS[prog[bar % 4]];
  const barLen = STEP * 16;

  if (inBar === 0) {
    // 패드: 한 마디 내내 부드럽게
    for (const f of chord.pad) {
      voice(a, f, t, barLen + 0.4, { type: "sawtooth", gain: 0.022, attack: 0.9, release: 1.0, cutoff: 900, detune: 9, send: 0.7 });
    }
    // 베이스
    voice(a, chord.bass * 2, t, STEP * 7, { type: "sine", gain: 0.12, attack: 0.04, release: 0.5, cutoff: 400 });
  }
  if (inBar === 8) voice(a, chord.bass * 3, t, STEP * 6, { type: "sine", gain: 0.07, attack: 0.04, release: 0.5, cutoff: 400 });

  // 아르페지오: 8분음표, 처음 두 마디는 쉬었다가 들어옴
  if (bar >= 2 && inBar % 2 === 0) {
    const note = chord.arp[(inBar / 2) % chord.arp.length];
    const accent = inBar % 8 === 0 ? 1 : 0.7;
    voice(a, note, t, STEP * 1.6, { type: "triangle", gain: 0.05 * accent, attack: 0.008, release: 0.25, cutoff: 3200, send: 0.35, echo: 0.6 });
  }
  // 하이햇: 아주 작게
  if (bar >= 4 && inBar % 4 === 2) hat(a, t, 0.025);
}

function tick() {
  const a = ac;
  if (!a || !playing) return;
  while (nextTime < a.currentTime + 0.25) {
    schedule(a, step, nextTime);
    nextTime += STEP;
    step++;
  }
}

export function isMusicPlaying() {
  return playing;
}

/** 사용자가 화면을 누른 뒤에 불러야 소리가 난다 (브라우저 자동 재생 규칙) */
export function startMusic() {
  const a = context();
  if (!a || playing) return;
  if (a.state === "suspended") void a.resume();
  setup(a);
  playing = true;
  step = 0;
  nextTime = a.currentTime + 0.1;
  master!.gain.cancelScheduledValues(a.currentTime);
  master!.gain.setValueAtTime(master!.gain.value, a.currentTime);
  master!.gain.linearRampToValueAtTime(MASTER, a.currentTime + 3);
  tick();
  timer = setInterval(tick, 100);
}

export function stopMusic() {
  const a = ac;
  if (!a || !playing || !master) return;
  playing = false;
  if (timer) clearInterval(timer);
  timer = null;
  master.gain.cancelScheduledValues(a.currentTime);
  master.gain.setValueAtTime(master.gain.value, a.currentTime);
  master.gain.linearRampToValueAtTime(0.0001, a.currentTime + 0.8);
}
