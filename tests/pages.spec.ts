import { test, expect } from '@playwright/test';

test('production build works under the GitHub Pages repository path', async ({ page }) => {
  const failed: string[] = [];
  const errors: string[] = [];
  page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/SingIndexIta/');
  await expect(page.locator('.metric')).toHaveCount(8);
  const favicon = await page.locator('link[rel="icon"]').getAttribute('href');
  expect(favicon).toBe('/SingIndexIta/favicon.svg');
  expect((await page.request.get(favicon!)).ok()).toBeTruthy();
  const allData = page.getByRole('link', {name:'Scarica tutti i dati'});
  await expect(allData).toHaveAttribute('href', '/SingIndexIta/data/indicators.json');
  const response = await page.request.get((await allData.getAttribute('href'))!);
  expect(response.ok()).toBeTruthy();
  const data = await response.json();
  expect(data.metrics).toHaveLength(8);

  for (const metric of data.metrics) {
    await page.locator(`[data-detail="${metric.id}"]`).first().click();
    const dialog = page.getByRole('dialog');
    const csvLink = dialog.getByRole('link', {name:'Scarica i dati del grafico'});
    await expect(csvLink).toHaveAttribute('href', `/SingIndexIta/data/${metric.id}.csv`);
    const csv = await page.request.get((await csvLink.getAttribute('href'))!);
    expect(csv.ok()).toBeTruthy();
    expect(await csv.text()).toContain('serie,periodo,valore,unita,flag,fonte');
    const snapshots = await dialog.locator('a.snapshot').evaluateAll(links => links.map(link => link.getAttribute('href')!));
    for (const path of snapshots) {
      expect(path).toMatch(/^\/SingIndexIta\/data\/raw\//);
      expect((await page.request.get(path)).ok()).toBeTruthy();
    }
    await page.getByRole('button', {name:'Chiudi dettaglio'}).click();
  }
  await page.getByRole('button', {name:'Confronta', exact:true}).click();
  await expect(page.locator('.comparison [data-plot]')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  expect(failed).toEqual([]);
  expect(errors).toEqual([]);
});
