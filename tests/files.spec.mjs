import { test, expect } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';
import { readFile } from 'node:fs/promises';

const SITE = (process.env.TEST_URL || 'http://127.0.0.1:8765/freetoolbox/').replace(/\/?$/, '/');
const goto = (page, tool) => page.goto(SITE + 'tools/' + tool + '/');

async function download(page, control) {
  const [artifact] = await Promise.all([page.waitForEvent('download'), control.click()]);
  return { name: artifact.suggestedFilename(), bytes: await readFile(await artifact.path()) };
}

test('invoice creates a readable PDF and calculates quantity, tax and total', async ({page}) => {
  await goto(page, 'invoice-generator');
  await page.getByLabel('From', {exact:true}).fill('Meadow Studio\nJakarta, Indonesia');
  await page.getByLabel('Bill to', {exact:true}).fill('Client Ltd.\nAustralia');
  await page.getByLabel('Item 1 description').fill('Graphic design');
  await page.getByLabel('Item 1 quantity').fill('2.5');
  await page.getByLabel('Item 1 unit rate').fill('80');
  await page.getByLabel('Tax (%)').fill('10');
  await expect(page.getByText('USD 220.00', {exact:true})).toBeVisible();
  const out = await download(page, page.getByRole('button', {name:'Download invoice PDF'}));
  expect(out.name).toBe('INV-001.pdf');
  const pdf = await PDFDocument.load(out.bytes);
  expect(pdf.getPageCount()).toBe(1);
  expect(pdf.getTitle()).toBe('Invoice INV-001');
});

test('image compressor encodes a real resized WebP and downloads it', async ({page}) => {
  await goto(page, 'image-compressor');
  const input = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 150;
    const x = c.getContext('2d'); x.fillStyle = '#cc3300'; x.fillRect(0, 0, 150, 150); x.fillStyle = '#0033cc'; x.fillRect(150, 0, 150, 150);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page.getByLabel('Choose image').setInputFiles({name:'sample.png', mimeType:'image/png', buffer:Buffer.from(input, 'base64')});
  await page.getByLabel('Maximum edge (px)').fill('120');
  await page.getByRole('button', {name:'Compress image'}).click();
  await expect(page.getByText(/120 × 60 px/)).toBeVisible();
  const out = await download(page, page.getByRole('button', {name:'Download image'}));
  expect(out.name).toBe('sample-compressed.webp');
  expect(out.bytes.toString('ascii', 8, 12)).toBe('WEBP');
});

test('profit calculator accounts for selling fees and fixed costs', async ({page}) => {
  await goto(page, 'profit-calculator');
  await page.getByLabel('Selling price per unit').fill('100');
  await page.getByLabel('Cost per unit').fill('40');
  await page.getByLabel('Quantity').fill('5');
  await page.getByLabel('Selling fee (%)').fill('10');
  await page.getByLabel('Total fixed costs').fill('25');
  await page.getByRole('button', {name:'Calculate profit'}).click();
  await expect(page.getByText('Net profit: USD 225.00')).toBeVisible();
  await expect(page.getByText('45.00%', {exact:true})).toBeVisible();
  await expect(page.getByText('USD 50.00', {exact:true}).first()).toBeVisible();
});

test('PDF merger preserves all pages in selected PDF order', async ({page}) => {
  await goto(page, 'pdf-merger');
  const a = await PDFDocument.create(), b = await PDFDocument.create();
  a.addPage([123, 200]); b.addPage([234, 200]); b.addPage([345, 200]);
  await page.getByLabel('Choose PDFs').setInputFiles([
    {name:'alpha.pdf', mimeType:'application/pdf', buffer:Buffer.from(await a.save())},
    {name:'bravo.pdf', mimeType:'application/pdf', buffer:Buffer.from(await b.save())},
  ]);
  await page.getByRole('button', {name:'Move bravo.pdf up'}).click();
  const out = await download(page, page.getByRole('button', {name:'Merge and download PDF'}));
  expect(out.name).toBe('merged.pdf');
  const pdf = await PDFDocument.load(out.bytes);
  expect(pdf.getPages().map(p => p.getWidth())).toEqual([234, 345, 123]);
});
