import { test, expect } from '@playwright/test';

test('eight real indicators, filters, ranges, modal, keyboard and CSV', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.metric')).toHaveCount(8);
  await page.getByRole('button', { name: 'Lavoro', exact: true }).click();
  await expect(page.locator('.metric')).toHaveCount(2);
  await page.getByRole('button', { name: 'Tutti', exact: false }).click();
  await page.getByLabel('Periodo visualizzato').selectOption('2023');
  const plot = page.locator('.metric').first().locator('[data-plot]');
  await plot.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(plot.locator('output')).toBeVisible();
  await page.getByRole('button', { name: 'Imprese che utilizzano AI', exact: false }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Limiti del confronto' })).toBeVisible();
  await page.getByText('Consulta tutte le osservazioni').click();
  await expect(page.locator('table tbody tr')).toHaveCount(4);
  const csv = await page.request.get('/data/adozione.csv');
  expect(csv.ok()).toBeTruthy();
  expect(await csv.text()).toContain('Italia,2025,16.4');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  expect(errors).toEqual([]);
});

test('comparison has a 2023 baseline and supports an empty selection', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Confronta', exact: true }).click();
  await expect(page.locator('.comparison')).toBeVisible();
  const payload = JSON.parse(await page.locator('[data-plot]').getAttribute('data-plot') || '{}');
  expect(payload.series).toHaveLength(3);
  for (const series of payload.series) expect(series.points.find((p: {period:string}) => p.period === '2023').value).toBe(100);
  for (const label of ['Il mercato italiano dell’AI', 'Occupati nei servizi informatici', 'Produttività per ora lavorata']) {
    await page.getByLabel(label, { exact: true }).uncheck();
  }
  await expect(page.getByText('Seleziona almeno un indicatore per visualizzare il confronto.')).toBeVisible();
  await page.getByLabel('Attività degli sviluppatori su GitHub', { exact: true }).check();
  const github = JSON.parse(await page.locator('[data-plot]').getAttribute('data-plot') || '{}');
  expect(github.series[0].points.some((p: {period:string}) => p.period === '2026')).toBeFalsy();
  await page.screenshot({path:'/private/tmp/singindex-comparison.png', fullPage:true});
});

for (const [label, width, height] of [['desktop', 1440, 1000], ['tablet', 820, 1180], ['mobile', 390, 844], ['small-mobile', 320, 740]] as const) {
  test(`layout and details at ${label}`, async ({ page }) => {
    await page.setViewportSize({width,height});
    await page.goto('/');
    await expect(page.locator('.metric')).toHaveCount(8);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({path:`/private/tmp/singindex-${label}.png`, fullPage:true});
    await page.locator('[data-detail="universita"]').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await page.locator('dialog').evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    await page.screenshot({path:`/private/tmp/singindex-detail-${label}.png`});
    await page.getByRole('button', {name:'Chiudi dettaglio'}).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });
}

test('a failed data request gives a working retry', async ({page}) => {
  await page.route('**/data/indicators.json', route => route.fulfill({status:503,body:'Unavailable'}));
  await page.goto('/');
  await expect(page.getByRole('heading', {name:'I dati non sono disponibili.'})).toBeVisible();
  await page.unroute('**/data/indicators.json');
  await page.getByRole('button', {name:'Riprova'}).click();
  await expect(page.locator('.metric')).toHaveCount(8);
});
