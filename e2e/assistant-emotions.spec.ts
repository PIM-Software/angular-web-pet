import { expect, test } from '@playwright/test';

test('The demo respects live reduced motion and keeps chat usable', async ({ page }, testInfo) => {
  const errors: string[] = [];
  const requests: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.url().includes('/assets/')) requests.push(request.url());
  });
  await page.goto('/?example=emotions');
  const image = page.locator('.assistant-mascot img');
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-idle-still.svg');
  await image.evaluate((img: HTMLImageElement) => img.decode());
  expect(requests.some((url) => url.endsWith('web-pet-idle-still.svg'))).toBe(true);

  await page.getByRole('button', { name: 'Abrir panel de Web Pet' }).click();
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption('idle');
  await page.mouse.move(8, 8);
  await page.locator('.assistant-mascot').hover();
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-hover-still.svg');

  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption('thinking');
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-thinking-still.svg');
  expect(requests.some((url) => url.endsWith('host-thinking.svg'))).toBe(false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-thinking.svg');
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await expect(image).toBeVisible();
  const capture = testInfo.outputPath('emotions-panel.png');
  await page.screenshot({ path: capture });
  await testInfo.attach('emotions-panel', { path: capture, contentType: 'image/png' });

  await page.getByRole('textbox', { name: 'Tu mensaje' }).fill('Hola');
  await page.getByRole('button', { name: 'Enviar', exact: true }).click();
  await expect(page.getByText('Recibí tu mensaje:', { exact: false })).toBeVisible();
  const chat = testInfo.outputPath('emotions-chat.png');
  await page.screenshot({ path: chat });
  await testInfo.attach('emotions-chat', { path: chat, contentType: 'image/png' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-thinking-still.svg');
  expect(errors).toEqual([]);
});

test('a missing reduced-motion image falls back to its matching Idle still', async ({ page }) => {
  await page.route('**/emotions/web-pet-thinking-still.svg', (route) => route.abort());
  await page.goto('/?example=emotions');
  await page.getByRole('button', { name: 'Abrir panel de Web Pet' }).click();
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption('thinking');
  const image = page.locator('.assistant-mascot img');
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-idle-still.svg');
  await expect(image).toBeVisible();
});

test('The assistant sleeps, ignores outside activity and answers the help chip', async ({
  page
}, testInfo) => {
  await page.goto('/?example=emotions');
  const mascot = page.locator('.assistant-mascot');
  const image = mascot.locator('img');
  await page.getByRole('button', { name: 'Abrir panel de Web Pet' }).click();
  await page.mouse.click(8, 8);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByRole('combobox', { name: 'Emoción de prueba' }).selectOption('sleeping');
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-sleeping.svg');
  await image.evaluate((img: HTMLImageElement) => img.decode());

  if (testInfo.project.name === 'mobile') await page.touchscreen.tap(8, 8);
  else {
    await page.mouse.move(8, 8);
    await page.mouse.click(8, 8);
    await mascot.hover();
    await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-sleeping.svg');
    await page.mouse.move(8, 8);
  }
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-sleeping.svg');

  const sleepCapture = testInfo.outputPath('emotions-sleeping.png');
  await page.screenshot({ path: sleepCapture, animations: 'disabled' });
  await testInfo.attach('emotions-sleeping', { path: sleepCapture, contentType: 'image/png' });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-sleeping-still.svg');
  await image.evaluate((img: HTMLImageElement) => img.decode());
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      })
  );
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-sleeping-still.svg');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const chip = page.getByRole('button', { name: '¿Qué puedo hacer?', exact: true });
  await expect(chip).toBeVisible();
  if (testInfo.project.name === 'mobile') await chip.tap();
  else await chip.press('Enter');
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-thinking-still.svg');
  await expect(chip).toBeHidden();
  await expect(
    page.getByText('Escribí una consulta o elegí una sugerencia', { exact: false })
  ).toBeVisible();
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-talking-still.svg');
  await expect(page.getByRole('textbox', { name: 'Tu mensaje' })).toBeFocused();
  const chatCapture = testInfo.outputPath('emotions-help-chips.png');
  await page.screenshot({ path: chatCapture });
  await testInfo.attach('emotions-help-chips', { path: chatCapture, contentType: 'image/png' });
  await expect(image).toHaveAttribute('src', 'assets/emotions/web-pet-idle-still.svg');
});

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test('Eight demo poses and movement: ' + reducedMotion, async ({ page }, info) => {
    await page.emulateMedia({ reducedMotion });
    await page.goto('/?example=emotions');
    await page.getByRole('button', { name: 'Abrir panel de Web Pet' }).press('Enter');
    await page.mouse.move(8, 8);
    const image = page.locator('.assistant-mascot img');
    const select = page.getByRole('combobox', { name: 'Emoción de prueba' });
    await expect(page.locator('.assistant-mascot')).toHaveCSS('animation-name', 'none');
    const still = reducedMotion === 'reduce';
    if (!still) {
      // Check the sleep SVG independently of the widget's breathing effect.
      await page.addStyleTag({
        content: '.assistant-visual {animation:none!important}'
      });
    }
    for (const emotion of [
      'idle',
      'hover',
      'thinking',
      'talking',
      'success',
      'error',
      'confused',
      'sleeping'
    ]) {
      await select.selectOption(emotion);
      await expect(image).toHaveAttribute(
        'src',
        'assets/emotions/web-pet-' + emotion + (still ? '-still' : '') + '.svg'
      );
      await image.evaluate((img: HTMLImageElement) => img.decode());
      await expect(image).toBeInViewport({ ratio: 1 });
      await expect(image).toHaveCSS('width', info.project.name === 'mobile' ? '88px' : '104px');
      const first = await image.screenshot();
      await info.attach(emotion + '-' + reducedMotion, { body: first, contentType: 'image/png' });
      if (still) {
        await page.waitForTimeout(230);
        expect((await image.screenshot()).equals(first), emotion).toBe(true);
      } else {
        await expect
          .poll(async () => !(await image.screenshot()).equals(first), {
            message: emotion,
            timeout: 2200
          })
          .toBe(true);
      }
    }
    expect(await page.pageErrors()).toEqual([]);
  });
}
