// Match the original copy exactly so edited catalog text never gets a stale translation.
const english = new Map([
  ["Amlou aux amandes", "Almond amlou"],
  ["Amandes, huile d’argan et miel d’eucalyptus.", "Almonds, argan oil and eucalyptus honey."],
  ["Miel de thym", "Thyme honey"],
  ["Un miel aux notes herbacées et intenses.", "Honey with bold herbal notes."],
  ["Miel d’euphorbe", "Euphorbia honey"],
  ["Un miel au goût puissant et légèrement piquant.", "A robust honey with a slightly spicy finish."],
  ["Miel d’eucalyptus", "Eucalyptus honey"],
  ["Un miel aux notes fraîches d’eucalyptus.", "Honey with fresh notes of eucalyptus."],
  ["Miel de jujubier", "Jujube honey"],
  ["Un miel de fleurs de jujubier aux notes douces.", "A mild honey from jujube blossoms."],
  ["Huile d’argan alimentaire", "Culinary argan oil"],
  ["À déguster avec du pain ou en filet sur vos plats.", "Enjoy with bread or drizzle over your favourite dishes."],
]);

export function productText(record, locale, field = "title") {
  if (!record) return;
  if (locale === "ar") return record[field + "Ar"];
  const source = record[field + "Fr"];
  if (locale !== "en" || !source) return source;
  if (field === "alt" && source.endsWith(" — présentation")) {
    const name = english.get(source.slice(0, -" — présentation".length));
    if (name) return name + " — product display";
  }
  return english.get(source) ?? source;
}
