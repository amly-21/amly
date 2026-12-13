import assert from "node:assert/strict";
import { test } from "node:test";
import { credentials, defaultUsername, loginCredentials, username } from "../lib/rules.js";

test("admin identifiers accept usernames and emails while preserving the password", () => {
  const password = " sample Password 123 ";
  for (const identifier of [" Atelier.AMLY ", "ADMIN@Example.com", "admin_one-12"]) {
    const result = loginCredentials.parse({ identifier, password });
    assert.equal(result.identifier, identifier.trim().toLowerCase());
    assert.equal(result.password, password);
  }
  assert(!credentials.safeParse({ email: "admin", password }).success);
});

test("new usernames stay distinct from email addresses and default to the email prefix", () => {
  for (const invalid of ["ab", "two words", "a@b.com", "a".repeat(33)]) {
    assert(!username.safeParse(invalid).success);
  }
  assert.equal(defaultUsername("Atelier+AMLY@example.com"), "atelieramly");
  assert.equal(defaultUsername("me@example.com"), "admin");
  assert.equal(defaultUsername("a".repeat(48) + "@example.com").length, 32);
});
