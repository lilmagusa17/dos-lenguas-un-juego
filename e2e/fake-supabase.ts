/**
 * A fake Supabase, just big enough to run the end-to-end suite.
 *
 * Why not the real project: the suite has to be runnable by anyone on the team,
 * on a laptop, before any cloud project exists — and it must be able to assert
 * what was *written*, not only what the screen says. So this speaks the slice of
 * PostgREST and GoTrue that the app actually calls, seeded from the same
 * `buildSeedRows` the real seed uses.
 *
 * What it deliberately does NOT prove: RLS. A fake cannot. The column grant and
 * the write policies are proven against the real project by `npm run test:rls`,
 * which is the one check that cannot be faked. What this server does instead is
 * *behave* like those rules (403 on `answer` for anonymous, 403 on writes for
 * non-admins), so a spec that passes here would also pass there.
 *
 *   npx tsx e2e/fake-supabase.ts
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseClueCsv } from '../src/lib/clues';
import { buildSeedRows } from '../src/lib/seed';
import { GAME_WORDS } from '../data/vocabulario';

const PORT = Number(process.env.FAKE_SUPABASE_PORT ?? 54321);

export const ADMIN_EMAIL = 'admin@icesi.edu.co';
const ADMINS = [ADMIN_EMAIL];

type Row = Record<string, unknown>;

/** Cards that already have a video, so the family specs have something to play. */
const PRECONFIGURED: Record<string, Partial<Row>> = {
  'n2-01': { youtube_id: 'dQw4w9WgXcQ', start_s: 12.4, end_s: 15.05 },
  'p-21': { youtube_id: 'dQw4w9WgXcQ', start_s: 2, end_s: 6.5 },
  'p-31': { youtube_id: 'dQw4w9WgXcQ', start_s: 0, end_s: 8 },
};

function seed(): Row[] {
  const clues = parseClueCsv(
    readFileSync(join(process.cwd(), 'data', 'cartas-pista-contenido.csv'), 'utf8'),
  );

  return buildSeedRows(GAME_WORDS, clues).map((row) => ({
    ...row,
    youtube_id: null,
    start_s: null,
    end_s: null,
    updated_at: '2026-12-01T00:00:00.000Z',
    ...(PRECONFIGURED[row.id] ?? {}),
  }));
}

let cards: Row[] = seed();

// ------------------------------------------------------------------ tokens

function b64url(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64url');
}

function unb64url(value: string): string {
  return Buffer.from(value, 'base64url').toString('utf8');
}

/**
 * A token shaped like a JWT. auth-js decodes the payload to read `exp`, so the
 * three segments and a future expiry are not decoration — without them the
 * client decides the session is dead and tries to refresh forever.
 */
function accessToken(email: string): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      sub: `user-${email}`,
      email,
      role: 'authenticated',
      exp: Math.floor(Date.now() / 1000) + 3600,
    }),
  );
  return `${header}.${payload}.fake-signature`;
}

function emailFromToken(token: string | null): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(unb64url(parts[1])) as { email?: string };
    return payload.email ?? null;
  } catch {
    return null;
  }
}

function isAdmin(email: string | null): boolean {
  return email !== null && ADMINS.some((a) => a.toLowerCase() === email.toLowerCase());
}

function session(email: string) {
  return {
    access_token: accessToken(email),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: `refresh-${b64url(email)}`,
    user: user(email),
  };
}

function user(email: string) {
  return {
    id: `user-${email}`,
    aud: 'authenticated',
    role: 'authenticated',
    email,
    email_confirmed_at: '2026-12-01T00:00:00.000Z',
    app_metadata: { provider: 'email' },
    user_metadata: {},
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
  };
}

// ------------------------------------------------------------------ PostgREST

type Filter = { column: string; op: 'eq' | 'ilike'; value: string };

function filtersFrom(params: URLSearchParams): Filter[] {
  const filters: Filter[] = [];
  for (const [key, raw] of params) {
    if (['select', 'limit', 'order', 'offset', 'apikey'].includes(key)) continue;
    const [op, ...rest] = raw.split('.');
    if (op !== 'eq' && op !== 'ilike') continue;
    filters.push({ column: key, op, value: rest.join('.') });
  }
  return filters;
}

function matches(row: Row, filters: Filter[]): boolean {
  return filters.every(({ column, op, value }) => {
    const cell = row[column];
    if (op === 'eq') return String(cell) === value;
    return String(cell).toLowerCase() === value.toLowerCase().replace(/%/g, '');
  });
}

function columnsFrom(select: string | null): string[] | null {
  if (!select || select.trim() === '*') return null;
  return select.split(',').map((c) => c.trim());
}

function project(row: Row, columns: string[] | null): Row {
  if (!columns) return { ...row };
  const out: Row = {};
  for (const column of columns) out[column] = row[column];
  return out;
}

const PUBLIC_COLUMNS = [
  'id',
  'level',
  'kind',
  'word',
  'show_word',
  'youtube_id',
  'start_s',
  'end_s',
  'updated_at',
];

