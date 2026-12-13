import "server-only";
import { createPrisma } from "../prisma";

export const db = globalThis.amlouDb ?? createPrisma();
if (process.env.NODE_ENV !== "production") globalThis.amlouDb = db;
