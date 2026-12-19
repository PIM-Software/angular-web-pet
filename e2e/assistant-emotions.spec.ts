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
      // Measure the SVG itself, after any widget-level entrance has finished.
      await image.evaluate(async (img) => {
        await Promise.all(img.getAnimations().map((animation) => animation.finished));
      });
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

test('gallery pairs every pose with its command and switches motion live', async ({
  page,
  context
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/');
  const hero = page.locator('picture:not(.departing) img');
  const poses = page.getByRole('group', { name: 'Emociones' }).getByRole('button');
  const code = page.locator('.command code');
  const ids = ['idle', 'hover', 'thinking', 'talking', 'success', 'error', 'confused', 'sleeping'];
  await expect(poses).toHaveCount(ids.length);
  for (const [index, id] of ids.entries()) {
    await poses.nth(index).click();
    await expect(poses.nth(index)).toHaveAttribute('aria-pressed', 'true');
    await expect(code).toHaveText("pet.setEmotion('" + id + "');");
    await expect
      .poll(() =>
        hero.evaluate(async (img: HTMLImageElement) => {
          await img.decode();
          return img.currentSrc;
        })
      )
      .toContain('/web-pet-' + id + '-still.svg');
    const bubble = await page.locator('.bubble').boundingBox();
    expect(bubble!.x + bubble!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect
    .poll(() => hero.evaluate((img: HTMLImageElement) => img.currentSrc))
    .toContain('/web-pet-sleeping.svg');
  await page.getByRole('button', { name: 'Copiar comando' }).click();
  await expect(page.getByRole('status')).toHaveText('Copiado');
  await expect(page.evaluate(() => navigator.clipboard.readText())).resolves.toBe(
    "pet.setEmotion('sleeping');"
  );
  await page.getByRole('link', { name: 'Integración', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Integración en Angular' })).toBeInViewport();
  await page.getByRole('link', { name: 'Volver a la galería', exact: false }).click();
  await expect(hero).toBeInViewport();
  expect(await page.pageErrors()).toEqual([]);
});

test('playback pauses for chat and the floating mode opens separately', async ({ page }) => {
  await page.goto('/');
  const code = page.locator('.command code');
  await page.getByRole('button', { name: 'Reproducir todas' }).click();
  await expect(code).toContainText('hover');
  await expect(code).toContainText('thinking');
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  await page.getByRole('button', { name: 'Animar secuencia' }).click();
  const open = page.getByRole('button', { name: 'Probar chat' });
  await open.press('Enter');
  await expect(page.getByRole('button', { name: 'Reproducir todas' })).toBeVisible();
  const input = page.getByRole('textbox', { name: 'Tu mensaje' });
  await expect(input).toBeFocused();
  await input.fill('Hola');
  await input.press('Enter');
  await expect(page.getByText('Recibí tu mensaje:', { exact: false })).toBeVisible();
  await input.press('Escape');
  await expect(open).toBeFocused();
  await expect(page.locator('.assistant-shell')).toBeHidden();
  await page.getByRole('button', { name: 'Éxito', exact: true }).click();
  await expect(code).toContainText('success');
  await page.getByRole('link', { name: 'Modo flotante' }).click();
  await expect(page.locator('.assistant-shell')).toBeVisible();
  await page.getByRole('link', { name: 'Galería' }).click();
  await expect(code).toContainText('idle');
  expect(await page.pageErrors()).toEqual([]);
});

test('speech has distinct closed, open and rounded mouth shapes', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/assets/emotions/web-pet-talking.svg');
  const mouth = page.locator('#mouth');
  const shapes = await mouth.evaluate((element) => {
    const speech = element.getAnimations()[0];
    speech.pause();
    const duration = Number(speech.effect!.getTiming().duration);
    return [0, 0.11, 0.32].map((fraction) => {
      speech.currentTime = duration * fraction;
      const matrix = new DOMMatrix(getComputedStyle(element).transform);
      return { width: matrix.a, height: matrix.d };
    });
  });
  expect(shapes[0].height).toBeLessThan(0.3);
  expect(shapes[1].height).toBeGreaterThan(0.9);
  expect(shapes[2].width).toBeLessThan(0.7);
  expect(shapes[2].height).toBeGreaterThan(0.75);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(mouth).toHaveCSS('animation-name', 'none');
});

test('a delayed gallery pose keeps the previous image until it can fade out', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  let release!: () => void;
  const wait = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/web-pet-talking.svg', async (route) => {
    await wait;
    await route.continue();
  });
  await page.goto('/');
  const character = page.locator('.character');
  await expect(character).toHaveClass(/ready/);
  await page.getByRole('button', { name: 'Hablando', exact: true }).click();
  const old = character.locator('.departing');
  await expect(old.locator('img')).toHaveAttribute('src', /idle.svg$/);
  await expect(old).toHaveCSS('opacity', '1');
  await expect(old).toHaveCSS('animation-name', 'none');
  release();
  await expect(character).toHaveClass(/ready/);
  await expect(character.locator('picture:not(.departing)')).toHaveCSS('animation-name', /arrive/);
  await expect(old).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.getByRole('button', { name: 'Éxito', exact: true }).click();
  await expect(character.locator('picture:not(.departing)')).toHaveCSS('animation-name', 'none');
  await expect(character.locator('picture')).toHaveCount(1);
  expect(await page.pageErrors()).toEqual([]);
});

test('a slow widget swap keeps the last pose visible without flashing the badge', async ({
  page
}) => {
  // A still lets us compare the rendered pixels even while currentSrc is empty.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  let release!: () => void;
  const wait = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/web-pet-talking-still.svg', async (route) => {
    await wait;
    await route.continue();
  });
  await page.goto('/?example=emotions');
  await page.getByRole('button', { name: 'Abrir panel de Web Pet' }).press('Enter');
  await page.mouse.move(8, 8);
  const image = page.locator('.assistant-visual img');
  const select = page.getByRole('combobox', { name: 'Emoción de prueba' });
  await image.evaluate((img: HTMLImageElement) => img.decode());
  const idle = await image.screenshot();
  await select.selectOption('talking');
  await expect(image).toHaveAttribute('src', /talking-still\.svg$/);
  await expect(image).toBeVisible();
  await expect(page.locator('.assistant-visual')).toHaveText('');
  expect((await image.screenshot()).equals(idle)).toBe(true);
  release();
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc))
    .toMatch(/talking-still\.svg$/);
  await image.evaluate((img: HTMLImageElement) => img.decode());
  expect((await image.screenshot()).equals(idle)).toBe(false);
  expect(await image.evaluate((img) => img.getAnimations().length)).toBe(0);
});
