import "./style.css";
import {
  getLangSetting,
  initI18n,
  onLangChange,
  setLangSetting,
  t,
  type LangSetting,
} from "./i18n";
import { PRIVACY_POLICY_URL } from "./site";

function applyI18n(): void {
  document.title = t("howto.pageTitle");
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (!key) return;
    el.textContent = t(key);
  });
  const langBtn = document.getElementById("lang-button");
  if (langBtn) langBtn.setAttribute("aria-label", t("nav.lang"));
  document.querySelectorAll<HTMLAnchorElement>('a[href*="privacy-policy"]').forEach((a) => {
    a.href = PRIVACY_POLICY_URL;
  });
}

function setupLangMenu(): void {
  const button = document.getElementById("lang-button");
  const dropdown = document.getElementById("lang-dropdown");
  if (!button || !dropdown) return;

  const syncSelected = () => {
    const current = getLangSetting();
    dropdown.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((btn) => {
      btn.setAttribute("aria-selected", btn.dataset.lang === current ? "true" : "false");
    });
  };

  button.addEventListener("click", (event) => {
    event.stopPropagation();
    const open = dropdown.classList.toggle("hidden") === false;
    button.setAttribute("aria-expanded", open ? "true" : "false");
  });

  dropdown.querySelectorAll<HTMLButtonElement>("[data-lang]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lang = btn.dataset.lang as LangSetting;
      setLangSetting(lang);
      dropdown.classList.add("hidden");
      button.setAttribute("aria-expanded", "false");
      syncSelected();
    });
  });

  document.addEventListener("click", () => {
    dropdown.classList.add("hidden");
    button.setAttribute("aria-expanded", "false");
  });

  syncSelected();
}

initI18n();
applyI18n();
setupLangMenu();
onLangChange(applyI18n);
