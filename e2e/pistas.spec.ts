import { expect, test, type Page } from '@playwright/test';
import { fakeYouTube } from './fake-youtube';
import { resetDeck } from './helpers';

/**
 * The clue cards, which are where this app could actually spoil the game: the
 * printed word is the puzzle, and the answer is the digit that opens the chest.
 */
test.beforeEach(async ({ page, request }) => {
  await resetDeck(request);
  await fakeYouTube(page);
});

/**
 * How tall the revealed panel is on screen.
 *
 * Measured, not asked: the text sits inside a collapsed grid row with
 * `overflow: hidden`, and `toBeHidden()` would pass on the paragraph's own box
 * while a human sees nothing. Height is what the child in front of the phone
 * actually experiences.
 */
async function revealHeight(page: Page): Promise<number> {
  const box = await page.locator('#reveal-panel').boundingBox();
  return box?.height ?? 0;
}

test('la palabra de una pista no se ve hasta pulsar Comprobar', async ({ page }) => {
  await page.goto('/c/p-21');

  await expect(page.getByText('CARTA PISTA')).toBeVisible();
  await expect(page.getByText('21', { exact: true })).toBeVisible();

  const button = page.getByRole('button', { name: /Comprobar/ });
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(await revealHeight(page)).toBeLessThan(2);

  await button.click();

  await expect.poll(() => revealHeight(page)).toBeGreaterThan(40);
  await expect(page.getByText('PEZ', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Ocultar/ }).click();
  await expect.poll(() => revealHeight(page)).toBeLessThan(2);
});

test('la respuesta del cofre no viaja en el HTML de una pista', async ({ page }) => {
  for (const id of ['p-21', 'p-31']) {
    const response = await page.goto(`/c/${id}`);
    const html = (await response?.text()) ?? '';
    // Not "the digit is hidden": the column is not in the query at all.
    expect(html).not.toContain('answer');
  }
});

test('en N3 Comprobar revela la oración completa, con el número en letras', async ({ page }) => {
  await page.goto('/c/p-31');

  expect(await revealHeight(page)).toBeLessThan(2);
  await page.getByRole('button', { name: /Comprobar/ }).click();
  await expect.poll(() => revealHeight(page)).toBeGreaterThan(30);

  const sentence = page.getByText('Luis busca dos gatos');
  await expect(sentence).toBeVisible();
  // The whole sentence, in one flat piece: nothing highlights the number.
  await expect(sentence).toHaveClass('sentence');

  const text = (await sentence.textContent()) ?? '';
  expect(text).toMatch(/dos/);
  expect(text).not.toMatch(/\d/);
});

test('cada pista abre cerrada, también al volver a entrar', async ({ page }) => {
  await page.goto('/c/p-21');
  await page.getByRole('button', { name: /Comprobar/ }).click();
  await expect.poll(() => revealHeight(page)).toBeGreaterThan(40);

  await page.reload();

  // Pressed after the child answered: an open panel on arrival would be a bug.
  await expect(page.getByRole('button', { name: /Comprobar/ })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
  expect(await revealHeight(page)).toBeLessThan(2);
});
