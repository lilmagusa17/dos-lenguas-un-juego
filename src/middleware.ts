import type { NextRequest } from 'next/server';
import { updateSession } from './lib/supabase/middleware';

/**
 * Runs on /admin only.
 *
 * /c/[id] is deliberately left out: that is the family's route, it must open
 * from a QR with no session, no cookie and no redirect.
 */
export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
