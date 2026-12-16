import { addProducts } from "./products.mjs";
import "dotenv/config";
import { createPrisma } from "../lib/prisma.js";
import fr from "../i18n/fr-store.json" with { type: "json" };
import ar from "../i18n/ar-store.json" with { type: "json" };
import { credentials, defaultUsername, username } from "../lib/rules.js";
import { hashPassword } from "../lib/password.js";

const db = createPrisma();
try {
  if (process.env.ADMIN_EMAIL || process.env.ADMIN_PASSWORD) {
    const parsed = credentials.safeParse({ email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
    if (!parsed.success || parsed.data.password.length < 14) {
      console.error("Set a valid ADMIN_EMAIL and an ADMIN_PASSWORD of at least 14 characters.");
      process.exitCode = 1;
    } else {
      const { email, password } = parsed.data;
      if (!(await db.admin.findUnique({ where: { email } }))) {
        const handle = username.safeParse(process.env.ADMIN_USERNAME || defaultUsername(email));
        if (!handle.success || await db.admin.findUnique({ where: { username: handle.data } })) {
          throw new Error("Choose a unique ADMIN_USERNAME of 3–32 letters, digits, dots, underscores or hyphens.");
        }
        await db.admin.upsert({ where: { email }, update: {}, create: { email, username: handle.data, passwordHash: await hashPassword(password) } });
      }
    }
  }
  if (!process.exitCode) {
    for (const [slug, grams, price] of [["decouverte", 250, 85], ["signature", 500, 155], ["famille", 1000, 285]]) {
      await db.product.upsert({
        where: { slug },
        update: {},
        create: {
          slug, status: "PUBLISHED", featured: slug === "signature",
          titleFr: fr.products[slug].name, titleAr: ar.products[slug].name,
          descriptionFr: fr.products[slug].note, descriptionAr: ar.products[slug].note,
          variants: { create: {
            sku: `AMLOU-${grams}`, grams, price, stock: 20,
            sizeValue: grams === 1000 ? 1 : grams,
            sizeUnit: grams === 1000 ? "KG" : "G",
          } },
        },
      });
    }
    await addProducts(db);
    console.log("Amlou catalog seed complete.");
  }
} catch (error) {
  console.error(error.message?.startsWith("Choose a unique ADMIN_USERNAME") ? error.message : "Catalog seed failed. Check the database connection and migrations.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
