import { expect, test } from '@playwright/test';
import { fakeYouTube, playerCalls, setPlayerTime } from './fake-youtube';
import { resetDeck } from './helpers';

/**
 * The family's path, and nothing else: scan a printed card, watch the sign.
 * No login, no account, no menu — the first screen is the video.
 */
test.beforeEach(async ({ page, request }) => {
  await resetDeck(request);
  await fakeYouTube(page);
});

test('sin escanear: desde el inicio se busca la palabra impresa y se abre su carta', async ({
  page,
}) => {
  await page.goto('/');

  // Los tres niveles, cada uno con su nombre al lado del color.
  await expect(page.getByRole('heading', { name: /Nivel 1 · Playa/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Nivel 2 · Jungla/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Nivel 3 · Cueva/ })).toBeVisible();

  // Las letras salen en mayúscula, como están impresas en la carta.
  await expect(page.getByRole('link', { name: 'Ñ', exact: true })).toHaveAttribute(
    'href',
    '/c/n1-15',
  );

  // Las pistas no se listan: su palabra es el reto.
  await expect(page.getByRole('link', { name: 'PEZ', exact: true })).toHaveCount(0);

  await page.getByRole('link', { name: 'caballo', exact: true }).click();
  await expect(page).toHaveURL(/\/c\/n2-01$/);
  await expect(page.getByText('caballo')).toBeVisible();

  // Y se puede volver a la lista sin el botón atrás del teléfono.
  await page.getByRole('link', { name: /Buscar otra carta/ }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('escanear la carta abre el video y lo repite en bucle', async ({ page }) => {
  await page.goto('/c/n2-01');

  await expect(page.getByText('Nivel 2 · Jungla')).toBeVisible();
  await expect(page.getByText('caballo')).toBeVisible();
  await expect(page.getByTestId('fake-player')).toBeVisible();

  // The clip starts where the admin marked it, not at the top of the video.
  await expect
    .poll(async () => (await playerCalls(page)).seeks)
    .toContain(12.4);
  expect((await playerCalls(page)).videos).toContain('dQw4w9WgXcQ');

  const before = (await playerCalls(page)).seeks.length;

  // Past the end of the clip: the loop has to jump back to the start by hand,
  // because the iframe's own loop parameter ignores it.
  await setPlayerTime(page, 16);
  await expect.poll(async () => (await playerCalls(page)).seeks.length).toBeGreaterThan(before);
  const seeks = (await playerCalls(page)).seeks;
  expect(seeks[seeks.length - 1]).toBe(12.4);
});

test('Repetir vuelve al inicio del recorte', async ({ page }) => {
  await page.goto('/c/n2-01');
  await expect(page.getByTestId('fake-player')).toBeVisible();

  const before = (await playerCalls(page)).plays;
  await page.getByRole('button', { name: /Repetir/ }).click();

  const after = await playerCalls(page);
  expect(after.plays).toBeGreaterThan(before);
  expect(after.seeks[after.seeks.length - 1]).toBe(12.4);
});

test('la cámara lenta queda marcada y cambia la velocidad del reproductor', async ({ page }) => {
  await page.goto('/c/n2-01');
  await expect(page.getByTestId('fake-player')).toBeVisible();

  const slow = page.getByRole('button', { name: /0\.5/ });
  await expect(slow).toHaveAttribute('aria-pressed', 'false');
  await slow.click();

  await expect(slow).toHaveAttribute('aria-pressed', 'true');
  expect((await playerCalls(page)).rates).toContain(0.5);
});

test('una carta sin video lo dice con amabilidad, sin botones que no sirven', async ({ page }) => {
  await page.goto('/c/n3-04');

  await expect(page.getByText('Esta carta aún no tiene video')).toBeVisible();
  await expect(page.getByRole('button', { name: /Repetir/ })).toHaveCount(0);
  // The id stays readable in the header: it is what an adult reads out.
  await expect(page.getByText('n3-04')).toBeVisible();
});

test('un id que no está impreso no existe', async ({ page }) => {
  for (const id of ['n9-99', 'p-14', 'n2-5']) {
    const response = await page.goto(`/c/${id}`);
    expect(response?.status()).toBe(404);
  }
});

test('la familia nunca ve el panel de admin', async ({ page }) => {
  await page.goto('/c/n2-01');
  await expect(page.getByText('Editar esta carta')).toHaveCount(0);
  await expect(page.getByRole('link', { name: /Todas las cartas/ })).toHaveCount(0);
});
