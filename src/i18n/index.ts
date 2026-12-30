import { useSyncExternalStore } from "react";
import dayjs from "dayjs";
import "dayjs/locale/en";
import "dayjs/locale/hi";

import { en } from "./locales/en";
import type { TranslationKey } from "./locales/en";
import { hi } from "./locales/hi";

export type Locale = "en" | "hi";

export const LOCALES: ReadonlyArray<{
  code: Locale;
  label: string;
  tmdbLanguage: string;
  dir: "ltr" | "rtl";
}> = [
  { code: "en", label: "English", tmdbLanguage: "en-US", dir: "ltr" },
  { code: "hi", label: "हिन्दी", tmdbLanguage: "hi-IN", dir: "ltr" },
];

const STORAGE_KEY = "enow:locale";
const DEFAULT_LOCALE: Locale = "en";
const catalogs: Record<Locale, Record<TranslationKey, string>> = { en, hi };

type PluralKey = TranslationKey extends infer Key
  ? Key extends `${infer Base}_one`
    ? Base
    : never
  : never;

type TParams = Record<string, string | number>;

const isLocale = (value: unknown): value is Locale =>
  value === "en" || value === "hi";

const detectLocale = (): Locale => {
  if (typeof window === "undefined") return DEFAULT_LOCALE;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLocale(stored)) return stored;
  } catch {
    // Storage can be unavailable in private or restricted browsing contexts.
  }

  const languages =
    typeof navigator !== "undefined"
      ? [...(navigator.languages ?? []), navigator.language]
      : [];
  for (const language of languages) {
    if (typeof language !== "string") continue;
    const primary = language.toLowerCase().split("-")[0];
    if (isLocale(primary)) return primary;
  }

  return DEFAULT_LOCALE;
};

let currentLocale: Locale = detectLocale();
const listeners = new Set<() => void>();
const pluralRules = new Map<Locale, Intl.PluralRules>();

const applyLocale = (locale: Locale) => {
  dayjs.locale(locale);
  if (typeof document === "undefined") return;
  const meta = LOCALES.find((item) => item.code === locale) ?? LOCALES[0];
  document.documentElement.lang = locale;
  document.documentElement.dir = meta.dir;
};

const notify = () => {
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

const interpolate = (template: string, params?: TParams): string => {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
};

const lookup = (locale: Locale, key: string): string | undefined => {
  const catalog = catalogs[locale] as Record<string, string>;
  return catalog[key];
};

const translate = (locale: Locale, key: TranslationKey, params?: TParams) => {
  const template =
    lookup(locale, key) ?? lookup(DEFAULT_LOCALE, key) ?? String(key);
  return interpolate(template, params);
};

const pluralCategory = (locale: Locale, count: number): Intl.LDMLPluralRule => {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRules.set(locale, rules);
  }
  return rules.select(count);
};

const translatePlural = (
  locale: Locale,
  base: PluralKey,
  count: number,
  params?: TParams
) => {
  const category = pluralCategory(locale, count);
  const candidates = [
    `${base}_${category}`,
    `${base}_other`,
    `${base}_one`,
  ];
  for (const candidate of candidates) {
    const template =
      lookup(locale, candidate) ?? lookup(DEFAULT_LOCALE, candidate);
    if (template) return interpolate(template, { ...params, count });
  }
  return String(base);
};

const applyStoredLocale = () => {
  applyLocale(currentLocale);
};

applyStoredLocale();

export const getLocale = (): Locale => currentLocale;

export const setLocale = (locale: Locale) => {
  if (!isLocale(locale) || locale === currentLocale) {
    if (isLocale(locale)) {
      applyLocale(locale);
      try {
        window.localStorage.setItem(STORAGE_KEY, locale);
      } catch {
        // Ignore storage failures; locale still applies for this session.
      }
    }
    return;
  }

  currentLocale = locale;
  applyLocale(locale);
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Ignore storage failures; locale still applies for this session.
  }
  notify();
};

export const t = (key: TranslationKey, params?: TParams): string =>
  translate(currentLocale, key, params);

export const tp = (
  base: PluralKey,
  count: number,
  params?: TParams
): string => translatePlural(currentLocale, base, count, params);

export const getTmdbLanguage = (locale: Locale = currentLocale): string =>
  (LOCALES.find((item) => item.code === locale) ?? LOCALES[0]).tmdbLanguage;

export const formatNumber = (
  value: number,
  locale: Locale = currentLocale
): string => new Intl.NumberFormat(locale).format(value);

export const useI18n = () => {
  const locale = useSyncExternalStore(
    subscribe,
    getLocale,
    () => DEFAULT_LOCALE as Locale
  );

  return { locale, setLocale, t, tp };
};
