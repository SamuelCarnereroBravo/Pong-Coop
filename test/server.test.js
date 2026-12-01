import test from 'node:test';
import assert from 'node:assert/strict';
import { startIsolatedServer } from '../testSupport/isolatedServer.js';

test('HTTP server serves the frontend and validates isolated data API requests', async () => {
  const server = await startIsolatedServer();

  try {
    const page = await fetch(`${server.baseUrl}/`);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /PONG ARCADE/);

    const sharedConstants = await fetch(`${server.baseUrl}/shared/game/constants.js`);
    assert.equal(sharedConstants.status, 200);
    assert.match(sharedConstants.headers.get('cache-control'), /no-store/);

    const initialData = await fetch(`${server.baseUrl}/api/datos`);
    assert.equal(initialData.status, 200);
    assert.match(initialData.headers.get('cache-control'), /no-store/);
    assert.deepEqual(await initialData.json(), {});

    const invalidData = await fetch(`${server.baseUrl}/api/datos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings: {} })
    });
    assert.equal(invalidData.status, 400);

    const malformedJson = await fetch(`${server.baseUrl}/api/datos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"settings":'
    });
    assert.equal(malformedJson.status, 400);

    const payload = {
      settings: { volume: 125 },
      statsDB: { XERTUS: { name: 'XERTUS', gold: 42 } }
    };
    const saved = await fetch(`${server.baseUrl}/api/datos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    assert.equal(saved.status, 200);
    assert.deepEqual(await saved.json(), { ok: true });

    const reloaded = await fetch(`${server.baseUrl}/api/datos`);
    assert.equal(reloaded.status, 200);
    assert.deepEqual(await reloaded.json(), payload);

    const unsupportedMethod = await fetch(`${server.baseUrl}/api/datos`, { method: 'DELETE' });
    assert.equal(unsupportedMethod.status, 405);
    assert.equal(unsupportedMethod.headers.get('allow'), 'GET, POST');
  } finally {
    await server.stop();
  }
});
