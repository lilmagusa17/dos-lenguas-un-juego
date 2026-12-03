import { expect, test } from '@playwright/test';
import { fakeYouTube, setPlayerTime } from './fake-youtube';
import { loginAsAdmin, resetDeck, storedCard } from './helpers';

test.beforeEach(async ({ page, request }) => {
  await resetDeck(request);
  await fakeYouTube(page);
});

test('el panel está cerrado para quien no tiene sesión', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);

  await page.goto('/admin/imprimir');
  await expect(page).toHaveURL(/\/login/);
});

test('con el enlace del correo entra y ve el estado del mazo', async ({ page }) => {
  await loginAsAdmin(page);

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Cartas', exact: true })).toBeVisible();
  // 76 cartas (67 de juego + 9 pistas), 3 con video en la semilla de prueba.
  await expect(page.getByText('3 de 76 con video.')).toBeVisible();
  await expect(page.getByText('Faltan 73.')).toBeVisible();
});

test('los filtros son enlaces y recortan la cuadrícula', async ({ page }) => {
  await loginAsAdmin(page);

  await page.getByRole('link', { name: 'N1 Playa' }).click();
  await expect(page).toHaveURL(/nivel=1/);
  // 27 letras + 3 pistas de N1.
  await expect(page.getByRole('heading', { name: '30 de 76 cartas' })).toBeVisible();

  await page.getByRole('link', { name: 'Listas' }).click();
  await expect(page).toHaveURL(/nivel=1.*estado=listo/);
  await expect(page.getByText('Ninguna carta coincide con ese filtro.')).toBeVisible();
});

test('configura una carta nueva desde el celular en menos de un minuto', async ({
  page,
  request,
}) => {
  await loginAsAdmin(page);

  const started = Date.now();

  // Scanning the printed card is exactly this: the phone's camera opens /c/<id>.
  await page.goto('/c/n1-02');
  await expect(page.getByText('Editar esta carta')).toBeVisible();

  await page
    .getByRole('textbox', { name: /Link de YouTube/ })
    .fill('https://youtu.be/dQw4w9WgXcQ');
  await expect(page.getByText('Video dQw4w9WgXcQ')).toBeVisible();
  await expect(page.getByTestId('fake-player')).toBeVisible();

  // Marked while watching the sign, not typed as seconds.
  await setPlayerTime(page, 3.5);
  await page.getByRole('button', { name: 'Marcar inicio' }).click();
  await setPlayerTime(page, 9.25);
  await page.getByRole('button', { name: 'Marcar fin' }).click();

  await expect(page.getByRole('spinbutton', { name: /Inicio/ })).toHaveValue('3.5');
  await expect(page.getByRole('spinbutton', { name: /Fin/ })).toHaveValue('9.25');

  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(/Guardado/)).toBeVisible();

  const elapsed = Date.now() - started;

  // Not what the screen says: what was written.
  const stored = await storedCard(request, 'n1-02');
  expect(stored).toMatchObject({
    youtube_id: 'dQw4w9WgXcQ',
    start_s: 3.5,
    end_s: 9.25,
    show_word: true,
  });

  expect(elapsed, `el flujo tomó ${Math.round(elapsed / 1000)} s`).toBeLessThan(60_000);
});

test('un fin marcado antes del inicio no guarda un recorte vacío', async ({ page, request }) => {
  await loginAsAdmin(page);
  await page.goto('/c/n1-03');

  await page
    .getByRole('textbox', { name: /Link de YouTube/ })
    .fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await expect(page.getByTestId('fake-player')).toBeVisible();

  await page.getByRole('spinbutton', { name: /Inicio/ }).fill('20');
  await page.getByRole('spinbutton', { name: /Fin/ }).fill('5');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(/Guardado/)).toBeVisible();

  const stored = await storedCard(request, 'n1-03');
  expect(stored.start_s).toBe(20);
  expect(stored.end_s).toBeNull();
});

test('el campo de la pista N3 acepta una oración completa y la guarda', async ({
  page,
  request,
}) => {
  await loginAsAdmin(page);
  await page.goto('/c/p-33');

  const field = page.getByRole('textbox', { name: /Oración de la pista/ });
  await expect(field).toHaveValue('Sofía camina con cuatro perros');

  await field.fill('Sofía busca cuatro perros');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText(/Guardado/)).toBeVisible();

  const stored = await storedCard(request, 'p-33');
  expect(stored.word).toBe('Sofía busca cuatro perros');
  // A clue can never be talked into showing its text.
  expect(stored.show_word).toBe(false);
});

test('avisa cuando la oración se sale del molde, sin impedir guardarla', async ({ page }) => {
  await loginAsAdmin(page);
  await page.goto('/c/p-33');

  await page.getByRole('textbox', { name: /Oración de la pista/ }).fill('Cinco perros caminan');

  await expect(page.getByText(/Revisa la oración/)).toBeVisible();
  await expect(page.getByText(/la respuesta de la carta es 4/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar' })).toBeEnabled();
});

test('la hoja de QR sale completa antes de que existan los videos', async ({ page }) => {
  await loginAsAdmin(page, '/admin/imprimir');

  await expect(page.getByRole('heading', { name: 'Hoja de QR' })).toBeVisible();
  // Only the 67 game cards: the printed clue cards carry no QR.
  await expect(page.getByText('67 cartas · 5 páginas A4')).toBeVisible();

  // One drawn QR per printed card, each with its id beside it.
  await expect(page.locator('.qr-code svg')).toHaveCount(67, { timeout: 60_000 });
  await expect(page.locator('.qr-cell').first()).toContainText('n1-01');
  await expect(page.locator('.qr-cell').last()).toContainText('n3-20');
  await expect(page.locator('.qr-cell', { hasText: 'p-' })).toHaveCount(0);
});

test('desde la cuadrícula se llega a la carta y se vuelve', async ({ page }) => {
  await loginAsAdmin(page);

  await page.getByRole('link', { name: 'Pistas' }).click();
  await page.getByRole('link', { name: /p-31/ }).click();

  await expect(page).toHaveURL(/\/c\/p-31$/);
  await expect(page.getByText(/Respuesta del cofre: 2/)).toBeVisible();

  await page.getByRole('link', { name: /Todas las cartas/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
});

test('salir cierra la sesión', async ({ page }) => {
  await loginAsAdmin(page);
  await page.getByRole('button', { name: 'Salir' }).click();

  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
});
