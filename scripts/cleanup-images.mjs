import "dotenv/config";
import { createPrisma } from "../lib/prisma.js";
import { purgeImage } from "../lib/cloudinary.js";

const db = createPrisma();
try {
  const jobs = await db.imageCleanup.findMany({
    where: { availableAt: { lte: new Date() } }, orderBy: { availableAt: "asc" }, take: 100,
  });
  let removed = 0;
  for (const job of jobs) {
    if (await purgeImage(db, job).catch(() => false)) removed++;
  }
  console.log(`Processed ${removed} of ${jobs.length} pending image cleanups.`);
  if (removed !== jobs.length) process.exitCode = 1;
} catch {
  console.error("Image cleanup could not run.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
