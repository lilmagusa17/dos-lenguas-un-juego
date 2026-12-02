import { NextResponse, type NextRequest } from 'next/server';
import { appOrigin } from '@/lib/http';
import { createClient } from '@/lib/supabase/server';

/** Signs the admin out. POST only, so no link or prefetch can end a session. */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  return NextResponse.redirect(`${appOrigin(request)}/login`, { status: 303 });
}
