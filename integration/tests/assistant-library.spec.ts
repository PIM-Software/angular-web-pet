import { expect, Page, test, TestInfo } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});
async function open(page: Page, mode = 'alpha') {
  await page.goto('?case=' + mode);
  await expect(
    page.getByRole('heading', { name: 'Angular Web Pet en otro host', exact: true })
  ).toBeVisible();
  await expect(page.locator('pim-floating-assistant')).toHaveCount(1);
}
async function image(page: Page, path: string) {
  const node = page.locator('.assistant-visual img');
  await expect(node).toHaveAttribute('src', path);
  await expect
    .poll(() => node.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0))
    .toBe(true);
}
async function command(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true }).click();
}
async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const state = await page.getByLabel('Estado del asistente', { exact: true }).boundingBox();
  const widget = await page.locator('.assistant-shell').boundingBox();
  expect(state).not.toBeNull();
  expect(widget).not.toBeNull();
  if ((page.viewportSize()?.width ?? 0) < 560)
    expect(state!.y + state!.height).toBeLessThanOrEqual(widget!.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const path = info.outputPath(name + '.png');
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  await info.attach(name, { path, contentType: 'image/png' });
}

test('archive consumer loads relocated assets under a nested base and executes public commands', async ({
  page
}, info) => {
  const responses: { url: string; status: number }[] = [];
  page.on('response', (r) => {
    if (r.request().resourceType() === 'image')
      responses.push({ url: new URL(r.url()).pathname, status: r.status() });
  });
  await open(page);
  await image(page, 'companion/emotions/web-pet-idle-still.svg');
  await command(page, 'Pensar');
  await image(page, 'host-assets/thinking.svg');
  await expect(page.getByLabel('Estado del asistente', { exact: true })).toHaveText('pensando');
  await capture(page, info, 'external-custom');
  await command(page, 'Restaurar panel');
  await expect(page.getByRole('complementary', { name: 'Web Pet' })).toBeVisible();
  await expect(page.getByLabel('Panel', { exact: true })).toHaveText('Abierto');
  await command(page, 'Minimizar');
  await expect(page.getByRole('complementary', { name: 'Web Pet' })).toHaveCount(0);
  await expect(page.getByLabel('Estado del asistente', { exact: true })).toHaveText('pensando');
  await command(page, 'Confirmar brevemente');
  await image(page, 'companion/emotions/web-pet-success-still.svg');
  await expect(page.getByLabel('Estado del asistente', { exact: true })).toHaveText('reposo');
  await command(page, 'Ocultar');
  await expect(page.getByLabel('Visibilidad', { exact: true })).toHaveText('Oculto');
  await command(page, 'Mostrar');
  await image(page, 'companion/emotions/web-pet-idle-still.svg');
  await expect(
    page.getByRole('button', { name: 'Abrir panel de Web Pet', exact: true })
  ).toBeFocused();
  expect(
    responses.some(
      (r) => r.url === '/integration/companion/emotions/web-pet-idle-still.svg' && r.status === 200
    )
  ).toBe(true);
  expect(
    responses.some((r) => r.url === '/integration/host-assets/thinking.svg' && r.status === 200)
  ).toBe(true);
  expect(responses.every((r) => r.status === 200 && r.url.startsWith('/integration/'))).toBe(true);
  expect((await page.request.get('/assets/emotions/web-pet-idle-still.svg')).status()).toBe(404);
});

test('custom keys isolate saved position and visibility across reloads and host cases', async ({
  page
}) => {
  await open(page);
  await command(page, 'Cambiar ubicación');
  await expect(page.getByLabel('Posición', { exact: true })).toHaveText('80, 120');
  await command(page, 'Ocultar');
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem('external-assistant:alpha') ?? '{}').hidden
      )
    )
    .toBe(true);
  await page.reload();
  await expect(page.getByLabel('Visibilidad', { exact: true })).toHaveText('Oculto');
  await expect(page.getByLabel('Posición', { exact: true })).toHaveText('80, 120');
  await open(page, 'beta');
  await expect(page.getByLabel('Visibilidad', { exact: true })).toHaveText('Visible');
  await expect(page.getByLabel('Posición', { exact: true })).not.toHaveText('80, 120');
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('external-assistant:alpha') ?? '{}'))
  ).toMatchObject({ x: 80, y: 120, hidden: true });
  expect(await page.evaluate(() => localStorage.getItem('angular-web-pet:state'))).toBeNull();
  await open(page, 'alpha');
  await expect(page.getByLabel('Visibilidad', { exact: true })).toHaveText('Oculto');
  await command(page, 'Mostrar');
  await expect(page.getByLabel('Posición', { exact: true })).toHaveText('80, 120');
});

