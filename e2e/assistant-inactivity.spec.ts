import { expect, Page, test, TestInfo } from '@playwright/test';

test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([]);
});

async function open(page: Page, enabled = true) {
  await page.clock.install();
  await page.goto(enabled ? '/?example=inactivity' : '/?widget');
  await expect(page.locator('.assistant-visual img')).toHaveAttribute('alt', 'Web Pet reposo');
  if (enabled) {
    await expect(
      page.getByRole('heading', { name: 'Ejemplo de inactividad', exact: true })
    ).toBeVisible();
    await expect(page.getByTestId('preload-summary')).toContainText('1 cargada');
  }
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
  if (enabled) {
    await page
      .getByRole('combobox', { name: 'Emoción de prueba' })
      .selectOption({ label: 'Volver a reposo' });
    await page.clock.runFor(32);
  }
}
async function state(page: Page, value: string) {
  await expect(page.getByLabel('Estado solicitado')).toHaveText(value);
}
async function evidence(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const image = page.locator('.assistant-visual img');
  await expect
    .poll(() => image.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0))
    .toBe(true);
  if ((page.viewportSize()?.width ?? 0) < 560) {
    const summary = await page.getByTestId('preload-summary').boundingBox();
    const widget = await page.locator('.assistant-shell').boundingBox();
    expect(summary).not.toBeNull();
    expect(widget).not.toBeNull();
    expect(summary!.y + summary!.height).toBeLessThanOrEqual(widget!.y);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const path = info.outputPath(name + '.png');
  await page.screenshot({ path, fullPage: true, animations: 'disabled' });
  await info.attach(name, { path, contentType: 'image/png' });
}

test('standalone widget keeps automatic inactivity disabled', async ({ page }) => {
  await open(page, false);
  await page.clock.fastForward(120000);
  await expect(page.locator('.assistant-visual img')).toHaveAttribute('alt', 'Web Pet reposo');
});

test('same-turn hide/show and busy/reset each start a full interval', async ({ page }) => {
  await open(page);
  for (const first of ['Ocultar asistente', 'Pensar']) {
    await page
      .getByRole('combobox', { name: 'Emoción de prueba' })
      .selectOption({ label: 'Volver a reposo' });
    await page.clock.runFor(4000);
    await page.evaluate((label) => {
      if (label === 'Pensar') {
        const select = document.querySelector('select')!;
        for (const value of ['thinking', 'idle']) {
          select.value = value;
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
      }
      const buttons = Array.from(document.querySelectorAll('button'));
      const run = (text: string) => {
        const button = buttons.find((b) => b.textContent?.trim() === text);
        if (!button) throw new Error('Missing host command: ' + text);
        button.click();
      };
      run(label);
      run('Mostrar asistente');
    }, first);
    await page.clock.runFor(4000);
    await state(page, 'reposo');
    await page.clock.runFor(1100);
    await state(page, 'durmiendo');
  }
});

test('opt-in sleeps, ignores synthetic input and wakes on real keyboard, pointer and tap/click', async ({
  page,
  isMobile
}, info) => {
  await open(page);
  await page.clock.runFor(5100);
  await state(page, 'durmiendo');
  await evidence(page, info, 'inactivity-sleeping');
  await page.keyboard.press('a');
  await page.clock.runFor(32);
  await state(page, 'reposo');
  await page.clock.runFor(4000);
  await page.evaluate(() => {
    document.dispatchEvent(new PointerEvent('pointermove', { movementX: 20, bubbles: true }));
    document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
    window.scrollTo(0, 0);
  });
  await page.clock.runFor(1100);
  await state(page, 'durmiendo');
  const point = await page
    .getByRole('heading', { name: 'Ejemplo de inactividad', exact: true })
    .evaluate((heading) => {
      const bounds = heading.getBoundingClientRect();
      const x = bounds.x + bounds.width / 2,
        y = bounds.y + bounds.height / 2;
      // A fixed coordinate may enter the mascot, which legitimately wakes to hover.
      // This case specifically exercises document activity over unobstructed host content.
      if (!heading.contains(document.elementFromPoint(x, y)))
        throw new Error('Host pointer target is obstructed');
      return { x, y };
    });
  await page.mouse.move(point.x, point.y, { steps: 3 });
  await page.clock.runFor(32);
  await state(page, 'reposo');
  await page.clock.runFor(4000);
  const title = page.getByRole('heading', {
    name: 'Reposo automático a los 5 segundos',
    exact: true
  });
  if (isMobile) await title.tap();
  else await title.click();
  await page.clock.runFor(4000);
  await state(page, 'reposo');
  await evidence(page, info, 'inactivity-awake');
  await page.clock.runFor(1100);
  await state(page, 'durmiendo');
});

test('busy/transient priority survives deadlines and hide/show starts a new cycle', async ({
  page
}, info) => {
  await open(page);
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption({ label: 'Pensar' });
  await page.clock.runFor(10000);
  await state(page, 'pensando');
  await page.keyboard.press('a');
  await page.clock.runFor(32);
  await state(page, 'pensando');
  await page
    .getByRole('combobox', { name: 'Emoción de prueba' })
    .selectOption({ label: 'Confirmar brevemente' });
  await page.clock.runFor(1500);
  await state(page, 'exitoso');
  await page.clock.runFor(400);
  await state(page, 'reposo');
  await page.clock.runFor(4800);
  await state(page, 'reposo');
  await page.clock.runFor(400);
  await state(page, 'durmiendo');
  await page.getByRole('button', { name: 'Ocultar asistente', exact: true }).click();
  await page.clock.runFor(10000);
  await expect(page.getByRole('button', { name: 'Mostrar Web Pet', exact: true })).toBeVisible();
  await state(page, 'oculto');
  await page.getByRole('button', { name: 'Mostrar asistente', exact: true }).click();
  await page.clock.runFor(32);
  await state(page, 'reposo');
  await expect(
    page.getByRole('button', { name: 'Abrir panel de Web Pet', exact: true })
  ).toBeFocused();
  await evidence(page, info, 'inactivity-restored');
  await page.clock.runFor(4800);
  await state(page, 'reposo');
  await page.clock.runFor(300);
  await state(page, 'durmiendo');
});
