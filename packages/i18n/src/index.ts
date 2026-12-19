import { createInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import hi from "./hi.json";

export const resources = { en: { translation: en }, hi: { translation: hi } };
export type Language = keyof typeof resources;

export function createI18n(language: Language = "en") {
  const instance = createInstance();
  const ready = instance.use(initReactI18next).init({
    resources,
    lng: language,
    fallbackLng: "en",
    supportedLngs: ["en", "hi"],
    interpolation: { escapeValue: false },
  });
  return { i18n: instance, ready };
}

const setup = createI18n();
export const i18n = setup.i18n;
export const i18nReady = setup.ready;
export { useTranslation, I18nextProvider } from "react-i18next";
