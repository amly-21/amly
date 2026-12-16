import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

const base = process.env.AMLOU_TEST_URL;
const email = process.env.AMLOU_TEST_ADMIN_EMAIL;
const password = process.env.AMLOU_TEST_ADMIN_PASSWORD;
const credentialsReady = base && email && password;

const api = (path = "") => "/api/admin/catalog/" + path;
async function send(path, { method = "GET", cookie, value, origin = base, body, type = "application/json" } = {}) {
  const headers = { ...(origin && { Origin: origin }), ...(cookie && { Cookie: cookie }) };
  if (value !== undefined || body !== undefined) headers["Content-Type"] = type;
  return fetch(new URL(path, base), { method, headers, body: value === undefined ? body : JSON.stringify(value), redirect: "manual" });
}
const cookiePairs = (headers) => headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");

async function login() {
  const response = await send("/api/auth/csrf/");
  const { csrfToken } = await response.json();
  const result = await send("/api/auth/callback/credentials/", {
    method: "POST", cookie: cookiePairs(response.headers), type: "application/x-www-form-urlencoded", body: new URLSearchParams({
      csrfToken, email: email.toUpperCase(), password, callbackUrl: base + "/admin/", json: "true",
    }),
  });
  assert.equal(result.status, 200);
  const cookies = result.headers.getSetCookie();
  assert.ok(cookies.some((cookie) => /session-token=.*HttpOnly/i.test(cookie)), "session cookie is HttpOnly");
  assert.ok(cookies.some((cookie) => /session-token=.*SameSite=Lax/i.test(cookie)), "session cookie is SameSite");
  if (base.startsWith("https:")) assert.ok(cookies.some((cookie) => /session-token=.*Secure/i.test(cookie)));
  return cookiePairs(result.headers);
}

test("guests cannot read private pages or mutate products and images", { skip: !base }, async () => {
  for (const path of ["/admin/", "/admin/products/", "/admin/products/new/"]) {
    const page = await send(path);
    assert.equal(page.status, 307);
    assert.equal(page.headers.get("location"), "/admin/login/");
  }
  for (const [path, method] of [["", "POST"], ["", "DELETE"], ["c123456789abcdefghij12345/images/", "POST"],
    ["c123456789abcdefghij12345/images/c123456789abcdefghij12345/", "DELETE"]]) {
    const response = await send(api(path), { method, value: {} });
    assert.equal(response.status, 403);
  }
});

test("authenticated admin can create, edit, swap variants, publish and archive; quote rejects overstock", { skip: !credentialsReady }, async () => {
  const cookie = await login();
  const overview = await send("/admin/", { cookie });
  assert.equal(overview.status, 200);
  assert.match(await overview.text(), /Vue d’ensemble/);
  const unique = randomUUID().slice(0, 8);
  const variant = { sku: `TEST-${unique}-A`, sizeValue: "250", sizeUnit: "G", price: "85.55", compareAtPrice: "", stock: 2, active: true };
  const values = {
    slug: `test-amlou-${unique}`, titleFr: "Amlou test", titleAr: "أملو اختبار",
    descriptionFr: "Produit de test", descriptionAr: "منتج اختباري", featured: false,
    variants: [variant, { ...variant, sku: `TEST-${unique}-B`, sizeValue: "500" }],
  };
  const denied = await send(api(), { method: "POST", cookie, origin: "https://other.example.test", value: values });
  assert.equal(denied.status, 403);
  const invalid = await send(api(), { method: "POST", cookie, value: { ...values, variants: [{ ...variant, stock: -1 }] } });
  assert.equal(invalid.status, 400);
  const created = await send(api(), { method: "POST", cookie, value: values });
  assert.equal(created.status, 200, await created.clone().text());
  const { id, variants, updatedAt } = await created.json();
  let revision = updatedAt;
  const status = async (status) => {
    const response = await send(api(`${id}/status/`), { method: "PATCH", cookie, value: { status, revision } });
    if (response.ok) revision = (await response.clone().json()).updatedAt;
    return response;
  };
  const listing = async () => (await send("/api/catalog/")).json();
  try {
    assert.ok(!(await listing()).some((p) => p.id === id), "draft is excluded from the storefront");
    const existing = values.variants.map((entry) => ({ ...entry, id: variants.find((v) => v.sku === entry.sku.toUpperCase()).id }));
    const swapped = existing.map((entry, index) => ({ ...entry, sizeValue: existing[1 - index].sizeValue }));
    const edited = await send(api(`${id}/`), { method: "POST", cookie, value: { ...values, variants: swapped, revision } });
    assert.equal(edited.status, 200, await edited.clone().text());
    revision = (await edited.json()).updatedAt;
    const stale = await send(api(`${id}/`), { method: "POST", cookie, value: { ...values, variants: existing, revision: updatedAt } });
    assert.equal(stale.status, 409);
    assert.equal((await status("PUBLISHED")).status, 200);
    assert.ok((await listing()).some((p) => p.id === id), "publication is immediately visible");
    const quote = (qty) => send("/api/catalog/quote/", { method: "POST", value: [{ id: existing[0].id, qty, price: 1 }] });
    assert.equal((await quote(3)).status, 409);
    assert.equal((await (await quote(2)).json()).totalCents, 17110);
    const badImage = await send(api(`${id}/images/`), { method: "POST", cookie, body: "fake JPEG", type: "image/jpeg" });
    assert.equal(badImage.status, 400);
    const wrongImage = await send(api(`${id}/images/c123456789abcdefghij12345/`), { method: "DELETE", cookie });
    assert.equal(wrongImage.status, 404);
    assert.equal((await status("DRAFT")).status, 200);
    assert.equal((await quote(1)).status, 409);
  } finally {
    assert.equal((await status("ARCHIVED")).status, 200);
  }
});
