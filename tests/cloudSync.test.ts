import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeCloudConfig,
  encodeCloudConfig,
  pullGameSave,
  pushGameSave,
  resolveSyncConflict,
} from '../src/shared/cloudSync.ts';
import type { SaveEnvelope } from '../src/shared/save.ts';

test('1. encodeCloudConfig / decodeCloudConfig roundtrip', () => {
  const code = encodeCloudConfig({ token: 'ghp_example123', gistId: 'abc123def' });
  assert.ok(code.startsWith('AG_SYNC_1:'));
  const decoded = decodeCloudConfig(code);
  assert.deepEqual(decoded, { token: 'ghp_example123', gistId: 'abc123def' });
  assert.equal(decodeCloudConfig('invalid-base64-!!!'), null);
});

test('2. resolveSyncConflict picks newer updatedAt', () => {
  const older: SaveEnvelope<{ coins: number }> = { v: 1, gameId: 'township', updatedAt: 1000, data: { coins: 10 } };
  const newer: SaveEnvelope<{ coins: number }> = { v: 1, gameId: 'township', updatedAt: 2000, data: { coins: 99 } };

  assert.equal(resolveSyncConflict(older, newer), 'use_remote');
  assert.equal(resolveSyncConflict(newer, older), 'use_local');
  assert.equal(resolveSyncConflict(older, older), 'in_sync');
  assert.equal(resolveSyncConflict(null, older), 'use_remote');
  assert.equal(resolveSyncConflict(older, null), 'use_local');
  assert.equal(resolveSyncConflict(null, null), 'in_sync');
});

test('3. pushGameSave and pullGameSave roundtrip via mocked fetch', async () => {
  const store: Record<string, { content: string }> = {};
  const mockFetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (method === 'PATCH') {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        files: Record<string, { content: string }>;
      };
      Object.assign(store, body.files);
      return new Response(JSON.stringify({ id: 'gist1', files: store }), { status: 200 });
    }
    return new Response(JSON.stringify({ id: 'gist1', files: store }), { status: 200 });
  }) as typeof fetch;

  const cfg = { token: 'tok', gistId: 'gist1' };
  const pushRes = await pushGameSave('township', 1, { coins: 250 }, 5000, cfg, mockFetch);
  assert.equal(pushRes.ok, true);

  const pullRes = await pullGameSave<{ coins: number }>('township', 1, cfg, mockFetch);
  assert.equal(pullRes.ok, true);
  assert.equal(pullRes.envelope?.updatedAt, 5000);
  assert.equal(pullRes.envelope?.data.coins, 250);
});
