"use client";

import { usePathname } from "next/navigation";
import { createContext, useContext, useLayoutEffect, useState } from "react";
import { dictionaries, languageStorageKey } from "./locale";

const LanguageContext = createContext(null);

function applyLanguage(locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}

function applyMetadata(locale, path) {
  const copy = dictionaries[locale][path === "/contact/" || path === "/contact" ? "contact" : "film"];
  document.title = copy.title;
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute("content", copy.description);
}

export function LanguageProvider({ children }) {
  const [locale, setLocale] = useState("fr");
  const path = usePathname();
  useLayoutEffect(() => applyMetadata(locale, path), [locale, path]);

  useLayoutEffect(() => {
    window.stopEarlyLanguageClicks?.();
    function restore() {
      let next = document.documentElement.lang;
      try {
        next = localStorage.getItem(languageStorageKey) ?? next;
      } catch {}
      next = next === "ar" ? "ar" : "fr";
      applyLanguage(next);
      setLocale(next);
    }
    restore();
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  function changeLanguage(next) {
    applyLanguage(next);
    setLocale(next);
    try {
      localStorage.setItem(languageStorageKey, next);
    } catch {}
  }

  return (
    <LanguageContext.Provider
      value={{ locale, t: dictionaries[locale], changeLanguage }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function LanguageSwitcher() {
  const { locale, t, changeLanguage } = useLanguage();
  return (
    <div
      className="language-switcher"
      role="group"
      aria-label={t.header.language}
      dir="ltr"
    >
      <button
        type="button"
        lang="ar"
        dir="rtl"
        aria-pressed={locale === "ar"}
        onClick={() => changeLanguage("ar")}
      >
        العربية
      </button>
      <span aria-hidden="true">/</span>
      <button
        type="button"
        lang="fr"
        aria-pressed={locale === "fr"}
        onClick={() => changeLanguage("fr")}
      >
        Français
      </button>
    </div>
  );
}
