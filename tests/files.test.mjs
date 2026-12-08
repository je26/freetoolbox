import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const s = readFileSync(new URL('../app/tools/files.jsx', import.meta.url), 'utf8');
const f = runInNewContext(s.slice(s.indexOf('const currencyDigits'), s.indexOf('async function createInvoicePdf')) + '; ({ invoiceMoney, getLines })');
test('invoice rounds each line to minor currency units and adds percentage tax', () => {
  const a = f.invoiceMoney([{ quantity: '3.35', rate: '0.30' }], '5.50', 'USD');
  assert.equal(a.rows[0], 1.01);
  assert.equal(a.tax, 0.06);
  assert.equal(a.total, 1.07);
  const b = f.invoiceMoney([{ quantity: '1.50', rate: '123' }], '8', 'JPY');
  assert.equal(b.subtotal, 185);
  assert.equal(b.total, 200);
});
test('invoice wraps lines including continuous international text', () => {
  const c = { measureText: x => ({width: Array.from(x).length}) };
  assert.deepEqual(Array.from(f.getLines(c, 'Alpha beta\n名字大公司', 5)), ['Alpha', 'beta', '名字大公司']);
  assert.deepEqual(Array.from(f.getLines(c, 'ABCDEFGHIJK', 5)), ['ABCDE', 'FGHIJ', 'K']);
});
