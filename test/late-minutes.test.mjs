import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.mjs';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('../migrations/0001_initial.sql', import.meta.url), 'utf8'));
const binding = {
  prepare(sql) {
    return {
      bind(...args) {
        const s = db.prepare(sql);
        return {
          first: async () => s.get(...args) ?? null,
          all: async () => ({ results: s.all(...args) }),
          run: async () => ({ meta: { changes: Number(s.run(...args).changes) } }),
        };
      },
    };
  },
  async batch(ss) {
    db.exec('BEGIN');
    try { const r = []; for (const s of ss) r.push(await s.run()); db.exec('COMMIT'); return r; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  },
};
const admin = 'b'.repeat(64);
const env = { ADMIN_SECRET: admin, DB: binding };
const call = async (path, data) => {
  const r = await worker.fetch(new Request('https://test.invalid/api/' + path, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { Authorization: 'Bearer ' + admin, ...(data !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: data === undefined ? undefined : JSON.stringify(data),
  }), env);
  return { status: r.status, body: await r.json() };
};

test('admin records lateness as minutes only', async () => {
  const m = await call('member', { name: 'late tester' });
  assert.equal(m.status, 200);
  const memberId = db.prepare('SELECT id FROM members').get().id;
  const start = Date.now() - 30 * 60000;
  db.prepare('INSERT INTO events VALUES(?,?,?,?,?,?,?,?,?,NULL,NULL)')
    .run('ev1', 'Sat game', 'Field', 40.44, -79.94, 100, start, start - 3600000, start + 7200000);
  db.prepare('UPDATE members SET created_at=?').run(start - 86400000);

  for (const [minutes, cents] of [[0, 0], [10, 500], [15, 1000], [45, 6000], [75, 9000]]) {
    const r = await call('record', { event_id: 'ev1', member_id: memberId, status: 'arrived', late_minutes: minutes });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const row = (await call('state')).body.rows.find(x => x.event_id === 'ev1' && x.member_id === memberId);
    assert.equal(row.status, 'arrived');
    assert.equal(row.minutes, Math.min(60, minutes));
    assert.equal(row.fee_cents, cents);
  }

  for (const bad of [-1, 1.5, 361, '10']) {
    const r = await call('record', { event_id: 'ev1', member_id: memberId, status: 'arrived', late_minutes: bad });
    assert.equal(r.status, 400, `late_minutes=${bad}`);
  }
});
