import { test, expect } from '@playwright/test';

test('one connection serves multiple roles; keys are not persisted', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'AI settings', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Voice mode')).toHaveValue('google-live');
  await dialog.getByRole('button', { name: 'Add connection' }).click();
  const connection = dialog.getByRole('group', { name: 'My provider', exact: true });
  await connection.getByLabel('API base URL').fill('http://localhost:1234/v1');
  await connection.getByLabel('API key').fill('browser-secret-test');
  for (const role of ['Text & reasoning', 'Vision & documents']) {
    const group = dialog.getByRole('group', { name: role, exact: true });
    await group.getByRole('combobox', { name: 'Connection', exact: true }).selectOption({ label: 'My provider' });
    await group.getByLabel('Model ID').fill(role === 'Text & reasoning' ? 'reasoner' : 'vision-model');
  }
  await dialog.getByRole('button', { name: 'Save settings' }).click();
  await expect(dialog).not.toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('restore_devil_ai_preferences_v1'));
  expect(stored).toContain('reasoner'); expect(stored).not.toContain('browser-secret-test');
  await page.getByRole('button', { name: 'AI settings', exact: true }).click();
  await expect(page.getByRole('group', { name: 'My provider', exact: true }).getByLabel('API key')).toHaveValue('browser-secret-test');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'AI settings', exact: true }).click();
  await expect(page.getByRole('group', { name: 'My provider', exact: true }).getByLabel('API key')).toHaveValue('');
  await expect(page.getByRole('group', { name: 'Text & reasoning', exact: true }).getByLabel('Model ID')).toHaveValue('reasoner');
});

test('mobile settings validate speech roles and support keyboard dismissal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'AI settings', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Voice mode').selectOption('speech-pipeline');
  await dialog.getByRole('button', { name: 'Save settings' }).click();
  await expect(dialog.getByRole('alert')).toContainText('stt');
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await page.getByRole('button', { name: 'AI settings', exact: true }).click();
  await expect(dialog.getByLabel('Voice mode')).toHaveValue('google-live');
});
