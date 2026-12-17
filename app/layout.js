import ActionDialogProvider from "../components/ActionDialog";
import "@fontsource-variable/noto-sans-arabic";
import "@fontsource-variable/noto-naskh-arabic";
import "./globals.css";
import { LanguageProvider } from "../i18n/LanguageProvider";
import { dictionaries, languages, languageStorageKey } from "../i18n/locale";

export const metadata = {
  title: dictionaries.fr.metadata.title,
  description: dictionaries.fr.metadata.description,
};
export const viewport = { themeColor: "#ffe8c4" };

const restoreLanguage = `
(() => {
  const key = ${JSON.stringify(languageStorageKey)};
  const supported = ${JSON.stringify(Object.keys(languages))};
  const root = document.documentElement;
  function apply(lang) {
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
  }
  try {
    const saved = localStorage.getItem(key);
    if (supported.includes(saved)) apply(saved);
  } catch {}

  // The server-rendered switch can receive clicks before React attaches.
  function earlyClick(event) {
    const button = event.target.closest?.(".language-switcher button[lang]");
    if (!button || !supported.includes(button.lang)) return;
    apply(button.lang);
    try { localStorage.setItem(key, button.lang); } catch {}
  }
  document.addEventListener("click", earlyClick, true);
  window.stopEarlyLanguageClicks = () => {
    document.removeEventListener("click", earlyClick, true);
    delete window.stopEarlyLanguageClicks;
  };
})();
`;

export default function Layout({ children }) {
  return (
    <html data-scroll-behavior="smooth" lang="fr" dir="ltr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: restoreLanguage }} />
      </head>
      <body>
        <div className="amly-progress" aria-hidden="true" />
        <LanguageProvider><ActionDialogProvider>{children}</ActionDialogProvider></LanguageProvider>
      </body>
    </html>
  );
}
