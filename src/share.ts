import { APP_NAME, PUBLIC_SITE_URL } from "./site";
import { t } from "./i18n";

export interface ShareResultPayload {
  stageLabel: string;
  statusLabel: string;
  /** clear のときだけ */
  timeLabel?: string;
  isClear: boolean;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function buildShareResultText(payload: ShareResultPayload): string {
  const result = payload.isClear
    ? t("share.cardResultClear", {
        stage: payload.stageLabel,
        time: payload.timeLabel ?? "",
      })
    : t("share.cardResultFail", {
        stage: payload.stageLabel,
        status: payload.statusLabel,
      });
  return t("share.text", { result, url: PUBLIC_SITE_URL });
}

export function createShareCardBlob(payload: ShareResultPayload): Promise<Blob> {
  const width = 1200;
  const height = 630;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("canvas unsupported"));

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, "#12151c");
  grad.addColorStop(0.45, "#1c1524");
  grad.addColorStop(1, "#0e1016");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(168, 199, 250, 0.12)";
  ctx.beginPath();
  ctx.ellipse(width * 0.75, height * 0.2, 280, 160, 0, 0, Math.PI * 2);
  ctx.fill();

  roundRect(ctx, 64, 64, width - 128, height - 128, 36);
  ctx.fillStyle = "rgba(28, 27, 31, 0.88)";
  ctx.fill();

  ctx.fillStyle = "#a8c7fa";
  ctx.font = "700 42px Roboto, Noto Sans JP, sans-serif";
  ctx.fillText(APP_NAME, 110, 160);

  ctx.fillStyle = "#e5e1e6";
  ctx.font = "600 54px Roboto, Noto Sans JP, sans-serif";
  const headline = payload.isClear
    ? t("share.cardResultClear", {
        stage: payload.stageLabel,
        time: payload.timeLabel ?? "",
      })
    : t("share.cardResultFail", {
        stage: payload.stageLabel,
        status: payload.statusLabel,
      });
  wrapText(ctx, headline, 110, 260, width - 220, 64);

  ctx.fillStyle = "#c9c5ca";
  ctx.font = "400 28px Roboto, Noto Sans JP, sans-serif";
  ctx.fillText(PUBLIC_SITE_URL, 110, height - 120);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("toBlob failed"));
      else resolve(blob);
    }, "image/png");
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
): void {
  let line = "";
  let cy = y;
  for (const ch of text) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cy);
      line = ch;
      cy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cy);
}

export async function shareStageResult(payload: ShareResultPayload): Promise<void> {
  const text = buildShareResultText(payload);
  const blob = await createShareCardBlob(payload);
  const file = new File([blob], "married-hunt-result.png", { type: "image/png" });

  if (navigator.share && navigator.canShare?.({ files: [file], text, title: APP_NAME })) {
    await navigator.share({ files: [file], text, title: APP_NAME, url: PUBLIC_SITE_URL });
    return;
  }
  if (navigator.share) {
    await navigator.share({ text, title: APP_NAME, url: PUBLIC_SITE_URL });
  }

  try {
    await navigator.clipboard.writeText(text);
  } catch {
    /* ignore */
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "married-hunt-result.png";
  a.click();
  URL.revokeObjectURL(url);
}
