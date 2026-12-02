import type { NextRequest } from 'next/server';

/**
 * Where to send the browser back to, taken from the request itself.
 *
 * Not `request.nextUrl.origin`: behind a proxy — Vercel in production, the dev
 * server locally — that is the server's own idea of its address, which can be
 * a different host from the one the admin is actually on. A redirect to another
 * host loses the session cookie that was just set, and the admin lands back on
 * the login screen with no clue why.
 */
export function appOrigin(request: NextRequest): string {
  const host =
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    request.nextUrl.host;
  const protocol =
    request.headers.get('x-forwarded-proto') ?? request.nextUrl.protocol.replace(':', '');

  return `${protocol}://${host}`;
}

/** Only a path of this app: an absolute URL here would be an open redirect. */
export function safePath(raw: string | null, fallback = '/admin'): string {
  if (!raw) return fallback;
  return raw.startsWith('/') && !raw.startsWith('//') ? raw : fallback;
}
