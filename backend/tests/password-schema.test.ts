import assert from "node:assert/strict";
import { test } from "node:test";
import { strongPasswordSchema } from "../src/modules/auth/password.js";

test("rejects a password without an uppercase letter", () => {
  assert.equal(strongPasswordSchema.safeParse("password123!").success, false);
});

test("rejects a password without a number", () => {
  assert.equal(strongPasswordSchema.safeParse("Password!").success, false);
});

test("rejects a password without a special character", () => {
  assert.equal(strongPasswordSchema.safeParse("Password123").success, false);
});

test("accepts a strong password", () => {
  assert.equal(strongPasswordSchema.safeParse("Password123!").success, true);
});
