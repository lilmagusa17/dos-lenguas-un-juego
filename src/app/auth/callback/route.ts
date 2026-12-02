import { NextResponse, type NextRequest } from 'next/server';
import { appOrigin, safePath } from '@/lib/http';
import { createClient } from '@/lib/supabase/server';

/**
 * Where the magic link lands. Exchanges the one-time code for a session cookie
 * and sends the admin on to the page they were trying to reach.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get('code');
  // Only a path of this app, never an absolute URL: an open redirect here would
  // turn the login email into a way to send an admin anywhere.
  const next = safePath(searchParams.get('next'));
  const origin = appOrigin(request);

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=link`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/login?error=link`);
  }

  return NextResponse.redirect(`${origin}${next}`);
}
