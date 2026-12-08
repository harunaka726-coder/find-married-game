import { isAudioMuted } from "./audio";
import { t } from "./i18n";

export type AdBreakType = "start" | "next" | "pause" | "browse" | "reward";

interface AdBreakConfig {
  type: AdBreakType;
  name?: string;
  beforeAd?: () => void;
  afterAd?: () => void;
  adBreakDone?: (info: { breakStatus?: string }) => void;
}

declare global {
  interface Window {
    adsbygoogle: unknown[];
    adBreak?: (config: AdBreakConfig) => void;
    adConfig?: (config: { preloadAdBreaks?: "on" | "auto"; sound?: "on" | "off" }) => void;
  }
}

let interstitialEl: HTMLDivElement | null = null;
let continueBtn: HTMLButtonElement | null = null;
let pendingDone: (() => void) | null = null;
let googleAdShowing = false;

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

function ensureInterstitialDom(): void {
  if (interstitialEl) return;
  interstitialEl = document.createElement("div");
  interstitialEl.id = "interstitial-screen";
  interstitialEl.className = "hidden";
  interstitialEl.innerHTML = `
    <div class="interstitial-card">
      <img class="brand-icon" alt="" width="72" height="72" />
      <div class="interstitial-slot" aria-hidden="true"></div>
      <p class="interstitial-note"></p>
      <button type="button" id="interstitial-continue"></button>
    </div>
  `;
  document.body.appendChild(interstitialEl);
  continueBtn = interstitialEl.querySelector("#interstitial-continue");
  const icon = interstitialEl.querySelector<HTMLImageElement>(".brand-icon");
  if (icon) icon.src = `${import.meta.env.BASE_URL}app-icon.png`;
  continueBtn?.addEventListener("click", () => {
    finishInterstitial();
  });
}

function finishInterstitial(): void {
  const done = pendingDone;
  pendingDone = null;
  googleAdShowing = false;
  if (interstitialEl) {
    interstitialEl.classList.add("hidden");
    interstitialEl.setAttribute("aria-hidden", "true");
  }
  done?.();
}

export function initAds(): void {
  ensureAdBreakApi();
  ensureInterstitialDom();
  window.adConfig?.({
    preloadAdBreaks: "on",
    sound: isAudioMuted() ? "off" : "on",
  });
}

export function syncAdSoundConfig(): void {
  ensureAdBreakApi();
  window.adConfig?.({ sound: isAudioMuted() ? "off" : "on" });
}

/**
 * 次ステージ前のインタースティシャル。
 * AdSense H5 (adBreak) を試し、出ない場合は自前の全画面枠を表示して続行できるようにする。
 * ※ 本番では index.html の ca-pub-XXXXXXXX を実IDに差し替え、data-adbreak-test を外す。
 */
export function showInterstitial(name: string, done: () => void): void {
  ensureAdBreakApi();
  ensureInterstitialDom();
  if (pendingDone) {
    // 二重呼び出し防止
    finishInterstitial();
  }
  pendingDone = done;
  googleAdShowing = false;

  if (interstitialEl && continueBtn) {
    const note = interstitialEl.querySelector(".interstitial-note");
    if (note) note.textContent = t("ads.interstitialHint");
    continueBtn.textContent = t("ads.continue");
    continueBtn.disabled = true;
    interstitialEl.classList.remove("hidden");
    interstitialEl.setAttribute("aria-hidden", "false");
  }

  // すぐ閉じず、最低でも枠を見せる / 広告読み込み待ち
  const enableContinueAt = window.setTimeout(() => {
    if (continueBtn && !googleAdShowing) continueBtn.disabled = false;
  }, 1200);

  const autoContinueAt = window.setTimeout(() => {
    if (!googleAdShowing) finishInterstitial();
  }, 4500);

  try {
    window.adBreak?.({
      type: "next",
      name,
      beforeAd: () => {
        googleAdShowing = true;
        window.clearTimeout(autoContinueAt);
        // Google 側の全画面広告に任せる
        interstitialEl?.classList.add("hidden");
      },
      afterAd: () => {
        googleAdShowing = false;
      },
      adBreakDone: (info) => {
        window.clearTimeout(enableContinueAt);
        window.clearTimeout(autoContinueAt);
        const status = info?.breakStatus ?? "";
        // 広告が出なかった / スキップされた場合は自前枠へ戻すかすぐ続行
        if (status === "viewed" || status === "dismissed") {
          finishInterstitial();
          return;
        }
        if (continueBtn) continueBtn.disabled = false;
        // 少し見せてから自動続行
        window.setTimeout(() => {
          if (pendingDone) finishInterstitial();
        }, 1600);
      },
    });
  } catch {
    window.clearTimeout(enableContinueAt);
    if (continueBtn) continueBtn.disabled = false;
  }
}
