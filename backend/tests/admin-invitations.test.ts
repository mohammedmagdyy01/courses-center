import assert from "node:assert/strict";
import { test } from "node:test";
import { acceptAdminInvitationSchema, createAdminInvitationSchema } from "../src/modules/admin-invitations/admin-invitations.schemas.js";

test("normalizes admin invitation email addresses", () => {
  const result = createAdminInvitationSchema.safeParse({ email: "  NEW.ADMIN@EXAMPLE.COM " });

  assert.equal(result.success, true);
  if (result.success) assert.equal(result.data.email, "new.admin@example.com");
});

test("requires a strong password and profile name when accepting an admin invitation", () => {
  const valid = acceptAdminInvitationSchema.safeParse({
    token: "a".repeat(64),
    name: "New Admin",
    password: "AdminPass123!",
  });
  const invalid = acceptAdminInvitationSchema.safeParse({
    token: "short-token",
    name: "A",
    password: "weak",
  });

  assert.equal(valid.success, true);
  assert.equal(invalid.success, false);
});