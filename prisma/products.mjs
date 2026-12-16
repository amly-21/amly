const products = [
  ["amlou-aux-amandes", "AMLOU", "Amlou aux amandes", "أملو باللوز", "Amandes, huile d’argan et miel d’eucalyptus.", "لوز وزيت أركان وعسل الكاليتوس.", [[500, 120], [700, 170]]],
  ["miel-de-thym", "HONEY", "Miel de thym", "عسل الزعتر", "Un miel aux notes herbacées et intenses.", "عسل بنكهة الزعتر العطرية القوية.", [[500, 215], [1000, 400]]],
  ["miel-euphorbe", "HONEY", "Miel d’euphorbe", "عسل الدغموس", "Un miel au goût puissant et légèrement piquant.", "عسل بمذاق قوي وحار قليلاً.", [[500, 160], [1000, 300]]],
  ["miel-eucalyptus", "HONEY", "Miel d’eucalyptus", "عسل الكاليتوس", "Un miel aux notes fraîches d’eucalyptus.", "عسل بنكهة الكاليتوس المنعشة.", [[500, 100], [1000, 200]]],
  ["miel-de-jujubier", "HONEY", "Miel de jujubier", "عسل السدر", "Un miel de fleurs de jujubier aux notes douces.", "عسل من أزهار السدر بمذاق ناعم.", [[500, 130], [1000, 250]]],
  ["huile-argan", "OIL", "Huile d’argan alimentaire", "زيت أركان الغذائي", "À déguster avec du pain ou en filet sur vos plats.", "للتذوق مع الخبز أو لإضافة نكهة لأطباقكم.", [[250, 160], [500, 320]]],
];

export async function addProducts(db) {
  await db.$transaction(async (tx) => {
    for (const [slug, category, titleFr, titleAr, descriptionFr, descriptionAr, sizes] of products) {
      await tx.product.upsert({
        where: { slug }, update: {},
        create: {
          slug, category, titleFr, titleAr, descriptionFr, descriptionAr, status: "PUBLISHED",
          variants: { create: sizes.map(([grams, price]) => ({
            sku: `${slug.toUpperCase()}-${grams}`, grams, price, stock: 0,
            sizeValue: grams === 1000 ? 1 : grams,
            sizeUnit: category === "OIL" ? "ML" : grams === 1000 ? "KG" : "G",
          })) },
        },
      });
    }
  }, { timeout: 90000 });
}
