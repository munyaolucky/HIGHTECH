import test from "node:test";
import assert from "node:assert/strict";
import { ALL_INSTITUTIONAL_ROLES, getInstitutionalRole, roleHasPermission, canAccessRoleModule } from "../src/config/institutional-role-matrix";

test("all institutional roles have unique codes", () => {
  const codes = ALL_INSTITUTIONAL_ROLES.map((r) => r.code);
  assert.equal(new Set(codes).size, codes.length);
});

test("every role has a landing page and portal", () => {
  for (const r of ALL_INSTITUTIONAL_ROLES) {
    assert.ok(r.portal);
    assert.ok(r.landingPath.startsWith("/"));
    assert.ok(r.permissions.length > 0);
  }
});

test("unknown roles are denied by default", () => {
  assert.equal(getInstitutionalRole("UNKNOWN_ROLE"), undefined);
  assert.equal(roleHasPermission("UNKNOWN_ROLE", "users.create"), false);
  assert.equal(canAccessRoleModule("UNKNOWN_ROLE", "finance"), false);
});

test("super administrator has no automatic finance or HR access", () => {
  assert.equal(roleHasPermission("SUPER_ADMIN", "finance.payments.read"), false);
  assert.equal(roleHasPermission("SUPER_ADMIN", "hr.payroll.read"), false);
});

test("students cannot access another student's records", () => {
  const student = getInstitutionalRole("STUDENT");
  assert.ok(student);
  assert.ok(student.restrictions.some((item) => item.includes("another student's")));
});

test("parents require consent-scoped records", () => {
  const parent = getInstitutionalRole("PARENT");
  assert.equal(parent?.dataScope, "CONSENTED_RECORDS");
  assert.ok(parent?.restrictions.some((item) => item.includes("revoked")));
});

test("cashiers cannot manage refunds or fee rates", () => {
  assert.equal(roleHasPermission("CASHIER", "finance.refunds.approve"), false);
  assert.equal(roleHasPermission("CASHIER", "finance.rates.manage"), false);
});