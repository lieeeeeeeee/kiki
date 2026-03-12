export const DEFAULT_LOCALE = "en";

const SUPPORTED_LOCALES = new Set(["en", "ja"]);
const cache = new Map();

function normalizeLocale(locale) {
  const normalized = String(locale ?? DEFAULT_LOCALE).toLowerCase().split("-")[0];
  return SUPPORTED_LOCALES.has(normalized) ? normalized : DEFAULT_LOCALE;
}

function getValue(messages, key) {
  return key.split(".").reduce((value, part) => value?.[part], messages);
}

function interpolate(template, vars = {}) {
  return String(template).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key) => vars[key] ?? "");
}

function deepMerge(target, source) {
  const output = { ...target };

  Object.entries(source).forEach(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      output[key] = deepMerge(output[key] ?? {}, value);
      return;
    }

    output[key] = value;
  });

  return output;
}

async function loadMessages(locale, namespace) {
  const normalizedLocale = normalizeLocale(locale);
  const cacheKey = `${normalizedLocale}:${namespace}`;

  if (cache.has(cacheKey)) {
    return cache.get(cacheKey);
  }

  const url = new URL(`../../locales/${normalizedLocale}/${namespace}.json`, import.meta.url);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to load locale file: ${normalizedLocale}/${namespace}`);
  }

  const messages = await response.json();
  cache.set(cacheKey, messages);
  return messages;
}

export async function createI18n({ locale = DEFAULT_LOCALE, namespaces = [] }) {
  const fallbackLocale = DEFAULT_LOCALE;
  let currentLocale = normalizeLocale(locale);
  let fallbackMessages = {};
  let currentMessages = {};

  async function loadLocaleMessages(nextLocale) {
    const localeMessages = await Promise.all(
      namespaces.map((namespace) => loadMessages(nextLocale, namespace)),
    );

    return localeMessages.reduce((merged, messages) => deepMerge(merged, messages), {});
  }

  function translate(key, vars = {}) {
    const template =
      getValue(currentMessages, key) ?? getValue(fallbackMessages, key) ?? key;
    return interpolate(template, vars);
  }

  function apply(root = document) {
    document.documentElement.lang = currentLocale;
    document.documentElement.dir = "ltr";

    root.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = translate(element.dataset.i18n);
    });

    root.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
      element.setAttribute(
        "placeholder",
        translate(element.dataset.i18nPlaceholder),
      );
    });

    root.querySelectorAll("[data-i18n-title]").forEach((element) => {
      element.setAttribute("title", translate(element.dataset.i18nTitle));
    });

    const titleKey = document.documentElement.dataset.i18nTitle;
    if (titleKey) {
      document.title = translate(titleKey);
    }
  }

  fallbackMessages = await loadLocaleMessages(fallbackLocale);
  currentMessages =
    currentLocale === fallbackLocale
      ? fallbackMessages
      : deepMerge(fallbackMessages, await loadLocaleMessages(currentLocale));

  return {
    apply,
    get locale() {
      return currentLocale;
    },
    t: translate,
    async setLocale(nextLocale) {
      currentLocale = normalizeLocale(nextLocale);
      currentMessages =
        currentLocale === fallbackLocale
          ? fallbackMessages
          : deepMerge(fallbackMessages, await loadLocaleMessages(currentLocale));
    },
  };
}
