/* ==========================================================================
   Habit Tracker Sync Worker — Cloudflare Workers + D1
   ========================================================================== */

const SESSION_TTL_SEC = 60 * 60 * 24 * 180; // 180 days

function bytesToB64Url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64UrlToBytes(input) {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

async function sha256B64Url(value) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return bytesToB64Url(new Uint8Array(digest));
}

async function hashPassword(password, saltB64) {
  const salt = saltB64 ? b64UrlToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    key,
    256
  );
  return { hash: bytesToB64Url(new Uint8Array(bits)), salt: bytesToB64Url(salt) };
}

function normalizeEmail(raw) {
  return typeof raw === 'string' ? raw.trim().toLowerCase().slice(0, 160) : '';
}

function isValidEmail(email) {
  return email.length >= 5 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function corsHeaders(request) {
  const origin = request.headers.get('Origin') || '*';
  const allowed =
    origin === 'https://zvi-py.github.io' ||
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
    origin === 'capacitor://localhost'
      ? origin
      : '*';

  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
    'Cache-Control': 'no-store',
  };
}

function json(request, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(request),
    },
  });
}

function getBearer(request) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const tok = auth.slice(7).trim();
  return tok.length >= 20 && tok.length <= 200 ? tok : null;
}

async function createSession(env, userId) {
  const rawToken = bytesToB64Url(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await sha256B64Url(rawToken);
  const nowSec = Math.floor(Date.now() / 1000);
  // Prune expired sessions for this user while issuing a fresh one
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at <= ?')
    .bind(userId, nowSec)
    .run();
  await env.DB.prepare(
    'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  )
    .bind(tokenHash, userId, nowSec + SESSION_TTL_SEC, new Date().toISOString())
    .run();
  return rawToken;
}

async function getSessionUser(request, env) {
  const token = getBearer(request);
  if (!token) return null;
  const tokenHash = await sha256B64Url(token);
  const nowSec = Math.floor(Date.now() / 1000);
  const row = await env.DB.prepare(
    'SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'
  )
    .bind(tokenHash, nowSec)
    .first();
  return row ? { id: row.id, email: row.email, tokenHash } : null;
}

function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const habits = Array.isArray(raw.habits)
    ? raw.habits
        .filter((h) => h && typeof h === 'object' && typeof h.id === 'string' && typeof h.name === 'string')
        .slice(0, 200)
        .map((h) => ({
          id: h.id.slice(0, 64),
          name: h.name.trim().slice(0, 100) || 'Untitled habit',
          category: typeof h.category === 'string' ? h.category.slice(0, 24) : 'morning',
          color: typeof h.color === 'string' ? h.color.slice(0, 24) : '#171715',
          cardTheme: typeof h.cardTheme === 'string' ? h.cardTheme.slice(0, 24) : 'orange',
          createdAt: typeof h.createdAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(h.createdAt) ? h.createdAt : undefined,
        }))
    : [];

  const logs = {};
  if (raw.logs && typeof raw.logs === 'object') {
    for (const [k, v] of Object.entries(raw.logs)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && Array.isArray(v)) {
        const clean = v.filter((id) => typeof id === 'string').slice(0, 200);
        if (clean.length) logs[k] = clean;
      }
    }
  }

  const notes = {};
  if (raw.notes && typeof raw.notes === 'object') {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'string' && v.trim()) {
        notes[k] = v.trim().slice(0, 120);
      }
    }
  }

  const dayUpdatedAt = {};
  if (raw.dayUpdatedAt && typeof raw.dayUpdatedAt === 'object') {
    for (const [k, v] of Object.entries(raw.dayUpdatedAt)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'string') {
        dayUpdatedAt[k] = v.slice(0, 40);
      }
    }
  }

  const deletedHabitIds = {};
  if (raw.deletedHabitIds && typeof raw.deletedHabitIds === 'object') {
    let count = 0;
    for (const [k, v] of Object.entries(raw.deletedHabitIds)) {
      if (typeof k === 'string' && typeof v === 'string' && count < 300) {
        deletedHabitIds[k.slice(0, 64)] = v.slice(0, 40);
        count++;
      }
    }
  }

  const startedAt = typeof raw.startedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.startedAt)
    ? raw.startedAt
    : undefined;
  const theme = raw.theme === 'editorial' ? 'editorial' : 'studio';
  const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt.slice(0, 40) : new Date().toISOString();

  return { habits, logs, notes, dayUpdatedAt, deletedHabitIds, startedAt, theme, updatedAt };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    try {
      if (path === '/api/health' && request.method === 'GET') {
        return json(request, { ok: true, service: 'habit-tracker-sync' });
      }

      if (path === '/api/auth/register' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const email = normalizeEmail(body.email);
        const password = typeof body.password === 'string' ? body.password : '';
        if (!isValidEmail(email)) return json(request, { error: 'Enter a valid email address.' }, 400);
        if (password.length < 6) return json(request, { error: 'Password must be at least 6 characters.' }, 400);

        const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
        if (existing) return json(request, { error: 'Account already exists. Sign in instead.' }, 409);

        const userId = crypto.randomUUID();
        const { hash, salt } = await hashPassword(password);
        const now = new Date().toISOString();

        await env.DB.prepare(
          'INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)'
        )
          .bind(userId, email, hash, salt, now)
          .run();

        const initState = sanitizeState(body.state);
        if (initState) {
          await env.DB.prepare(
            'INSERT INTO habit_states (user_id, state_json, updated_at) VALUES (?, ?, ?)'
          )
            .bind(userId, JSON.stringify(initState), now)
            .run();
        }

        const token = await createSession(env, userId);
        return json(request, { ok: true, token, user: { id: userId, email }, state: initState, updatedAt: now });
      }

      if (path === '/api/auth/login' && request.method === 'POST') {
        const body = await request.json().catch(() => ({}));
        const email = normalizeEmail(body.email);
        const password = typeof body.password === 'string' ? body.password : '';
        if (!isValidEmail(email) || !password) {
          return json(request, { error: 'Enter your email and password.' }, 400);
        }

        const user = await env.DB.prepare(
          'SELECT id, email, password_hash, password_salt FROM users WHERE email = ?'
        )
          .bind(email)
          .first();
        if (!user) return json(request, { error: 'Invalid email or password.' }, 401);

        const attempt = await hashPassword(password, user.password_salt);
        if (!timingSafeEqual(b64UrlToBytes(attempt.hash), b64UrlToBytes(user.password_hash))) {
          return json(request, { error: 'Invalid email or password.' }, 401);
        }

        const token = await createSession(env, user.id);
        let row = await env.DB.prepare(
          'SELECT state_json, updated_at FROM habit_states WHERE user_id = ?'
        )
          .bind(user.id)
          .first();

        if (!row && body.state) {
          const initState = sanitizeState(body.state);
          if (initState) {
            const now = new Date().toISOString();
            await env.DB.prepare(
              'INSERT INTO habit_states (user_id, state_json, updated_at) VALUES (?, ?, ?)'
            )
              .bind(user.id, JSON.stringify(initState), now)
              .run();
            row = { state_json: JSON.stringify(initState), updated_at: now };
          }
        }

        return json(request, {
          ok: true,
          token,
          user: { id: user.id, email: user.email },
          state: row ? JSON.parse(row.state_json) : null,
          updatedAt: row ? row.updated_at : null,
        });
      }

      if (path === '/api/state' && request.method === 'GET') {
        const user = await getSessionUser(request, env);
        if (!user) return json(request, { error: 'Unauthorized' }, 401);

        const row = await env.DB.prepare(
          'SELECT state_json, updated_at FROM habit_states WHERE user_id = ?'
        )
          .bind(user.id)
          .first();

        return json(request, {
          ok: true,
          user: { id: user.id, email: user.email },
          state: row ? JSON.parse(row.state_json) : null,
          updatedAt: row ? row.updated_at : null,
        });
      }

      if (path === '/api/state' && request.method === 'PUT') {
        const user = await getSessionUser(request, env);
        if (!user) return json(request, { error: 'Unauthorized' }, 401);

        const body = await request.json().catch(() => ({}));
        const nextState = sanitizeState(body.state);
        if (!nextState) return json(request, { error: 'Invalid habit state' }, 400);

        const now = new Date().toISOString();
        await env.DB.prepare(
          `INSERT INTO habit_states (user_id, state_json, updated_at) VALUES (?, ?, ?)
           ON CONFLICT(user_id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`
        )
          .bind(user.id, JSON.stringify(nextState), now)
          .run();

        return json(request, { ok: true, updatedAt: now });
      }

      if (path === '/api/auth/logout' && request.method === 'POST') {
        const user = await getSessionUser(request, env);
        if (user) {
          await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(user.tokenHash).run();
        }
        return json(request, { ok: true });
      }

      return json(request, { error: 'Not found' }, 404);
    } catch {
      return json(request, { error: 'Server error' }, 500);
    }
  },
};
