import { z } from "zod";

export const subjects = [
  "product",
  "tracking",
  "delivery",
  "change",
  "complaint",
  "wholesale",
  "other",
];
export const relatesToOrder = (subject) =>
  ["tracking", "delivery", "change", "complaint"].includes(subject);

export const contactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .refine((value) => {
      const digits = value
        .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
        .replace(/[ .()-]/g, "");
      return /^(?:0|(?:\+|00)?212)[567]\d{8}$/.test(digits);
    }),
  email: z
    .string()
    .trim()
    .pipe(z.union([z.literal(""), z.email()])),
  subject: z.enum(subjects),
  reference: z.string().trim().max(50).optional(),
  message: z.string().trim().min(10).max(1000),
});
