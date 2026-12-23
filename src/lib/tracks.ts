/**
 * 배경음악 곡 모음: 파일 없이 Web Audio로 직접 연주한다 (저작권 걱정 없음).
 * 곡마다 16분음표 하나 분량을 예약하는 step 함수를 가진다. 재생과 정지는 music.ts가 맡는다.
 */

export type TrackId = "synthwave" | "game" | "sunny" | "lofi";

/** 한 번 재생할 때 쓰는 소리 통로 (곡을 바꾸면 통째로 새로 만든다) */
export interface Rig {
  ac: BaseAudioContext;
  out: GainNode;
  reverb: ConvolverNode;
  delay: DelayNode;
  noise: AudioBuffer;
  step: number; // 16분음표 길이(초)
}

export interface Track {
  id: TrackId;
  name: string;
  desc: string;
  bpm: number;
  level: number; // 곡끼리 크기가 비슷하게 들리도록 맞춘 음량
  play: (r: Rig, s: number, t: number) => void;
}

const n = (semi: number) => 440 * Math.pow(2, (semi - 9) / 12); // 0 = C4
const _ = null; // 쉼표

export function createRig(ac: BaseAudioContext, track: Track): Rig {
  const step = 60 / track.bpm / 4;
  const out = ac.createGain();
  out.gain.value = 0.0001;
  out.connect(ac.destination);

  // 공간감: 짧게 만든 잔향
  const reverb = ac.createConvolver();
  const len = Math.floor(ac.sampleRate * 2.8);
  const ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  reverb.buffer = ir;
  const wet = ac.createGain();
  wet.gain.value = 0.55;
  reverb.connect(wet).connect(out);

  // 메아리
  const delay = ac.createDelay(1);
  delay.delayTime.value = step * 3;
  const fb = ac.createGain();
  fb.gain.value = 0.32;
  const delayOut = ac.createGain();
  delayOut.gain.value = 0.35;
  delay.connect(fb).connect(delay);
  delay.connect(delayOut).connect(out);

  // 타악기에 쓰는 잡음
  const noise = ac.createBuffer(1, Math.floor(ac.sampleRate * 0.5), ac.sampleRate);
  const nd = noise.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  return { ac, out, reverb, delay, noise, step };
}

function sends(r: Rig, g: GainNode, send = 0, echo = 0) {
  g.connect(r.out);
  for (const [amount, target] of [[send, r.reverb], [echo, r.delay]] as const) {
    if (!amount) continue;
    const s = r.ac.createGain();
    s.gain.value = amount;
    g.connect(s).connect(target);
  }
}

/** 길게 이어지는 소리 (패드, 베이스) */
function voice(
  r: Rig,
  freq: number,
  t: number,
  dur: number,
  o: { type: OscillatorType; gain: number; attack: number; release: number; cutoff: number; detune?: number; send?: number; echo?: number },
) {
  const g = r.ac.createGain();
  const f = r.ac.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = o.cutoff;
  f.Q.value = 0.7;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.gain, t + o.attack);
  g.gain.setValueAtTime(o.gain, t + Math.max(o.attack, dur - o.release));
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  f.connect(g);
  sends(r, g, o.send, o.echo);
  for (const dt of o.detune ? [-o.detune, o.detune] : [0]) {
    const osc = r.ac.createOscillator();
    osc.type = o.type;
    osc.frequency.value = freq;
    osc.detune.value = dt;
    osc.connect(f);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}

