import { expect, test, Page } from '@playwright/test';

async function open(page: Page) {
  await page.goto('/integration/?case=products');
  await page.getByRole('button', { name: 'Abrir panel de Luma', exact: true }).click();
  return page.getByRole('region', { name: 'Conversación del catálogo' });
}
async function search(page: Page, text: string) {
  const input = page.getByRole('textbox', { name: 'Tu mensaje' });
  await input.fill(text);
  await input.press('Enter');
}
async function withinViewport(page: Page) {
  const panel = page.getByRole('complementary', { name: 'Luma' });
  const box = await panel.boundingBox();
  expect(box).not.toBeNull();
  const viewport = page.viewportSize()!;
  expect(box!.x).toBeGreaterThanOrEqual(10);
  expect(box!.y).toBeGreaterThanOrEqual(10);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width - 10);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height - 10);
  expect(await page.getByRole('log').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(await page.locator('body').evaluate((el) => el.scrollWidth <= window.innerWidth)).toBe(
    true
  );
}

test('installed products preserve identity, block duplicates, retry and render partial stock', async ({
  page
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const chat = await open(page);
  await chat.getByRole('button', { name: 'Ver opciones', exact: true }).click();
  const options = chat.getByRole('list', { name: 'Opciones de productos' });
  await expect(options.locator('pim-chat-product-card')).toHaveCount(2);
  const blue = options.getByRole('region', { name: /Azul noche$/ });
  const clay = options.getByRole('region', { name: /Terracota$/ });
  await expect(blue.getByText('Consultando…', { exact: true })).toHaveCount(2);
  await expect(blue.getByText('$ 3.200', { exact: true })).toBeVisible();
  await expect(clay.getByRole('img')).toHaveCount(0);
  await blue.scrollIntoViewIfNeeded();
  await expect(blue.locator('img')).toBeVisible();
  expect(
    await blue
      .locator('img')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)
  ).toBe(true);
  await withinViewport(page);
  const capture = testInfo.outputPath('product-options.png');
  await page.screenshot({ path: capture });
  await testInfo.attach('product-options', { path: capture, contentType: 'image/png' });

  const stock = blue.getByRole('button', { name: /^Consultar stock/ });
  await stock.focus();
  if (testInfo.project.name === 'mobile') await stock.tap();
  else await stock.press('Enter');
  await expect(chat.getByRole('button', { name: 'Cancelar consulta' })).toBeVisible();
  await expect(stock).toBeDisabled();
  await expect(clay.getByRole('button', { name: /^Elegir opción/ })).toBeDisabled();
  await stock.dispatchEvent('click');
  await expect(page.getByRole('region', { name: 'Prueba de productos' })).toContainText(
    'Consultas 2'
  );
  await expect(chat.getByRole('alert')).toContainText('No pude completar la consulta');
  await expect(chat.getByRole('alert')).not.toContainText('Private');
  await chat.getByRole('button', { name: 'Reintentar consulta' }).click();
  const latest = chat.getByRole('list', { name: 'Opciones de productos' }).last();
  await expect(latest.getByText('Disponible', { exact: true })).toBeVisible();
  await expect(latest.getByText('Error al consultar', { exact: true })).toBeVisible();
  await expect(
    latest.getByText('No pudimos consultar esta sucursal.', { exact: false })
  ).toBeVisible();
  await expect(latest.getByText('Azul noche', { exact: true })).toBeVisible();
  await expect(chat.locator('.assistant-chat__message--user')).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Prueba de productos' })).toContainText(
    'pot-blue-10 / stock'
  );
  await expect(chat.getByRole('textbox')).toBeFocused();
  await withinViewport(page);
  const card = latest.locator('pim-chat-product-card');
  // Long product labels and stock details can exceed the log's mobile height.
  // Verify both ends of the card can be reached inside the scrollable history.
  const heading = card.getByRole('heading');
  await heading.scrollIntoViewIfNeeded();
  await expect(heading).toBeInViewport({ ratio: 0.9 });
  const stockAgain = card.getByRole('button', { name: /^Consultar stock/ });
  await stockAgain.scrollIntoViewIfNeeded();
  await expect(stockAgain).toBeInViewport({ ratio: 0.9 });
  await expect(stockAgain).toBeEnabled();
  const stockCapture = testInfo.outputPath('product-partial-stock.png');
  await page.screenshot({ path: stockCapture });
  await testInfo.attach('product-partial-stock', { path: stockCapture, contentType: 'image/png' });
  await clay.getByRole('button', { name: /^Elegir opción/ }).press('Enter');
  await expect(
    chat.getByText('Opción elegida en el host: pot-clay-10', { exact: true })
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('one result, missing image, stock unknown, empty and escaped text remain usable', async ({
  page
}, testInfo) => {
  const chat = await open(page);
  await search(page, 'uno');
  await expect(chat.locator('pim-chat-product-card')).toHaveCount(1);
  await expect(chat.getByText('Sin stock', { exact: true })).toBeVisible();
  await expect(chat.getByText('Sin información', { exact: true })).toBeVisible();
  await expect(chat.locator('.product-card__image')).toHaveCount(0);
  await withinViewport(page);
  const capture = testInfo.outputPath('product-single.png');
  await page.screenshot({ path: capture });
  await testInfo.attach('product-single', { path: capture, contentType: 'image/png' });
  await search(page, 'vacio');
  await expect(chat.getByRole('status')).toContainText('No encontré resultados');
  await expect(chat.locator('pim-chat-product-card')).toHaveCount(1);
  await search(page, 'texto');
  await expect(
    chat.getByRole('heading', { name: '<img src=x onerror=alert(1)>', exact: true })
  ).toBeVisible();
  await expect(chat.getByText('<b>Texto literal</b>', { exact: true })).toBeVisible();
  await expect(chat.locator('img[src="x"],b')).toHaveCount(0);
  await withinViewport(page);
});

test('cancelling an action rejects its late result after a newer search', async ({ page }) => {
  const chat = await open(page);
  await search(page, 'opciones');
  const stock = chat.getByRole('button', { name: /^Consultar stock.*Azul noche$/ });
  await page.clock.install();
  await stock.press('Enter');
  await chat.getByRole('button', { name: 'Cancelar consulta' }).click();
  await expect(chat.getByRole('status')).toContainText('Consulta cancelada');
  await search(page, 'uno');
  await expect(chat.getByText('Una opción para tu búsqueda.', { exact: true })).toBeVisible();
  await expect(chat.getByRole('alert')).toHaveCount(0);
  // A later reply/rejection from the cancelled action must not alter the new result.
  await expect
    .poll(() => page.getByRole('region', { name: 'Prueba de productos' }).textContent())
    .toContain('Consultas 3');
  await page.clock.runFor(1600);
  await expect(chat.getByRole('alert')).toHaveCount(0);
  await expect(chat.getByText('Disponibilidad de la opción elegida.', { exact: true })).toHaveCount(
    0
  );
  await expect(chat.getByText('Una opción para tu búsqueda.', { exact: true })).toBeVisible();
});

test('installed host suggestions dispatch their configured prompt', async ({ page }) => {
  const chat = await open(page);
  await expect(page.getByText('Catálogo de ejemplo', { exact: true })).toBeVisible();
  const chip = chat.getByRole('button', { name: '¿Qué puedo hacer?', exact: true });
  await chip.press('Enter');
  await expect(chat.getByText('ayuda', { exact: true })).toBeVisible();
  await expect(chat.getByText('Podés consultar las opciones y su disponibilidad.')).toBeVisible();
  await expect(chat.getByRole('textbox')).toBeFocused();
  await withinViewport(page);
});
