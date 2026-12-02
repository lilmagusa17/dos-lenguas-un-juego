import { createClient } from './supabase/server';

/**
 * The signed-in admin's email, or null.
 *
 * Two conditions, not one: there has to be a session, and that session's email
 * has to be in the `admins` table. Being able to log in is not being an admin —
 * anyone with an email can get a magic link from Supabase Auth.
 *
 * The check is a query against `admins`, whose RLS policy only lets a row be
 * read by its own owner, so this returns a row exactly when the person is an
 * admin. The server never decides this from a cookie it wrote itself.
 */
export async function getAdminEmail(): Promise<string | null> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const email = user?.email;
  if (!email) return null;

  const { data } = await supabase
    .from('admins')
    .select('email')
    .ilike('email', email)
    .maybeSingle();

  return data ? email : null;
}
