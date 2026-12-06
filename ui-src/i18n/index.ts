// Frontend i18n entry: one i18next instance shared by the React tree and by
// non-component modules (stores / wsHandlers call t() directly, no hook).
// main.tsx awaits initI18n() before the first render; a language switch re-mounts
// the tree (<App key={lang}>), so components re-read strings as they render.
// Settings-schema copy is NOT stored here — see locales/settings-zh-CN.ts.
import i18next, { type BackendModule, type ReadCallback, type Resource } from "i18next";
import { initReactI18next } from "react-i18next";

export type AppLang = "zh-CN" | "en";

export function detectLang(stored: unknown): AppLang {
  if (stored === "zh-CN" || stored === "en") return stored;
  const nav = typeof navigator !== "undefined" ? navigator.language : "zh-CN";
  return nav.toLowerCase().startsWith("zh") ? "zh-CN" : "en";
}

// Language packs are code-split: statically bundling both locales put ~267KB
// of strings in the startup closure while every session reads only one. The
// custom backend routes init AND i18next.changeLanguage through the same lazy
// import, so existing changeLanguage callers need no changes.
const PACK_LOADERS: Record<AppLang, () => Promise<{ default: Resource }>> = {
  "zh-CN": () => import("./locales/zh-CN"),
  en: () => import("./locales/en"),
};

const lazyPackBackend: BackendModule = {
  type: "backend",
  init: () => {},
  read: (language: string, _namespace: string, callback: ReadCallback) => {
    const load = PACK_LOADERS[language as AppLang];
    if (!load) {
      callback(new Error(`no language pack for '${language}'`), null);
      return;
    }
    void load().then(
      (mod) => callback(null, mod.default),
      (err) => callback(err, null),
    );
  },
};


// Call exactly once per process start and await it before rendering. Language
// switches go through i18next.changeLanguage, served by the same backend.
// fallbackLng is off because check:i18n-keys enforces key parity between the
// two packs, and a fallback would eagerly pull the other language's chunk.
export async function initI18n(lang: AppLang): Promise<void> {
  await i18next
    .use(lazyPackBackend)
    .use(initReactI18next)
    .init({
      lng: lang,
      fallbackLng: false,
      load: "currentOnly",
      // React already escapes interpolated values.
      interpolation: { escapeValue: false },
    });
}

export function t(key: string, options?: Record<string, unknown>): string {
  return i18next.t(key, options);
}

export default i18next;
