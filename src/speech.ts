import { t } from "./i18n";

export type BubbleKind = "ambient" | "accuse" | "reply-wrong" | "reply-correct";

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

const ACCUSE_KEYS = [
  "speech.accuse.1",
  "speech.accuse.2",
  "speech.accuse.3",
  "speech.accuse.4",
  "speech.accuse.5",
  "speech.accuse.6",
  "speech.accuse.7",
  "speech.accuse.8",
  "speech.accuse.9",
  "speech.accuse.10",
  "speech.accuse.11",
] as const;

const WRONG_KEYS = ["speech.wrong.1", "speech.wrong.2"] as const;
const CORRECT_KEYS = [
  "speech.correct.1",
  "speech.correct.2",
  "speech.correct.3",
  "speech.correct.4",
] as const;

export function pickAmbient(mood?: "train" | "izakaya" | null): string {
  if (mood === "train") return t("speech.ambient.train");
  return pick([t("speech.ambient.generic1"), t("speech.ambient.generic2")]);
}

export function pickAccuse(): string {
  return t(pick(ACCUSE_KEYS));
}

export function pickWrongReply(): string {
  return t(pick(WRONG_KEYS));
}

export function pickCorrectReply(): string {
  return t(pick(CORRECT_KEYS));
}

const layer = (): HTMLElement => {
  const el = document.getElementById("speech-layer");
  if (!el) throw new Error("#speech-layer がありません");
  return el;
};

interface ActiveBubble {
  el: HTMLElement;
  x: number;
  y: number;
  w: number;
  h: number;
}

const activeBubbles: ActiveBubble[] = [];
const BUBBLE_GAP = 12;

function overlaps(a: ActiveBubble, x: number, y: number, w: number, h: number): boolean {
  return !(
    x + w / 2 + BUBBLE_GAP < a.x - a.w / 2 ||
    x - w / 2 - BUBBLE_GAP > a.x + a.w / 2 ||
    y + BUBBLE_GAP < a.y - a.h ||
    y - h - BUBBLE_GAP > a.y
  );
}

function THREE_CLAMP(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/** 既存吹き出しと重ならない位置へずらす (上方向優先) */
function resolveBubblePos(
  preferredX: number,
  preferredY: number,
  w: number,
  h: number,
): { x: number; y: number } {
  const minX = 24 + w / 2;
  const maxX = window.innerWidth - 24 - w / 2;
  const minY = 24 + h;
  const maxY = window.innerHeight - 24;
  let x = THREE_CLAMP(preferredX, minX, maxX);
  let y = THREE_CLAMP(preferredY, minY, maxY);

  const tryOffsets = [0, -1, 1, -2, 2, -3, 3, -4, 4].flatMap((step) => {
    const dy = step * (h + BUBBLE_GAP);
    return [0, -1, 1, -2, 2].map((sx) => ({ dx: sx * (w * 0.35), dy }));
  });

  for (const { dx, dy } of tryOffsets) {
    const nx = THREE_CLAMP(preferredX + dx, minX, maxX);
    const ny = THREE_CLAMP(preferredY + dy, minY, maxY);
    if (!activeBubbles.some((b) => overlaps(b, nx, ny, w, h))) {
      return { x: nx, y: ny };
    }
  }
  return { x, y: Math.max(minY, y - (h + BUBBLE_GAP) * (activeBubbles.length + 1)) };
}

/** 吹き出しを表示。screenX/Y は CSS px (省略時は画面中央寄り) */
export function showSpeechBubble(
  text: string,
  kind: BubbleKind,
  screenX?: number,
  screenY?: number,
  durationMs = 2800,
): void {
  const bubble = document.createElement("div");
  bubble.className = `speech-bubble ${kind}`;
  bubble.textContent = text;
  bubble.style.visibility = "hidden";
  layer().appendChild(bubble);

  const cx = window.innerWidth * 0.5;
  const cy = window.innerHeight * 0.42;
  const preferredX = screenX == null ? cx : screenX * 0.28 + cx * 0.72;
  const preferredY = screenY == null ? cy : screenY * 0.28 + cy * 0.72;

  const rect = bubble.getBoundingClientRect();
  const w = Math.max(rect.width, 120);
  const h = Math.max(rect.height, 44);
  const { x, y } = resolveBubblePos(preferredX, preferredY, w, h);

  bubble.style.left = `${x}px`;
  bubble.style.top = `${y}px`;
  bubble.style.visibility = "";

  const entry: ActiveBubble = { el: bubble, x, y, w, h };
  activeBubbles.push(entry);

  requestAnimationFrame(() => bubble.classList.add("show"));

  window.setTimeout(() => {
    bubble.classList.remove("show");
    bubble.classList.add("hide");
    window.setTimeout(() => {
      bubble.remove();
      const idx = activeBubbles.indexOf(entry);
      if (idx >= 0) activeBubbles.splice(idx, 1);
    }, 280);
  }, durationMs);
}

export function clearSpeechBubbles(): void {
  activeBubbles.length = 0;
  layer().replaceChildren();
}
