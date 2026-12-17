import test from "node:test";
import assert from "node:assert/strict";
import { contactSchema, relatesToOrder, subjects } from "../lib/contact.js";
import { contactUrl, whatsappUrl } from "../lib/whatsapp.js";
import en from "../i18n/en-store.json" with { type: "json" };
import fr from "../i18n/fr-store.json" with { type: "json" };
import ar from "../i18n/ar-store.json" with { type: "json" };

const draft = {
  name: " Test ",
  phone: "0612345678",
  email: " ",
  subject: "tracking",
  message: "  A & B + #?\nأملو 👋  ",
};

test("Moroccan contact numbers and form limits", () => {
  for (const phone of [
    "+212 6 12 34 56 78",
    "00212512345678",
    "212712345678",
    "٠٦١٢٣٤٥٦٧٨",
  ])
    assert.ok(contactSchema.safeParse({ ...draft, phone }).success);
  for (const patch of [
    { name: " " },
    { name: "a" },
    { name: "x".repeat(101) },
    { phone: "+33612345678" },
    { phone: "061234567" },
    { email: "bad" },
    { subject: "unknown" },
    { reference: "x".repeat(51) },
    { message: " ".repeat(12) },
    { message: "x".repeat(1001) },
  ])
    assert.equal(
      contactSchema.safeParse({ ...draft, ...patch }).success,
      false,
    );
  assert.ok(relatesToOrder("tracking"));
  assert.ok(!relatesToOrder("product"));
});

for (const { contact: copy } of [fr, ar, en]) {
  test(copy.title, () => {
    assert.deepEqual(Object.keys(copy.subjects), subjects);
    const data = contactSchema.parse(draft);
    const url = contactUrl(data, copy);
    const text = new URL(url).searchParams.get("text");
    assert.equal(url, whatsappUrl + "?text=" + encodeURIComponent(text));
    assert.ok(text.includes("A & B + #?\nأملو 👋"));
    assert.ok(text.includes(copy.subjects.tracking));
    assert.ok(!text.includes("📧") && !text.includes("📦"));
    const full = decodeURIComponent(
      contactUrl(
        { ...data, email: "test@example.com", reference: "#AM-1048" },
        copy,
      ),
    );
    assert.ok(full.includes("test@example.com") && full.includes("#AM-1048"));
  });
}
