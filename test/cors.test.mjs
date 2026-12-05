import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';

const env = { ADMIN_SECRET: 'a'.repeat(64), ALLOWED_ORIGINS: 'https://shrlak.github.io', DB: null };
const req = (method, origin, path = 'state') =>
  new Request('https://kickoff.example/api/' + path, { method, headers: origin ? { Origin: origin } : {} });

test('preflight from GitHub Pages origin is allowed', async () => {
  const r = await worker.fetch(req('OPTIONS', 'https://shrlak.github.io'), env);
  assert.equal(r.status, 204);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://shrlak.github.io');
  assert.match(r.headers.get('Access-Control-Allow-Headers'), /Authorization/);
});

test('preflight from another origin is refused', async () => {
  const r = await worker.fetch(req('OPTIONS', 'https://evil.example'), env);
  assert.equal(r.status, 403);
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), null);
});

test('API error responses carry CORS header for allowed origin only', async () => {
  const ok = await worker.fetch(req('GET', 'https://shrlak.github.io'), env);
  assert.equal(ok.status, 401);
  assert.equal(ok.headers.get('Access-Control-Allow-Origin'), 'https://shrlak.github.io');
  const other = await worker.fetch(req('GET', 'https://evil.example'), env);
  assert.equal(other.headers.get('Access-Control-Allow-Origin'), null);
});
