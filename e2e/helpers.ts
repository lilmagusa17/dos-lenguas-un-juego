import { expect, type APIRequestContext, type Page } from '@playwright/test';

export const ADMIN_EMAIL = 'admin@icesi.edu.co';
export const FAKE_SUPABASE = 'http://127.0.0.1:54321';

/** Puts the fake database back to the seeded deck, so specs do not depend on each other. */
export async function resetDeck(request: APIRequestContext): Promise<void> {
  const response = await request.post(`${FAKE_SUPABASE}/__test/reset`);
  expect(response.ok()).toBeTruthy();
}

/** The row as it is actually stored: what the admin's Guardar really wrote. */
export async function storedCard(
  request: APIRequestContext,
  id: string,
): Promise<Record<string, unknown>> {
  const response = await request.get(`${FAKE_SUPABASE}/__test/card/${id}`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as Record<string, unknown>;
}

/**
 * Signs in the way an admin does: ask for the link, then open it.
 *
 * The magic link is followed for real, through /auth/callback, so the session
 * cookies are the ones @supabase/ssr writes — not something the test forged.
 */
export async function loginAsAdmin(page: Page, next = '/admin'): Promise<void> {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox', { name: /Tu correo/ }).fill(ADMIN_EMAIL);
  await page.getByRole('button', { name: /Enviarme el enlace/ }).click();
  await expect(page.getByText(/Revisa tu correo/)).toBeVisible();

  // The fake GoTrue accepts base64url(email) as the one-time code, which is
  // what it put in the "email" it did not send.
  const code = Buffer.from(ADMIN_EMAIL, 'utf8').toString('base64url');
  await page.goto(`/auth/callback?code=${code}&next=${encodeURIComponent(next)}`);
}
