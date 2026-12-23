import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnyListClient } from '../src/anylist.js';
import { boolField, messageField, stringField } from '../src/protobuf.js';

const userData = messageField(
  1,
  messageField(1, Buffer.concat([stringField(1, 'L1'), stringField(3, 'Home')])),
);

const json = (body, status = 200) => new Response(JSON.stringify(body), { status });

test('the client logs in, reads the lists, and renews an expired token once', async (t) => {
  const calls = [];
  let dataCalls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push(String(url).replace('https://www.anylist.com/', ''));
    if (String(url).endsWith('auth/token')) {
      return json({ access_token: 'a1', refresh_token: 'r1' });
    }
    if (String(url).endsWith('auth/token/refresh')) {
      return json({ access_token: 'a2', refresh_token: 'r2' });
    }
    dataCalls += 1;
    if (dataCalls === 1) return new Response('', { status: 401 });
    assert.equal(options.headers.authorization, 'Bearer a2');
    return new Response(userData);
  });
  const client = new AnyListClient({ email: 'me@example.com', password: 'pw', dataDir: null });
  const lists = await client.getLists();
  assert.deepEqual(lists, [{ id: 'L1', name: 'Home', items: [] }]);
  assert.deepEqual(calls, [
    'auth/token',
    'data/user-data/get',
    'auth/token/refresh',
    'data/user-data/get',
  ]);
});

test('a wrong password surfaces as an error without leaking the credentials', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 401 }));
  const client = new AnyListClient({
    email: 'me@example.com',
    password: 'secret-pw',
    dataDir: null,
  });
  await assert.rejects(client.getLists(), (err) => {
    assert.match(err.message, /HTTP 401/);
    assert.ok(!err.message.includes('secret-pw'));
    return true;
  });
});

test('writes post a multipart operation to the shopping-lists endpoint', async (t) => {
  const posted = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (String(url).endsWith('auth/token')) return json({ access_token: 'a', refresh_token: 'r' });
    posted.push([String(url), options.body.get('operations')]);
    return new Response('');
  });
  const client = new AnyListClient({ email: 'me@example.com', password: 'pw', dataDir: null });
  await client.setChecked('L1', 'i1', true);
  await client.uncheckAll('L1');
  assert.equal(posted.length, 2);
  assert.ok(posted.every(([url]) => url.endsWith('data/shopping-lists/update')));
  assert.ok(posted.every(([, blob]) => blob.size > 0));
  assert.ok(boolField(1, true).length > 0);
});

test('every AnyList request carries a deadline', async (t) => {
  const signals = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    signals.push(options.signal);
    if (String(url).endsWith('auth/token')) return json({ access_token: 'a', refresh_token: 'r' });
    return new Response(userData);
  });
  const client = new AnyListClient({ email: 'me@example.com', password: 'pw', dataDir: null });
  await client.getLists();
  assert.equal(signals.length, 2);
  for (const signal of signals) assert.ok(signal instanceof AbortSignal);
});