async function blockStorage(page: Page) {
  await page.addInitScript(() => {
    let accesses = 0;
    Object.defineProperty(window, '__storageAccesses', { get: () => accesses });
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        accesses++;
        throw new DOMException('Storage blocked for validation', 'SecurityError');
      }
    });
  });
}
test('persistence opt-out never touches storage and keeps clamped viewport geometry', async ({
  page
}, info) => {
  await blockStorage(page);
  await open(page, 'disabled');
  await image(page, 'companion/emotions/web-pet-idle-still.svg');
  expect(await page.evaluate(() => Reflect.get(window, '__storageAccesses'))).toBe(0);
  await command(page, 'Ocultar');
  await command(page, 'Mostrar');
  await command(page, 'Cambiar ubicación');
  await expect(page.getByLabel('Posición', { exact: true })).toHaveText('80, 120');
  expect(await page.evaluate(() => Reflect.get(window, '__storageAccesses'))).toBe(0);
  await page.reload();
  await expect(page.getByLabel('Visibilidad', { exact: true })).toHaveText('Visible');
  await expect(page.getByLabel('Posición', { exact: true })).not.toHaveText('80, 120');
  await image(page, 'companion/emotions/web-pet-idle-still.svg');
  expect(await page.evaluate(() => Reflect.get(window, '__storageAccesses'))).toBe(0);
  await capture(page, info, 'external-no-storage');
});

test('blocked storage preserves actual viewport and enabled keyboard movement', async ({
  page
}) => {
  await blockStorage(page);
  await open(page, 'drag');
  await image(page, 'companion/emotions/web-pet-idle-still.svg');
  const expected = { x: page.viewportSize()!.width - 140, y: page.viewportSize()!.height - 140 };
  await expect(page.getByLabel('Posición', { exact: true })).toHaveText(
    `${expected.x}, ${expected.y}`
  );
  const mascot = page.getByRole('button', { name: 'Abrir panel de Web Pet', exact: true });
  await mascot.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByLabel('Posición', { exact: true })).toHaveText(
    `${expected.x - 20}, ${expected.y}`
  );
  const box = await page.locator('.assistant-shell').boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  expect(await page.evaluate(() => Reflect.get(window, '__storageAccesses'))).toBeGreaterThan(0);
});

test('drag option disables both pointer and keyboard movement while opt-in dragging works', async ({
  page
}) => {
  await open(page);
  const position = await page.getByLabel('Posición', { exact: true }).textContent();
  const mascot = page.locator('.assistant-mascot');
  await expect(page.locator('.assistant-shell')).toHaveClass(/cdk-drag-disabled/);
  await expect(mascot).not.toHaveAttribute('aria-keyshortcuts');
  await mascot.focus();
  await page.keyboard.press('ArrowLeft');
  const box = await mascot.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await page.mouse.move(box!.x - 50, box!.y - 40, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByLabel('Posición', { exact: true })).toHaveText(position!);
  await open(page, 'drag');
  const before = await page.getByLabel('Posición', { exact: true }).textContent();
  const draggable = page.locator('.assistant-mascot');
  const start = await draggable.boundingBox();
  expect(start).not.toBeNull();
  await page.mouse.move(start!.x + start!.width / 2, start!.y + start!.height / 2);
  await page.mouse.down();
  await page.mouse.move(start!.x - 40, start!.y - 30, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByLabel('Posición', { exact: true })).not.toHaveText(before!);
});

test('host config activates inactivity in the installed package without replacing thinking', async ({
  page
}) => {
  await page.clock.install();
  await open(page, 'inactivity');
  await image(page, 'companion/emotions/web-pet-idle-still.svg');
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  await command(page, 'Volver a reposo');
  await page.clock.runFor(5100);
  await expect(page.getByLabel('Estado del asistente', { exact: true })).toHaveText('durmiendo');
  await page.keyboard.press('a');
  await page.clock.runFor(32);
  await expect(page.getByLabel('Estado del asistente', { exact: true })).toHaveText('reposo');
  await command(page, 'Pensar');
  await page.clock.runFor(6000);
  await expect(page.getByLabel('Estado del asistente', { exact: true })).toHaveText('pensando');
});
