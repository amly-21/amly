import frHome from "./fr-home.json";
import arHome from "./ar-home.json";
import frStore from "./fr-store.json";
import arStore from "./ar-store.json";
import frFilm from "./fr-film.json";
import arFilm from "./ar-film.json";

import frAdmin from "./fr-admin.json";
import arAdmin from "./ar-admin.json";
import frCatalog from "./fr-catalog.json";
import arCatalog from "./ar-catalog.json";

export const languageStorageKey = "amlou-language";
export const dictionaries = {
  fr: { ...frStore, home: frHome, film: frFilm, admin: frAdmin, catalog: frCatalog },
  ar: { ...arStore, home: arHome, film: arFilm, admin: arAdmin, catalog: arCatalog },
};

const numberFormats = {
  fr: new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 0 }),
  ar: new Intl.NumberFormat("ar-MA-u-nu-latn", { maximumFractionDigits: 0 }),
};

export function formatNumber(locale, number) {
  return numberFormats[locale].format(number);
}

export function formatWeight(locale, grams, unit) {
  if (unit === "ML") return `${formatNumber(locale, grams)}\u00a0${locale === "ar" ? "مل" : "ml"}`;
  const { kilogram, gram } = dictionaries[locale].film.packaging;
  return grams >= 1000 && grams % 1000 === 0
    ? `${formatNumber(locale, grams / 1000)}\u00a0${kilogram}`
    : `${formatNumber(locale, grams)}\u00a0${gram}`;
}

const priceFormats = {
  fr: new Intl.NumberFormat("fr-MA", { maximumFractionDigits: 2 }),
  ar: new Intl.NumberFormat("ar-MA-u-nu-latn", { maximumFractionDigits: 2 }),
};

export function formatPrice(locale, amount) {
  return `${priceFormats[locale].format(amount)}\u00a0${dictionaries[locale].film.packaging.currency}`;
}

export function interpolate(message, values) {
  return message.replace(/\{(\w+)\}/g, (_, key) => values[key]);
}
