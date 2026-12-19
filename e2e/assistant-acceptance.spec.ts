import { expect, test, Page, TestInfo } from '@playwright/test';
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});
async function loaded(page: Page, source: string) {
  const image = page.locator('.assistant-visual img');
  await expect(image).toHaveAttribute('src', source);
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0))
    .toBe(true);
}
async function scenario(page: Page, key: string) {
  await page.goto('/?example=' + key);
  await expect(page.getByRole('heading', { name: 'Configuración del asistente' })).toBeVisible();
  await expect(page.locator('pim-floating-assistant')).toHaveCount(1);
}
async function evidence(page: Page, info: TestInfo, name: string) {
  // The example reserves bottom space so its observed status can be read above the floating widget.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  if ((page.viewportSize()?.width ?? 0) < 560) {
    const summary = await page.getByTestId('preload-summary').boundingBox();
    const widget = await page.locator('.assistant-shell').boundingBox();
    expect(summary).not.toBeNull();
    expect(widget).not.toBeNull();
    expect(summary!.y + summary!.height).toBeLessThanOrEqual(widget!.y);
  }
  const path = info.outputPath(name + '.png');
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  await info.attach(name, { path, contentType: 'image/png' });
}
test('standalone widget selects stills, initial policy and reduced motion', async ({ page }) => {
  const images: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'image' && r.url().includes('/assets/'))
      images.push(new URL(r.url()).pathname);
  });
  await page.goto('/?widget');
  await loaded(page, 'assets/emotions/web-pet-idle-still.svg');
  await expect
    .poll(() => [...new Set(images)].sort())
    .toEqual([
      '/assets/emotions/web-pet-hover-still.svg',
      '/assets/emotions/web-pet-idle-still.svg'
    ]);
  await expect(page.locator('.assistant-mascot')).toHaveCSS('animation-name', 'none');
  await expect(page.locator('.assistant-mascot')).toHaveCSS('transition-duration', '0s');
  await expect(page.locator('pim-assistant-acceptance-example')).toHaveCount(0);
});
test('custom provider, host commands and observable preload run without internal edits', async ({
  page
}, info) => {
  await scenario(page, 'custom');
  await expect(page.getByTestId('preload-summary')).toContainText('2 cargadas');
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption({ label: 'Pensar' });
  await expect(page.getByLabel('Estado solicitado')).toHaveText('pensando');
  await loaded(page, 'assets/demo/host-thinking.svg');
  await evidence(page, info, 'custom');
  await page
    .getByRole('combobox', { name: 'Emoción de prueba' })
    .selectOption({ label: 'Confirmar brevemente' });
  await expect(page.getByLabel('Estado solicitado')).toHaveText('exitoso');
  await expect(page.getByLabel('Estado solicitado')).toHaveText('reposo');
  await loaded(page, 'assets/emotions/web-pet-idle-still.svg');
});
test('missing lookup uses Idle while preserving requested emotion', async ({ page }, info) => {
  await scenario(page, 'lookup');
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption({ label: 'Pensar' });
  await expect(page.getByLabel('Estado solicitado')).toHaveText('pensando');
  await loaded(page, 'assets/emotions/web-pet-idle-still.svg');
  await expect(page.locator('.assistant-visual img')).toHaveAttribute('alt', 'Web Pet reposo');
  await evidence(page, info, 'lookup');
});
test('real missing image returns 404, settles preload and recovers Idle', async ({
  page
}, info) => {
  const preloaded = page.waitForResponse((r) =>
    r.url().endsWith('/assets/demo/missing-thinking.webp')
  );
  await scenario(page, 'missing');
  expect((await preloaded).status()).toBe(404);
  await expect(page.getByTestId('preload-summary')).toContainText('1 fallida');
  const failed = page.waitForResponse((r) =>
    r.url().endsWith('/assets/demo/missing-thinking.webp')
  );
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption({ label: 'Pensar' });
  expect((await failed).status()).toBe(404);
  await expect(page.getByLabel('Estado solicitado')).toHaveText('pensando');
  await loaded(page, 'assets/emotions/web-pet-idle-still.svg');
  await evidence(page, info, 'missing');
});
test('terminal failure keeps named controls, focus and valid emotion recovery', async ({
  page
}, info) => {
  await scenario(page, 'terminal');
  await expect(page.getByTestId('preload-summary')).toContainText('2 fallidas');
  await expect(page.locator('.assistant-visual img')).toHaveCount(0);
  await expect(page.locator('.assistant-visual')).toHaveText('Web');
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption({ label: 'Pensar' });
  await expect(page.getByLabel('Estado solicitado')).toHaveText('pensando');
  await expect(page.locator('.assistant-visual img')).toHaveCount(0);
  const mascot = page.getByRole('button', { name: 'Abrir panel de Web Pet', exact: true });
  await mascot.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Minimizar Web Pet', exact: true }).click();
  await expect(mascot).toBeFocused();
  await evidence(page, info, 'terminal');
  await page.getByRole('button', { name: 'Ocultar asistente', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Mostrar Web Pet', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Mostrar asistente', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Abrir panel de Web Pet', exact: true })
  ).toBeFocused();
  await expect(page.locator('.assistant-visual img')).toHaveCount(0);
  await page
    .getByRole('combobox', { name: 'Emoción de prueba' })
    .selectOption({ label: 'Confirmar brevemente' });
  await loaded(page, 'assets/emotions/web-pet-success-still.svg');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
