import test from 'node:test';
import assert from 'node:assert/strict';
import { admin } from '@netlify/identity';
import handleUsers from '../netlify/functions/admin-users.mjs';
import identityEvents from '../netlify/functions/identity.mjs';

const origin = 'https://school.example';
const endpoint = origin + '/.netlify/functions/admin-users';

test('signup preserves assigned invitation roles and gives new students their class role', () => {
  const user = { id: 'new-student', appMetadata: { provider: 'email' } };
  assert.deepEqual(identityEvents.userSignup({ user }).user.appMetadata, { provider: 'email', roles: ['student'] });
  const external = { appMetadata: { provider: 'google', roles: ['member'] } };
  assert.deepEqual(identityEvents.userSignup({ user: external }).user.appMetadata, {
    provider: 'google', roles: ['member', 'student'],
  });
  const invited = { appMetadata: { roles: ['admin'] } };
  assert.equal(identityEvents.userSignup({ user: invited }), undefined);
  assert.deepEqual(invited.appMetadata.roles, ['admin']);
});

test('admin list, pagination and class role changes', async t => {
  t.after(() => { delete globalThis.netlifyIdentityContext; });
  assert.equal((await handleUsers(new Request(endpoint))).status, 401);
  const user = { sub: 'admin-user', app_metadata: { roles: ['student'] } };
  globalThis.netlifyIdentityContext = { user };
  assert.equal((await handleUsers(new Request(endpoint))).status, 403);
  user.app_metadata.roles = ['admin'];
  const pages = [];
  t.mock.method(admin, 'listUsers', async ({ page, perPage }) => {
    pages.push(page);
    return Array.from({ length: page === 1 ? perPage : 1 }, (_, i) => ({ id: String(i), roles: ['student'] }));
  });
  assert.equal((await (await handleUsers(new Request(endpoint))).json()).users.length, 51);
  assert.deepEqual(pages, [1, 2]);

  t.mock.method(admin, 'getUser', async () => ({ roles: ['other', 'admin'], appMetadata: { provider: 'email' } }));
  const update = t.mock.method(admin, 'updateUser', async (id, { app_metadata }) => ({ id, roles: app_metadata.roles }));
  const patch = (id, role) => new Request(endpoint, { method: 'PATCH', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ id, role }) });
  assert.equal((await handleUsers(patch(user.sub, 'student'))).status, 400);
  assert.equal((await handleUsers(patch('classmate', 'student'))).status, 200);
  assert.deepEqual(update.mock.calls[0].arguments, ['classmate', { app_metadata: { provider: 'email', roles: ['other', 'student'] } }]);
});
