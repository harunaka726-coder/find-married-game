/** Web Audio で合成する簡易効果音 + ステージ環境音 (MP3) */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let ambientKind: "train" | "izakaya" | null = null;
let ambientEl: HTMLAudioElement | null = null;
let weddingEl: HTMLAudioElement | null = null;
let muted = false;

const AMBIENT_VOLUME = 0.3;
const AMBIENT_FILES: Record<"train" | "izakaya", string> = {
  train: "audio/train.mp3",
  izakaya: "audio/izakaya.mp3",
};

function getCtx(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.35;
    master.connect(ctx.destination);
  }
  return ctx;
}

function applyMuteState(): void {
  if (master) master.gain.value = muted ? 0 : 0.35;
  if (ambientEl) ambientEl.volume = muted ? 0 : AMBIENT_VOLUME;
  if (weddingEl) weddingEl.volume = muted ? 0 : 0.55;
}

/** ブラウザの自動再生制限を解除 (最初のユーザー操作で呼ぶ) */
export function unlockAudio(): void {
  const audio = getCtx();
  if (audio.state === "suspended") void audio.resume();
  if (!weddingEl) {
    weddingEl = new Audio(`${import.meta.env.BASE_URL}audio/wedding-march.mp3`);
    weddingEl.preload = "auto";
    weddingEl.loop = true;
  }
}

export function isAudioMuted(): boolean {
  return muted;
}

export function setAudioMuted(next: boolean): void {
  muted = next;
  applyMuteState();
}

export function toggleAudioMuted(): boolean {
  setAudioMuted(!muted);
  return muted;
}

function tone(
  frequency: number,
  duration: number,
  options: {
    type?: OscillatorType;
    volume?: number;
    attack?: number;
    slideTo?: number;
    delay?: number;
  } = {},
): void {
  const audio = getCtx();
  if (!master) return;
  const { type = "sine", volume = 0.4, attack = 0.01, slideTo, delay = 0 } = options;
  const t0 = audio.currentTime + delay;

  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, t0);
  if (slideTo !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
  }

  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);

  osc.connect(gain);
  gain.connect(master);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

/** 正解: 明るい上昇音 */
export function playCorrect(): void {
  unlockAudio();
  tone(523.25, 0.12, { type: "triangle", volume: 0.28 });
  tone(659.25, 0.14, { type: "triangle", volume: 0.28, delay: 0.08 });
  tone(783.99, 0.22, { type: "triangle", volume: 0.32, delay: 0.16 });
}

/** 不正解: 低い下降音 */
export function playWrong(): void {
  unlockAudio();
  tone(220, 0.18, { type: "square", volume: 0.18, slideTo: 110 });
  tone(140, 0.28, { type: "sawtooth", volume: 0.12, delay: 0.05, slideTo: 70 });
}

/** 残り時間の警告チック */
export function playTimeTick(urgent: boolean): void {
  unlockAudio();
  if (urgent) {
    tone(980, 0.07, { type: "square", volume: 0.22 });
    tone(720, 0.08, { type: "square", volume: 0.16, delay: 0.09 });
  } else {
    tone(640, 0.06, { type: "triangle", volume: 0.16 });
  }
}

/** 時間切れ */
export function playTimeout(): void {
  unlockAudio();
  tone(300, 0.35, { type: "sawtooth", volume: 0.2, slideTo: 60 });
}

/** 既婚者をバシッと叩く音 */
export function playSmack(): void {
  unlockAudio();
  const audio = getCtx();
  if (!master) return;
  const t0 = audio.currentTime;

  tone(90, 0.09, { type: "square", volume: 0.35, slideTo: 40 });
  tone(180, 0.07, { type: "sawtooth", volume: 0.22, delay: 0.02, slideTo: 70 });

  const bufferSize = Math.floor(audio.sampleRate * 0.08);
  const buffer = audio.createBuffer(1, bufferSize, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  const noise = audio.createBufferSource();
  noise.buffer = buffer;
  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.45, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.1);
  noise.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  noise.start(t0);
  noise.stop(t0 + 0.12);
}

/** ワーグナー風・結婚行進曲 (MIDI→MP3)。クリア／エンディング中はループ */
export function playWeddingMarch(): void {
  unlockAudio();
  if (!weddingEl) return;
  weddingEl.loop = true;
  weddingEl.currentTime = 0;
  weddingEl.volume = muted ? 0 : 0.55;
  void weddingEl.play().catch(() => {
    /* 自動再生失敗時は無視 */
  });
}

export function stopWeddingMarch(): void {
  if (!weddingEl) return;
  weddingEl.loop = false;
  weddingEl.pause();
  weddingEl.currentTime = 0;
}

function stopAmbientInternal(): void {
  if (ambientEl) {
    ambientEl.pause();
    ambientEl.currentTime = 0;
  }
  ambientKind = null;
}

function ensureAmbientEl(kind: "train" | "izakaya"): HTMLAudioElement {
  const src = `${import.meta.env.BASE_URL}${AMBIENT_FILES[kind]}`;
  if (!ambientEl) {
    ambientEl = new Audio();
    ambientEl.preload = "auto";
    ambientEl.loop = true;
  }
  if (ambientEl.dataset.kind !== kind) {
    ambientEl.src = src;
    ambientEl.dataset.kind = kind;
  }
  ambientEl.loop = true;
  ambientEl.volume = muted ? 0 : AMBIENT_VOLUME;
  return ambientEl;
}

export function setStageAmbient(kind: "none" | "train" | "izakaya"): void {
  unlockAudio();
  if (kind === "none") {
    stopAmbientInternal();
    return;
  }
  if (kind === ambientKind && ambientEl && !ambientEl.paused) return;

  stopAmbientInternal();
  ambientKind = kind;
  const el = ensureAmbientEl(kind);
  void el.play().catch(() => {
    /* 自動再生失敗時は無視 */
  });
}

export function stopStageAmbient(): void {
  stopAmbientInternal();
}
