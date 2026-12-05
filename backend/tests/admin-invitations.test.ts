import assert from "node:assert/strict";
import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { test } from "node:test";
import { AcceptAdminInvitationDto } from "../src/modules/admin-invitations/dto/accept-admin-invitation.dto.js";
import { CreateAdminInvitationDto } from "../src/modules/admin-invitations/dto/create-admin-invitation.dto.js";

test("normalizes admin invitation email addresses", () => {
  const result = plainToInstance(CreateAdminInvitationDto, { email: "  NEW.ADMIN@EXAMPLE.COM " });

  assert.equal(result.email, "new.admin@example.com");
  assert.equal(validateSync(result).length, 0);
});

test("requires a strong password and profile name when accepting an admin invitation", () => {
  const valid = plainToInstance(AcceptAdminInvitationDto, {
    token: "a".repeat(64),
    name: "New Admin",
    password: "AdminPass123!",
  });
  const invalid = plainToInstance(AcceptAdminInvitationDto, {
    token: "short-token",
    name: "A",
    password: "weak",
  });
  const maximumLengthToken = plainToInstance(AcceptAdminInvitationDto, {
    token: "a".repeat(128),
    name: "New Admin",
    password: "AdminPass123!",
  });
  const oversizedToken = plainToInstance(AcceptAdminInvitationDto, {
    token: "a".repeat(129),
    name: "New Admin",
    password: "AdminPass123!",
  });

  assert.equal(validateSync(valid).length, 0);
  assert.ok(validateSync(invalid).length > 0);
  assert.equal(validateSync(maximumLengthToken).length, 0);
  assert.ok(validateSync(oversizedToken).some((error) =>
    error.property === "token" && error.constraints && "maxLength" in error.constraints,
  ));
});