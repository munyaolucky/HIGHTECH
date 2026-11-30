import test from "node:test";
import assert from "node:assert/strict";
import { canProvisionAccount } from "../server/modules/users/account-provisioning.policy.ts";

test("invalid email is rejected", () => {
  const r = canProvisionAccount({ actorRole: "ADMIN", targetRole: "LECTURER", email: "bad" });
  assert.equal(r.allowed, false);
});

test("non-privileged can be provisioned by same level", () => {
  const r = canProvisionAccount({ actorRole: "HOD", targetRole: "LECTURER", email: "a@b.com" });
  assert.equal(r.allowed, true);
});

test("privileged target requires principal or admin", () => {
  const r = canProvisionAccount({ actorRole: "HOD", targetRole: "ADMIN", email: "a@b.com" });
  assert.equal(r.allowed, false);
});

test("higher authority target rejected", () => {
  const r = canProvisionAccount({ actorRole: "LECTURER", targetRole: "PRINCIPAL", email: "a@b.com" });
  assert.equal(r.allowed, false);
});