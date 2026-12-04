import assert from 'node:assert/strict';
import test from 'node:test';
import { hasAdminPermission } from '../../server/utils/permissions.ts';

test('admin permissions follow least-privilege role boundaries', () => {
  assert.equal(hasAdminPermission('moderator', 'moderateListings'), true);
  assert.equal(hasAdminPermission('moderator', 'issueRefunds'), false);
  assert.equal(hasAdminPermission('support', 'resolveCases'), true);
  assert.equal(hasAdminPermission('support', 'manageCommission'), false);
  assert.equal(hasAdminPermission('finance', 'manageCommission'), true);
  assert.equal(hasAdminPermission('finance', 'manageUsers'), false);
  assert.equal(hasAdminPermission('member', 'overview'), false);
  assert.equal(hasAdminPermission('super_admin', 'manageUsers'), true);
});