// ------------------------------------------------------------------ server

function send(res: ServerResponse, status: number, body: unknown) {
  const text = body === null ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-expose-headers': '*',
    'access-control-allow-methods': 'GET,POST,PATCH,DELETE,OPTIONS',
  });
  res.end(text);
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function bearer(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length);
  // The anon key is sent as the bearer when there is no session.
  return token.includes('.') ? token : null;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${PORT}`);
  const path = url.pathname;
  const method = req.method ?? 'GET';
  const email = emailFromToken(bearer(req));

  if (method === 'OPTIONS') return send(res, 204, null);

  // -------------------------------------------------------------- test hooks
  if (path === '/__test/reset' && method === 'POST') {
    cards = seed();
    return send(res, 200, { ok: true });
  }

  if (path.startsWith('/__test/card/')) {
    const id = decodeURIComponent(path.slice('/__test/card/'.length));
    const row = cards.find((card) => card.id === id);
    return row ? send(res, 200, row) : send(res, 404, { message: 'no existe' });
  }

  // -------------------------------------------------------------- GoTrue
  if (path === '/auth/v1/otp' && method === 'POST') {
    const body = await readBody(req);
    const to = String(body.email ?? '');
    // The "magic link" a test follows: /auth/callback?code=<this>
    return send(res, 200, { message_id: null, code: b64url(to) });
  }

  if (path === '/auth/v1/token' && method === 'POST') {
    const grant = url.searchParams.get('grant_type');
    const body = await readBody(req);

    if (grant === 'pkce') {
      const code = String(body.auth_code ?? '');
      try {
        return send(res, 200, session(unb64url(code)));
      } catch {
        return send(res, 400, { error: 'invalid_grant', error_description: 'bad code' });
      }
    }

    if (grant === 'refresh_token') {
      const token = String(body.refresh_token ?? '');
      const who = token.startsWith('refresh-') ? unb64url(token.slice('refresh-'.length)) : '';
      if (!who) return send(res, 400, { error: 'invalid_grant' });
      return send(res, 200, session(who));
    }

    return send(res, 400, { error: 'unsupported_grant_type' });
  }

  if (path === '/auth/v1/user' && method === 'GET') {
    if (!email) return send(res, 401, { message: 'invalid claim: missing sub claim' });
    return send(res, 200, user(email));
  }

  if (path === '/auth/v1/logout' && method === 'POST') return send(res, 204, null);

  // -------------------------------------------------------------- PostgREST
  if (path === '/rest/v1/cards_public' && method === 'GET') {
    const columns = columnsFrom(url.searchParams.get('select'));
    if (columns?.includes('answer')) {
      // The real view has no such column at all.
      return send(res, 400, {
        code: '42703',
        message: 'column cards_public.answer does not exist',
      });
    }
    const rows = cards
      .filter((row) => matches(row, filtersFrom(url.searchParams)))
      .map((row) => project(row, columns ?? PUBLIC_COLUMNS));
    return send(res, 200, rows);
  }

  if (path === '/rest/v1/cards' && method === 'GET') {
    const columns = columnsFrom(url.searchParams.get('select'));
    const wantsAnswer = columns === null || columns.includes('answer');
    if (wantsAnswer && !isAdmin(email)) {
      // Mirrors the column-level grant: anon was never given `answer`.
      return send(res, 403, {
        code: '42501',
        message: 'permission denied for column answer of relation cards',
      });
    }
    const rows = cards
      .filter((row) => matches(row, filtersFrom(url.searchParams)))
      .map((row) => project(row, columns));
    return send(res, 200, rows);
  }

  if (path === '/rest/v1/cards' && method === 'PATCH') {
    if (!isAdmin(email)) {
      return send(res, 403, {
        code: '42501',
        message: 'new row violates row-level security policy for table "cards"',
      });
    }
    const patch = await readBody(req);
    const filters = filtersFrom(url.searchParams);
    let touched = 0;
    cards = cards.map((row) => {
      if (!matches(row, filters)) return row;
      touched++;
      return { ...row, ...patch, updated_at: new Date().toISOString() };
    });
    return send(res, touched > 0 ? 200 : 404, []);
  }

  if (path === '/rest/v1/admins' && method === 'GET') {
    const filters = filtersFrom(url.searchParams);
    // Like the policy admins_read_self: a row comes back only to its owner.
    const rows = ADMINS.filter(
      (admin) =>
        email !== null &&
        admin.toLowerCase() === email.toLowerCase() &&
        filters.every((f) => f.column !== 'email' || admin.toLowerCase() === f.value.toLowerCase()),
    ).map((admin) => ({ email: admin }));
    return send(res, 200, rows);
  }

  return send(res, 404, { message: `sin ruta falsa para ${method} ${path}` });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Supabase falso escuchando en http://127.0.0.1:${PORT} (${cards.length} cartas)`);
});
