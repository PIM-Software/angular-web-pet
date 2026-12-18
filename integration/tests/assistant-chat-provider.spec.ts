import { expect, test } from '@playwright/test';

test('installed host provider handles error, retry, empty and cancellation without stale replies', async ({
  page
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/integration/?case=chat');
  await page.getByRole('button', { name: 'Restaurar panel', exact: true }).click();
  const chat = page.getByRole('region', { name: 'Conversación' });
  const input = chat.getByRole('textbox', { name: 'Tu mensaje' });
  await input.fill('error');
  await input.press('Enter');
  await expect(chat.getByRole('alert')).toContainText('No pude completar la consulta');
  await expect(chat.getByRole('article')).toHaveCount(1);
  const errorCapture = testInfo.outputPath('host-chat-error.png');
  await page.screenshot({ path: errorCapture });
  await testInfo.attach('host-chat-error', { path: errorCapture, contentType: 'image/png' });

  await chat.getByRole('button', { name: 'Reintentar consulta' }).click();
  await expect(chat.getByText('Respuesta del host: error', { exact: true })).toBeVisible();
  await expect(chat.getByRole('article')).toHaveCount(2);
  await expect(input).toBeFocused();
  await input.fill('vacio');
  await input.press('Enter');
  await expect(chat.getByRole('status')).toContainText('No encontré resultados');
  await expect(chat.getByRole('article')).toHaveCount(3);

  const now = new Date('2026-11-08T18:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await input.fill('lento');
  await page.clock.runFor(32);
  await input.press('Enter');
  await page.clock.runFor(32);
  await chat.getByRole('button', { name: 'Cancelar consulta' }).press('Enter');
  await page.clock.runFor(32);
  await expect(chat.getByRole('status')).toContainText('Consulta cancelada');
  await expect(input).toBeFocused();
  await input.fill('actual');
  await page.clock.runFor(32);
  await input.press('Enter');
  await page.clock.runFor(180);
  await expect(chat.getByText('Respuesta del host: actual', { exact: true })).toBeVisible();
  await page.clock.runFor(1500);
  await expect(chat.getByText('Respuesta del host: lento', { exact: true })).toHaveCount(0);
  await page.clock.resume();
  const capture = testInfo.outputPath('host-chat-success.png');
  await page.screenshot({ path: capture });
  await testInfo.attach('host-chat-success', { path: capture, contentType: 'image/png' });
  await input.press('Escape');
  await expect(page.getByRole('button', { name: 'Abrir panel de Web Pet' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('unmount aborts the provider and a late reply cannot enter the next widget conversation', async ({
  page
}) => {
  await page.goto('/integration/?case=chat');
  await page.getByRole('button', { name: 'Restaurar panel', exact: true }).click();
  const mascot = page.getByRole('button', { name: 'Abrir panel de Web Pet' });
  const chat = page.getByRole('region', { name: 'Conversación' });
  const input = chat.getByRole('textbox', { name: 'Tu mensaje' });
  const now = new Date('2026-11-08T18:00:00Z');
  await page.clock.install({ time: now });
  await page.clock.pauseAt(new Date(now.getTime() + 1000));
  await input.fill('lento');
  await page.clock.runFor(32);
  await input.press('Enter');
  await page.clock.runFor(32);
  await page.getByRole('button', { name: 'Desmontar widget' }).press('Enter');
  await page.clock.runFor(32);
  await expect(page.getByRole('region', { name: 'Prueba del proveedor' })).toContainText(
    'Cancelaciones 1'
  );
  await page.getByRole('button', { name: 'Montar widget' }).press('Enter');
  await page.clock.runFor(32);
  if (!(await chat.isVisible())) await mascot.press('Enter');
  await page.clock.runFor(32);
  await expect(chat.getByRole('article')).toHaveCount(0);
  await page.clock.runFor(1600);
  await expect(chat.getByRole('article')).toHaveCount(0);
  await expect(chat.getByText('Escribí tu consulta', { exact: false })).toBeVisible();
});
