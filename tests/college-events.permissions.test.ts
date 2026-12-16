import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EVENT_PERMISSION_CATALOG,
  createEventRateLimiter,
  requireEventPermission,
} from '../server/modules/college-events/events.api.permissions.ts';
import type { EventAuthenticatedUser, EventRequest } from '../server/modules/college-events/events.api.types.ts';
import {
  hasEventPermission,
  requireEventUser,
} from '../server/modules/college-events/events.auth.adapter.ts';
import { ROLE_TO_STAFF_PERMISSIONS } from '../server/modules/staff/staff.permissions.ts';

function createMockRes() {
  const res: {
    statusCode: number;
    body: unknown;
    status: (code: number) => typeof res;
    json: (payload: unknown) => typeof res;
  } = {
    statusCode: 200,
    body: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('requireEventUser fails closed with 401 when unauthenticated', async () => {
  const req = { headers: {} } as unknown as EventRequest;
  const res = createMockRes();
  let nextCalled = false;

  await requireEventUser(req, res as never, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal((res.body as { error: { code: string } }).error.code, 'EVENT_AUTHENTICATION_REQUIRED');
});

test('requireEventPermission enforces 403 when missing permission and allows permitted or wildcard user', () => {
  const limitedUser: EventAuthenticatedUser = {
    uid: 'stu-1',
    role: 'STUDENT',
    permissions: ['events.view', 'events.manage_preferences'],
    displayName: 'Grace Wanjiku',
  };

  assert.equal(hasEventPermission(limitedUser, 'events.view'), true);
  assert.equal(hasEventPermission(limitedUser, 'events.publish'), false);

  const middleware = requireEventPermission('events.publish');
  const deniedRes = createMockRes();
  let nextCalled = false;
  middleware({ user: limitedUser } as EventRequest, deniedRes as never, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(deniedRes.statusCode, 403);

  const adminUser: EventAuthenticatedUser = {
    uid: 'adm-1',
    role: 'ADMIN',
    permissions: ['events.publish'],
    displayName: 'Admin',
  };
  const okRes = createMockRes();
  let adminNextCalled = false;
  middleware({ user: adminUser } as EventRequest, okRes as never, () => {
    adminNextCalled = true;
  });
  assert.equal(adminNextCalled, true);

  assert.equal(
    ROLE_TO_STAFF_PERMISSIONS.ADMIN.includes('events.publish'),
    true
  );
  assert.equal(
    ROLE_TO_STAFF_PERMISSIONS.LECTURER.includes('events.publish'),
    false
  );
  assert.ok(EVENT_PERMISSION_CATALOG.length >= 11);
});

test('createEventRateLimiter returns 429 once request quota within window is exceeded', () => {
  const limiter = createEventRateLimiter(2, 60_000);
  const makeReq = () =>
    ({
      user: { uid: 'u-rate', role: 'STUDENT', permissions: [] },
      ip: '127.0.0.1',
      baseUrl: '/api/college-events',
      path: '/preferences',
    }) as unknown as EventRequest;

  let passCount = 0;
  for (let i = 0; i < 2; i++) {
    const res = createMockRes();
    limiter(makeReq(), res as never, () => {
      passCount++;
    });
  }
  assert.equal(passCount, 2);

  const blockedRes = createMockRes();
  let blockedNext = false;
  limiter(makeReq(), blockedRes as never, () => {
    blockedNext = true;
  });
  assert.equal(blockedNext, false);
  assert.equal(blockedRes.statusCode, 429);
  assert.equal((blockedRes.body as { error: { code: string } }).error.code, 'EVENT_RATE_LIMITED');
});
