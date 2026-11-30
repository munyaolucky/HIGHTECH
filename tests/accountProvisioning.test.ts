import test from "node:test";
import assert from "node:assert/strict";
import { validateAccountRole } from "../server/modules/users/users.service.ts";

test("student account accepts student role", () => {
  assert.equal(validateAccountRole("STUDENT", "STUDENT"), true);
});

test("student account cannot be assigned administrator role", () => {
  assert.equal(validateAccountRole("STUDENT", "ADMIN"), false);
});

test("parent account cannot be assigned lecturer role", () => {
  assert.equal(validateAccountRole("PARENT", "LECTURER"), false);
});

test("unknown roles are rejected", () => {
  assert.equal(validateAccountRole("STAFF", "ROOT"), false);
});

test("guest cannot be assigned finance role", () => {
  assert.equal(validateAccountRole("GUEST", "FINANCE_OFFICER"), false);
});
