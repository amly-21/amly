export function productDefaults({ titleFr = "", titleAr = "" }) {
  const fr = titleFr.trim();
  const ar = titleAr.trim();
  const slug = fr.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae")
    .normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-")
    .slice(0, 100).replace(/^-+|-+$/g, "");
  return {
    slug,
    descriptionFr: fr ? `Découvrez « ${fr} » de la collection AMLY. Choisissez le format qui vous convient.` : "",
    descriptionAr: ar ? `اكتشفوا «${ar}» من تشكيلة AMLY واختاروا الحجم الذي يناسبكم.` : "",
  };
}
