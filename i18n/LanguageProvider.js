"use client";

import { usePathname } from "next/navigation";
import { Fragment, createContext, useContext, useLayoutEffect, useState } from "react";
import { dictionaries, languages, languageStorageKey } from "./locale";

const LanguageContext = createContext(null);

function applyLanguage(locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}

function applyMetadata(locale, path) {
  const copy = dictionaries[locale][path === "/contact/" || path === "/contact" ? "contact" : "metadata"];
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
      if (!Object.hasOwn(languages, next)) next = "fr";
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
      {Object.entries(languages).map(([code, label], index) => (
        <Fragment key={code}>
          {index > 0 && <span aria-hidden="true">/</span>}
          <button
            type="button"
            lang={code}
            dir={code === "ar" ? "rtl" : "ltr"}
            aria-label={label}
            aria-pressed={locale === code}
            onClick={() => changeLanguage(code)}
          >
            <span className="language-name">{label}</span>
            <span className="language-code">{code.toUpperCase()}</span>
          </button>
        </Fragment>
      ))}
    </div>
  );
}