/** 튕기고 사라지는 소리 (우쿨렐레, 실로폰, 건반) */
function pluck(
  r: Rig,
  freq: number,
  t: number,
  dur: number,
  o: { type: OscillatorType; gain: number; cutoff?: number; slideTo?: number; send?: number; echo?: number },
) {
  const osc = r.ac.createOscillator();
  osc.type = o.type;
  osc.frequency.setValueAtTime(freq, t);
  if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t + dur * 0.6);
  const f = r.ac.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = o.cutoff ?? 8000;
  const g = r.ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(o.gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(f).connect(g);
  sends(r, g, o.send, o.echo);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

/** 잡음으로 만드는 타악기 (하이햇, 스네어, 셰이커) */
function hit(r: Rig, t: number, dur: number, o: { type: BiquadFilterType; freq: number; gain: number }) {
  const src = r.ac.createBufferSource();
  src.buffer = r.noise;
  const f = r.ac.createBiquadFilter();
  f.type = o.type;
  f.frequency.value = o.freq;
  const g = r.ac.createGain();
  g.gain.setValueAtTime(o.gain, t);
  g.gain.linearRampToValueAtTime(0, t + dur);
  src.connect(f).connect(g).connect(r.out);
  src.start(t, 0, dur + 0.02);
}

const hat = (r: Rig, t: number, gain: number) => hit(r, t, 0.05, { type: "highpass", freq: 7000, gain });
const kick = (r: Rig, t: number, gain: number) => pluck(r, 150, t, 0.22, { type: "sine", gain, slideTo: 48 });

// ---- 1. 밤하늘 신스웨이브: Am9 → Fmaj7 → Cmaj7 → G6 (두 바퀴마다 마지막이 Em7) ----
const SYNTH_CHORDS = [
  { pad: [-3, 0, 4, 7, 11], bass: -27, arp: [9, 12, 16, 19, 23, 19, 16, 12] }, // Am9
  { pad: [-7, -3, 0, 4, 9], bass: -31, arp: [5, 9, 12, 16, 21, 16, 12, 9] }, // Fmaj7
  { pad: [-12, -5, 4, 7, 11], bass: -36, arp: [12, 16, 19, 23, 24, 23, 19, 16] }, // Cmaj7
  { pad: [-5, 2, 4, 7, 11], bass: -29, arp: [7, 11, 14, 16, 19, 16, 14, 11] }, // G6
  { pad: [-8, -5, 2, 4, 7], bass: -32, arp: [4, 7, 11, 14, 16, 14, 11, 7] }, // Em7
];
const SYNTH_ORDER = [0, 1, 2, 3, 0, 1, 2, 4];

function synthwave(r: Rig, s: number, t: number) {
  const bar = Math.floor(s / 16);
  const inBar = s % 16;
  const chord = SYNTH_CHORDS[SYNTH_ORDER[bar % 8]];
  const bass = n(chord.bass);
  if (inBar === 0) {
    for (const p of chord.pad) {
      voice(r, n(p), t, r.step * 16 + 0.4, { type: "sawtooth", gain: 0.022, attack: 0.9, release: 1.0, cutoff: 900, detune: 9, send: 0.7 });
    }
    voice(r, bass * 2, t, r.step * 7, { type: "sine", gain: 0.12, attack: 0.04, release: 0.5, cutoff: 400 });
  }
  if (inBar === 8) voice(r, bass * 3, t, r.step * 6, { type: "sine", gain: 0.07, attack: 0.04, release: 0.5, cutoff: 400 });
  // 아르페지오: 처음 두 마디는 쉬었다가 들어옴
  if (bar >= 2 && inBar % 2 === 0) {
    const accent = inBar % 8 === 0 ? 1 : 0.7;
    voice(r, n(chord.arp[inBar / 2]), t, r.step * 1.6, { type: "triangle", gain: 0.065 * accent, attack: 0.008, release: 0.25, cutoff: 3200, send: 0.35, echo: 0.6 });
  }
  if (bar >= 4 && inBar % 4 === 2) hat(r, t, 0.025);
}

// ---- 아래 곡들의 멜로디는 한 줄이 한 마디, 한 칸이 8분음표 ----
type Melody = (number | null)[][];

// ---- 2. 신나는 게임 음악: 8비트 느낌, 다장조 ----
const GAME_ROOTS = [0, -5, -3, -7, 0, -5, -7, -5, -3, -7, 0, -5, -3, -7, 0, -5];
const GAME_MINOR = new Set([-3]); // Am
const GAME_MELODY: Melody = [
  [12, _, 16, 19, _, 16, 19, _],
  [11, _, 14, 19, _, 14, 11, _],
  [9, _, 12, 16, _, 12, 16, _],
  [17, 16, 12, _, 9, _, 12, _],
  [12, _, 16, 19, _, 16, 24, _],
  [23, _, 19, 14, _, 19, 23, _],
  [21, 19, 17, _, 12, _, 17, _],
  [19, _, 14, _, 19, _, _, _],
  [16, _, _, 12, _, _, 9, _],
  [17, _, _, 12, _, _, 9, _],
  [19, _, _, 16, _, _, 12, _],
  [14, _, 11, _, 14, _, 19, _],
  [16, _, _, 12, _, _, 9, _],
  [17, _, _, 21, _, _, 17, _],
  [19, _, _, 16, _, _, 12, _],
  [19, _, 17, _, 14, _, 11, _],
];

function game(r: Rig, s: number, t: number) {
  const bar = Math.floor(s / 16) % 16;
  const inBar = s % 16;
  const root = GAME_ROOTS[bar];
  if (inBar % 2 === 0) {
    const eighth = inBar / 2;
    const note = GAME_MELODY[bar][eighth];
    if (note !== null) pluck(r, n(note), t, 0.26, { type: "square", gain: 0.07, cutoff: 3000, echo: 0.3 });
    // 통통 튀는 베이스: 낮은음과 한 옥타브 위를 번갈아
    pluck(r, n(root - 12 + (eighth % 2) * 12), t, 0.2, { type: "triangle", gain: 0.13 });
    hat(r, t, eighth % 2 ? 0.035 : 0.018);
  } else {
    // 빈칸을 채우는 작은 화음 굴림
    const tones = [0, GAME_MINOR.has(root) ? 3 : 4, 7, 12];
    pluck(r, n(root + 12 + tones[(inBar - 1) / 2 % 4]), t, 0.1, { type: "square", gain: 0.018, cutoff: 2400 });
  }
  if (inBar === 0 || inBar === 8 || inBar === 10) kick(r, t, 0.22);
  if (inBar === 4 || inBar === 12) hit(r, t, 0.11, { type: "bandpass", freq: 2200, gain: 0.1 });
}

// ---- 3. 맑은 날 산책: 우쿨렐레와 실로폰, 사장조 (G → Em → C → D) ----
const SUNNY_CHORDS = [
  [-5, 2, 7, 11], // G
  [-8, -1, 7, 11], // Em
  [-12, 0, 4, 7], // C
  [-10, 2, 6, 9], // D
];
const SUNNY_STRUM = new Map([[0, 1], [4, 0.8], [6, 0.55], [10, 0.6], [12, 0.8], [14, 0.55]]);
const SUNNY_MELODY: Melody = [
  [14, _, 19, _, 23, _, 19, _],
  [16, _, 19, _, 23, _, _, _],
  [24, _, 23, _, 19, _, 16, _],
  [18, _, 21, _, 14, _, _, _],
  [14, _, 19, _, 23, _, 26, _],
  [23, _, 19, _, 16, _, _, _],
  [16, 19, 24, _, 23, _, 21, _],
  [21, _, 18, _, 14, _, _, _],
  // 뒤 절반은 멜로디를 줄여 쉬어 간다
  [23, _, _, _, _, _, 21, _],
  [19, _, _, _, _, _, _, _],
  [19, _, _, _, _, _, 16, _],
  [18, _, _, _, _, _, _, _],
  [23, _, _, _, _, _, 21, _],
  [19, _, _, _, 23, _, _, _],
  [24, _, _, 23, _, _, 19, _],
  [21, _, _, _, _, _, _, _],
];

function sunny(r: Rig, s: number, t: number) {
  const bar = Math.floor(s / 16) % 16;
  const inBar = s % 16;
  const chord = SUNNY_CHORDS[bar % 4];
  const strum = SUNNY_STRUM.get(inBar);
  if (strum) {
    const up = inBar % 4 === 2; // 아래로 치고 위로 치고
    const notes = chord.slice(1).concat(chord[1] + 12);
    (up ? notes.reverse() : notes).forEach((p, i) =>
      pluck(r, n(p), t + i * 0.012, 0.42, { type: "triangle", gain: 0.055 * strum, cutoff: 2600, send: 0.1 }),
    );
  }
  if (inBar === 0) pluck(r, n(chord[0]), t, 0.7, { type: "sine", gain: 0.13 });
  if (inBar === 8) pluck(r, n(chord[0] + 7), t, 0.6, { type: "sine", gain: 0.09 });
  const note = inBar % 2 === 0 ? SUNNY_MELODY[bar][inBar / 2] : null;
  if (note !== null) {
    pluck(r, n(note), t, 0.7, { type: "sine", gain: 0.1, send: 0.3 });
    pluck(r, n(note) * 4, t, 0.12, { type: "sine", gain: 0.025 }); // 실로폰의 "톡"
  }
  if (inBar % 2 === 0) hit(r, t, 0.06, { type: "highpass", freq: 6000, gain: inBar % 8 === 4 ? 0.04 : 0.014 });
}

// ---- 4. 집중 로파이: 느긋한 비트와 건반 (Dm9 → G13 → Cmaj9 → Am7) ----
const LOFI_CHORDS = [
  { keys: [-7, 0, 4, 9], bass: -10 }, // Dm9
  { keys: [-7, -1, 4, 9], bass: -17 }, // G13
  { keys: [-8, -1, 2, 7], bass: -12 }, // Cmaj9
  { keys: [-8, -5, 0, 7], bass: -15 }, // Am7
];
const LOFI_MELODY: Melody = [
  [_, _, 12, _, 9, _, _, 7],
  [_, _, 4, _, _, _, _, _],
  [_, _, 7, _, 11, _, 14, _],
  [12, _, _, _, _, _, _, _],
  [_, _, 16, _, 14, _, 12, _],
  [_, _, 9, _, _, _, 11, _],
  [7, _, _, _, _, _, _, _],
  [_, _, _, _, _, _, _, _],
];

function lofi(r: Rig, s: number, time: number) {
  const totalBar = Math.floor(s / 16);
  const inBar = s % 16;
  const t = time + (inBar % 4 === 2 ? r.step * 0.45 : 0); // 살짝 뒤로 미는 박자
  const chord = LOFI_CHORDS[totalBar % 4];
  if (inBar === 0 || inBar === 10) {
    const soft = inBar === 0 ? 1 : 0.55;
    chord.keys.forEach((p, i) => {
      pluck(r, n(p), t + i * 0.018, 2.4, { type: "triangle", gain: 0.06 * soft, cutoff: 1100, send: 0.3 });
      pluck(r, n(p) * 2, t + i * 0.018, 0.9, { type: "sine", gain: 0.012 * soft, send: 0.2 });
    });
    voice(r, n(chord.bass), t, r.step * (inBar === 0 ? 8 : 5), { type: "sine", gain: 0.12 * soft, attack: 0.02, release: 0.3, cutoff: 400 });
  }
  if (totalBar >= 4 && inBar % 2 === 0) {
    const note = LOFI_MELODY[totalBar % 8][inBar / 2];
    if (note !== null) pluck(r, n(note), t, 1.3, { type: "sine", gain: 0.07, send: 0.4, echo: 0.4 });
  }
  if (totalBar >= 2) {
    if (inBar === 0 || inBar === 7 || inBar === 10) kick(r, t, inBar === 0 ? 0.2 : 0.12);
    if (inBar === 4 || inBar === 12) hit(r, t, 0.14, { type: "bandpass", freq: 1500, gain: 0.07 });
    if (inBar % 2 === 0) hat(r, t, inBar % 4 === 0 ? 0.018 : 0.011);
  }
}

export const TRACKS: Track[] = [
  { id: "synthwave", name: "밤하늘 신스웨이브", desc: "잔잔하고 반짝이는 곡", bpm: 78, level: 0.9, play: synthwave },
  { id: "game", name: "신나는 게임", desc: "통통 튀는 8비트", bpm: 132, level: 1.4, play: game },
  { id: "sunny", name: "맑은 날 산책", desc: "우쿨렐레와 실로폰", bpm: 104, level: 1.4, play: sunny },
  { id: "lofi", name: "집중 로파이", desc: "숙제할 때 좋은 느긋한 비트", bpm: 72, level: 0.9, play: lofi },
];
