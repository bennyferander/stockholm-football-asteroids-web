import { randomUUID } from 'node:crypto';
import { getStore } from '@netlify/blobs';

const STORE_NAME = 'stockholm-football-asteroids-scores';
const STORE_KEY = 'leaderboard';
const MAX_SCORES = 100;
const MAX_SCORE = 100_000_000;

export const config = {
  path: '/api/scores',
  method: ['GET', 'POST'],
  rateLimit: {
    action: 'rate_limit',
    aggregateBy: 'ip',
    windowSize: 60,
    windowLimit: 30,
  },
};

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

function sortScores(scores) {
  return scores.sort((a, b) => b.score - a.score || Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

export default async function handler(request) {
  try {
    const store = getStore({ name: STORE_NAME, region: 'eu-central-1', consistency: 'strong' });

    if (request.method === 'GET') {
      const scores = await store.get(STORE_KEY, { type: 'json', consistency: 'strong' }) ?? [];
      return json(sortScores(Array.isArray(scores) ? scores : []).slice(0, 10));
    }

    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (Number(request.headers.get('content-length') ?? 0) > 2048) return json({ error: 'Request too large' }, 413);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }

    const name = typeof body?.name === 'string' ? body.name.normalize('NFC').trim().replace(/\s+/gu, ' ') : '';
    const score = body?.score;
    if (!/^[\p{L}\p{N} _-]{1,16}$/u.test(name) || !Number.isSafeInteger(score) || score < 0 || score > MAX_SCORE) {
      return json({ error: 'Invalid name or score' }, 400);
    }

    const entry = { id: randomUUID(), name, score, createdAt: new Date().toISOString() };

    // Compare-and-swap prevents two players submitting at once from overwriting each other's scores.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const existing = await store.getWithMetadata(STORE_KEY, { type: 'json', consistency: 'strong' });
      const current = Array.isArray(existing?.data) ? existing.data : [];
      const next = sortScores([...current, entry]).slice(0, MAX_SCORES);
      const result = existing
        ? await store.setJSON(STORE_KEY, next, { onlyIfMatch: existing.etag })
        : await store.setJSON(STORE_KEY, next, { onlyIfNew: true });
      if (result.modified) return json(entry, 201);
    }

    return json({ error: 'Please try again' }, 503);
  } catch (error) {
    console.error('Leaderboard request failed', error);
    return json({ error: 'Leaderboard unavailable' }, 500);
  }
}
