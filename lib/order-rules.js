import { z } from "zod";
import { cartLimit, id } from "./rules.js";

export const statuses = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED", "CANCELLED"];
export const orderStatus = z.enum(statuses);
export const statusChange = z.object({ from: orderStatus, to: orderStatus })
  .refine(({ from, to }) => from !== to);
export const phone = z.string().trim().max(25).regex(/^\+?[0-9٠-٩ ()-]+$/)
  .refine((value) => /^[0-9٠-٩]{8,15}$/.test(value.replace(/[+ ()-]/g, "")));
export const checkout = z.object({
  requestId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  phone,
  address: z.string().trim().min(1).max(400),
  lines: z.array(z.object({
    id, qty: z.number().int().min(1).max(cartLimit), cents: z.number().int().positive(),
  })).min(1).max(100).refine((items) => new Set(items.map((item) => item.id)).size === items.length),
});
