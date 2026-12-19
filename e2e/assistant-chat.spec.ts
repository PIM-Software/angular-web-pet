import { expect, test } from '@playwright/test';

test('opens the demo chat, sends one local reply and restores keyboard focus', async ({
  page
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?widget');
  const mascot = page.getByRole('button', { name: 'Abrir panel de Web Pet' });
  const panel = page.getByRole('region', { name: 'Conversación' });
  const input = panel.getByRole('textbox', { name: 'Tu mensaje' });
  const submit = panel.getByRole('button', { name: 'Enviar' });

  if (testInfo.project.name === 'mobile') {
    await mascot.tap();
  } else {
    await mascot.focus();
    await page.keyboard.press('Enter');
  }
  if (testInfo.project.name === 'desktop') await expect(input).toBeFocused();
  await expect(panel.getByRole('group', { name: 'Consultas sugeridas' })).toBeVisible();
  await expect(panel.getByText('Escribí tu consulta', { exact: false })).toBeVisible();

  const bounds = await panel.boundingBox();
  const viewport = page.viewportSize();
  if (!bounds || !viewport) throw new Error('Expected chat and viewport bounds');
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.y).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height);

  const vacio = testInfo.outputPath('chat-vacio.png');
  await page.screenshot({ path: vacio });
  await testInfo.attach('chat-vacio', { path: vacio, contentType: 'image/png' });
  await input.fill('   ');
  await expect(submit).toBeDisabled();
  await input.fill('¿Cómo reviso mi pedido?');
  const now = new Date('2026-11-03T15:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await input.press('Enter');
  await page.clock.runFor(32);
  await expect(panel.getByText('Preparando respuesta…')).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.clock.runFor(600);
  await page.clock.resume();
  await expect(panel.getByText('Recibí tu mensaje:', { exact: false })).toBeVisible();
  await expect(panel.getByRole('article')).toHaveCount(2);
  await expect(panel.locator('time')).toHaveCount(2);
  const conversacion = testInfo.outputPath('chat-conversacion.png');
  await page.screenshot({ path: conversacion });
  await testInfo.attach('chat-conversacion', { path: conversacion, contentType: 'image/png' });

  const hostLink = page.getByRole('link', { name: 'Ver ejemplo de aceptación' });
  await hostLink.focus();
  await hostLink.press('Escape');
  await expect(hostLink).toBeFocused();
  await expect(panel).toBeVisible();
  await input.press('Escape');
  await expect(panel).toBeHidden();
  await expect(mascot).toBeFocused();
  await mascot.press('Enter');
  await expect(panel.getByRole('article')).toHaveCount(2);

  await page.reload();
  await expect(input).toBeVisible();
  await expect(panel.getByText('Escribí tu consulta', { exact: false })).toBeVisible();
  expect(errors).toEqual([]);
});

test('keeps a multiline draft readable while typing and sends it with Enter', async ({
  page
}, testInfo) => {
  await page.goto('/?widget');
  await page.getByRole('button', { name: 'Abrir panel de Web Pet' }).click();
  const panel = page.getByRole('region', { name: 'Conversación' });
  const input = panel.getByRole('textbox', { name: 'Tu mensaje' });
  const initialHeight = await input.evaluate((element) => element.clientHeight);
  const firstLine =
    'Quiero consultar qué opciones hay para el próximo pedido y comparar sus características.';
  const secondLine = 'También quiero saber en qué sucursal hay stock.';
  const draft = firstLine + '\n' + secondLine;

  await input.fill(firstLine);
  await input.press('Shift+Enter');
  await input.pressSequentially(secondLine);
  await expect(input).toHaveValue(draft);
  await expect
    .poll(() => input.evaluate((element) => element.clientHeight))
    .toBeGreaterThan(initialHeight);
  await expect
    .poll(() => input.evaluate((element) => element.scrollHeight - element.clientHeight))
    .toBeLessThanOrEqual(1);
  await expect(panel.getByRole('article')).toHaveCount(0);

  await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
  await expect(input).toHaveValue(draft);
  await expect(panel.getByRole('article')).toHaveCount(0);

  await expect(panel.getByRole('button', { name: 'Enviar' })).toBeInViewport({ ratio: 1 });
  const screenshot = testInfo.outputPath('chat-borrador-multilinea.png');
  await page.screenshot({ path: screenshot });
  await testInfo.attach('chat-borrador-multilinea', { path: screenshot, contentType: 'image/png' });

  await input.press('Enter');
  const sentMessage = panel.locator('.assistant-chat__message--user p');
  await expect(sentMessage).toHaveCount(1);
  expect(await sentMessage.textContent()).toBe(draft);
  await expect(sentMessage).toHaveCSS('white-space', 'pre-wrap');
  await expect(input).toHaveValue('');
  await expect(input).toBeFocused();
  await expect.poll(() => input.evaluate((element) => element.clientHeight)).toBe(initialHeight);
});

test('docks a diagonal drag to the right and restores its height after hiding and resizing', async ({
  page
}, info) => {
  await page.goto('/?widget');
  const shell = page.locator('.assistant-shell');
  const mascot = shell.getByRole('button', { name: 'Abrir panel de Web Pet' });
  const bounds = (await shell.boundingBox())!;
  const start = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  if (info.project.name === 'mobile') {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
    for (const dy of [12, 60, 120]) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: start.x - dy, y: start.y - dy }]
      });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else {
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x - 120, start.y - 120, { steps: 8 });
    expect((await shell.boundingBox())!.x).toBe(bounds.x);
    await page.mouse.up();
  }
  await expect(mascot).toBeVisible();
  const moved = (await shell.boundingBox())!;
  expect(moved.x).toBe(bounds.x);
  expect(moved.y).toBeLessThan(bounds.y - 50);
  await mascot.press('ArrowLeft');
  expect((await shell.boundingBox())!.x).toBe(bounds.x);
  await mascot.press('ArrowUp');
  await expect.poll(async () => (await shell.boundingBox())!.y).toBe(moved.y - 20);
  await shell.getByRole('button', { name: 'Ocultar Web Pet' }).click();
  const restore = page.getByRole('button', { name: 'Mostrar Web Pet' });
  await expect(restore).toBeFocused();
  await page.reload();
  await expect(restore).toBeVisible();
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ width: viewport.width + 80, height: viewport.height });
  await restore.click();
  await expect.poll(async () => (await shell.boundingBox())!.x).toBe(bounds.x + 80);
  expect((await shell.boundingBox())!.y).toBe(moved.y - 20);
  await expect(mascot).toBeFocused();
});

test('folds suggestions after the first message and reuses the same conversation', async ({
  page
}) => {
  await page.goto('/?widget');
  await page.getByRole('button', { name: 'Abrir panel de Web Pet' }).click();
  const panel = page.getByRole('complementary', { name: 'Web Pet' });
  const chip = panel.getByRole('button', { name: '¿Qué puedo hacer?' });
  await chip.click();
  await expect(chip).toBeHidden();
  await panel.getByText('Consultas sugeridas', { exact: true }).click();
  await expect(chip).toBeVisible();
  await expect(panel.getByRole('log')).toContainText('¿Qué puedo hacer?');
  await expect(panel.getByRole('textbox')).toBeVisible();
  await expect(page.getByRole('complementary')).toHaveCount(1);
});
