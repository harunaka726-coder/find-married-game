import { isAudioMuted } from "./audio";

export type AdBreakType = "start" | "next" | "pause" | "browse" | "reward";

interface AdBreakConfig {
  type: AdBreakType;
  name?: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  adBreakDone?: (info: { breakStatus: string }) => void;
}

declare global {
  interface Window {
    adsbygoogle: unknown[];
    adBreak?: (config: AdBreakConfig) => void;
    adConfig?: (config: { preloadAdBreaks?: "on" | "auto"; sound?: "on" | "off" }) => void;
  }
}

function ensureAdBreakApi(): void {
  window.adsbygoogle = window.adsbygoogle || [];
  if (typeof window.adBreak !== "function") {
    window.adBreak = (o) => {
      window.adsbygoogle.push(o);
    };
  }
  if (typeof window.adConfig !== "function") {
    window.adConfig = (o) => {
      window.adsbygoogle.push(o);
    };
  }
}

export function initAds(): void {
  ensureAdBreakApi();
  window.adConfig?.({
    preloadAdBreaks: "on",
    sound: isAudioMuted() ? "off" : "on",
  });
}

export function syncAdSoundConfig(): void {
  ensureAdBreakApi();
  window.adConfig?.({ sound: isAudioMuted() ? "off" : "on" });
}

/** 次ステージ遷移などのインタースティシャル。広告の有無にかかわらず done が呼ばれる */
export function showInterstitial(name: string, done: () => void): void {
  ensureAdBreakApi();
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    done();
  };

  // API 未応答時の保険。広告表示が始まったら beforeAd で解除
  let fallback = window.setTimeout(finish, 900);

  try {
    window.adBreak?.({
      type: "next",
      name,
      beforeAd: () => {
        window.clearTimeout(fallback);
      },
      afterAd: () => {},
      adBreakDone: () => {
        window.clearTimeout(fallback);
        finish();
      },
    });
  } catch {
    window.clearTimeout(fallback);
    finish();
  }
}
