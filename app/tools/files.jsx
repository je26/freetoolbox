'use client';

import { useEffect, useId, useRef, useState } from 'react';

const SIZE = 1024 * 1024;
const currencies = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'JPY', 'INR', 'SGD', 'IDR', 'AED', 'BRL', 'CHF', 'CNY', 'HKD', 'KRW', 'MXN', 'ZAR'];
const limit = (s) => typeof s === 'string' && s.trim() !== '' && Number.isFinite(Number(s));
const errText = (e, fallback) => e instanceof Error ? e.message || fallback : fallback;
const niceSize = (n) => n < SIZE ? (n / 1024).toFixed(1) + ' KB' : (n / SIZE).toFixed(2) + ' MB';
const safeName = (name) => name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').trim().slice(0, 90) || 'download';
const baseName = (name) => name.replace(/\.[^.]+$/, '');
const usd = (n, c) => new Intl.NumberFormat('en', { style: 'currency', currency: c, currencyDisplay: 'code' }).format(n);

function download(data, filename) {
  const location = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = location;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(location), 30_000);
}

function Field({label, children, ...attrs}) {
  return <label className="field" {...attrs}><span>{label}</span>{children}</label>;
}

function Currency({ value, onChange }) {
  return <Field label="Currency"><select value={value} onChange={e => onChange(e.target.value)}>
    {currencies.map(c => <option key={c}>{c}</option>)}
  </select></Field>;
}

function Notice({ text, status = false }) {
  return text ? <p className="notice" role={status ? 'status' : 'alert'}>{text}</p> : null;
}

const currencyDigits = c => new Intl.NumberFormat('en', { style: 'currency', currency: c }).resolvedOptions().maximumFractionDigits;
const fixed = (v, digits) => BigInt(Math.min(10_000_000, Math.max(0, Number.isFinite(Number(v)) ? Number(v) : 0)).toFixed(digits).replace('.', ''));
const halfUp = (points, divisor) => (points + divisor / 2n) / divisor;

function invoiceMoney(items, tax, currency) {
  const digits = currencyDigits(currency), minor = 10 ** digits;
  const rows = items.map(row => halfUp(fixed(row.quantity, 2) * fixed(row.rate, digits), 100n));
  const subtotal = rows.reduce((a, b) => a + b, 0n);
  const taxTotal = halfUp(subtotal * fixed(tax, 2), 10000n);
  return { rows: rows.map(x => Number(x) / minor), subtotal: Number(subtotal) / minor, tax: Number(taxTotal) / minor, total: Number(subtotal + taxTotal) / minor };
}

function getLines(ctx, value, maxWidth) {
  const blocks = value.replace(/\r\n?/g, '\n').split('\n');
  const all = [];
  for (const block of blocks) {
    let line = '';
    for (const word of block.split(/\s+/).filter(Boolean)) {
      const candidate = line ? line + ' ' + word : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate;
      } else {
        if (line) all.push(line);
        line = word;
        if (ctx.measureText(word).width > maxWidth) {
          let piece = '';
          for (const char of word) {
            if (piece && ctx.measureText(piece + char).width > maxWidth) {
              all.push(piece);
              piece = '';
            }
            piece += char;
          }
          line = piece;
        }
      }
    }
    all.push(line);
  }
  return all;
}

async function createInvoicePdf(payload) {
  const { PDFDocument } = await import('pdf-lib');
  const pdf = await PDFDocument.create();
  pdf.setTitle('Invoice ' + payload.number);
  pdf.setCreator('FreeToolBox Invoice Generator');
  pdf.setSubject('Invoice');
  const canvas = document.createElement('canvas');
  const W = 595, H = 842;
  canvas.width = W * 2;
  canvas.height = H * 2;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Your browser cannot create a printable invoice.');
  ctx.scale(2, 2);
  const ink = '#142037', muted = '#526276', accent = '#15457d', bg = '#eff5fc';
  let y = 0, pageNumber = 0;
  const text = (txt, x, yy, { size = 12, color = ink, bold = false, right = false } = {}) => {
    ctx.fillStyle = color;
    ctx.font = (bold ? '700 ' : '400 ') + size + 'px system-ui, sans-serif';
    ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(String(txt), x, yy);
  };
  function pageStart() {
    pageNumber += 1;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, 106);
    text('INVOICE', 40, 61, { size: 31, bold: true, color: accent });
    const reference = '# ' + payload.number;
    ctx.font = '700 13px system-ui, sans-serif';
    const refSize = Math.min(13, 13 * 250 / ctx.measureText(reference).width);
    text(reference, W - 40, 49, { right: true, bold: true, size: refSize });
    text('Issued ' + payload.issue + (payload.due ? '  •  Due ' + payload.due : ''), W - 40, 72, { right: true, color: muted, size: 10 });
    y = 137;
  }
  async function pageEnd() {
    text('Invoice #' + payload.number, 40, H - 32, { color: muted, size: 9 });
    text('Page ' + pageNumber, W - 40, H - 32, { color: muted, size: 9, right: true });
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('The browser could not encode the invoice.');
    const png = await pdf.embedPng(await blob.arrayBuffer());
    pdf.addPage([W, H]).drawImage(png, { x: 0, y: 0, width: W, height: H });
  }
  function tableHeader() {
    ctx.fillStyle = bg; ctx.fillRect(40, y, W - 80, 28);
    text('Description', 48, y + 18, { bold: true, size: 10, color: accent });
    text('Qty', 351, y + 18, { right: true, bold: true, size: 10, color: accent });
    text('Rate', 444, y + 18, { right: true, bold: true, size: 10, color: accent });
    text('Amount', 547, y + 18, { right: true, bold: true, size: 10, color: accent });
    y += 35;
  }
  pageStart();
  text('FROM', 40, y, { color: accent, bold: true, size: 10 });
  text('BILL TO', 305, y, { color: accent, bold: true, size: 10 });
  ctx.font = '12px system-ui, sans-serif';
  const fromLines = getLines(ctx, payload.from, 220), toLines = getLines(ctx, payload.to, 220);
  if (Math.max(fromLines.length, toLines.length) > 20) throw new Error('Reduce the number of address lines before creating the invoice.');
  fromLines.forEach((s, j) => text(s, 40, y + 18 + j * 16));
  toLines.forEach((s, j) => text(s, 305, y + 18 + j * 16));
  y += 35 + Math.max(fromLines.length, toLines.length) * 16;
  tableHeader();
  for (let i = 0; i < payload.items.length; i += 1) {
    const row = payload.items[i];
    ctx.font = '12px system-ui, sans-serif';
    const lines = getLines(ctx, row.description, 250);
    const rowHeight = Math.max(30, 12 + lines.length * 15);
    if (y + rowHeight > 746) { await pageEnd(); pageStart(); tableHeader(); }
    lines.forEach((s, j) => text(s, 48, y + 13 + 15 * j));
    text(row.quantity, 351, y + 13, { right: true, size: 11 });
    text(usd(Number(row.rate), payload.currency), 444, y + 13, { right: true, size: 10 });
    text(usd(payload.money.rows[i], payload.currency), 547, y + 13, { right: true, size: 10 });
    ctx.strokeStyle = '#dee7f1'; ctx.beginPath(); ctx.moveTo(40, y + rowHeight); ctx.lineTo(555, y + rowHeight); ctx.stroke();
    y += rowHeight + 4;
  }
  if (y + 115 > 750) { await pageEnd(); pageStart(); }
  y += 28;
  text('Subtotal', 350, y); text(usd(payload.money.subtotal, payload.currency), 547, y, { right: true });
  y += 23;
  text('Tax (' + (payload.tax || 0) + '%)', 350, y); text(usd(payload.money.tax, payload.currency), 547, y, { right: true });
  y += 14;
  ctx.fillStyle = bg; ctx.fillRect(337, y, 218, 36);
  text('Total', 350, y + 23, { bold: true, size: 14, color: accent });
  text(usd(payload.money.total, payload.currency), 547, y + 23, { right: true, bold: true, size: 14, color: accent });
  y += 67;
  if (payload.notes.trim()) {
    ctx.font = '12px system-ui, sans-serif';
    const notes = getLines(ctx, payload.notes.trim(), W - 80);
    if (y + 28 > 750) { await pageEnd(); pageStart(); }
    text('Notes', 40, y, { bold: true, color: accent });
    y += 19;
    for (const line of notes) {
      if (y + 18 > 750) { await pageEnd(); pageStart(); }
      text(line, 40, y, { color: muted }); y += 16;
    }
  }
  await pageEnd();
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}

export function InvoiceTool() {
  const [number, setNumber] = useState('INV-001');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [issue, setIssue] = useState('');
  const [due, setDue] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [tax, setTax] = useState('0');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([{ id: 0, description: '', quantity: '1', rate: '' }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const seq = useRef(1);
  const money = invoiceMoney(items, tax, currency);
  function edit(key, field, val) {
    setItems(prev => prev.map(row => row.id === key ? { ...row, [field]: val } : row));
  }
  async function submit(e) {
    e.preventDefault();
    setError(''); setStatus('');
    if (!number.trim() || !from.trim() || !to.trim()) { setError('Enter an invoice number, sender, and recipient.'); return; }
    if (issue && due && due < issue) { setError('The due date must be on or after the issue date.'); return; }
    if (items.some(row => !row.description.trim() || !limit(row.quantity) || Number(row.quantity) <= 0 || !limit(row.rate) || Number(row.rate) < 0)) { setError('Every item needs a description, positive quantity, and non-negative rate.'); return; }
    if (Number(tax) < 0 || Number(tax) > 100) { setError('Tax must be between 0 and 100%.'); return; }
    setBusy(true);
    try {
      const today = new Date();
      const localDate = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
      if (due && !issue && due < localDate) throw new Error('Choose an issue date or a due date on or after today.');
      const blob = await createInvoicePdf({ number: number.trim(), from: from.trim(), to: to.trim(), issue: issue || localDate, due, items, tax, money, currency, notes });
      download(blob, safeName(number) + '.pdf');
      setStatus('Invoice PDF ready. Check your downloads.');
    } catch (e) { setError(errText(e, 'The invoice could not be created.')); }
    finally { setBusy(false); }
  }
  return <form className="toolform stack" onSubmit={submit}>
    <div className="fieldrow">
      <Field label="Invoice number"><input type="text" maxLength={30} required value={number} onChange={e => setNumber(e.target.value)} /></Field>
      <Currency value={currency} onChange={setCurrency} />
    </div>
    <div className="fieldrow">
      <Field label="From"><textarea rows={3} maxLength={220} required value={from} onChange={e => setFrom(e.target.value)} placeholder="Your business name and address" /></Field>
      <Field label="Bill to"><textarea rows={3} maxLength={220} required value={to} onChange={e => setTo(e.target.value)} placeholder="Client name and address" /></Field>
    </div>
    <div className="fieldrow">
      <Field label="Issue date"><input type="date" value={issue} onChange={e => setIssue(e.target.value)} /></Field>
      <Field label="Due date (optional)"><input type="date" min={issue || undefined} value={due} onChange={e => setDue(e.target.value)} /></Field>
    </div>
    <p className="helper">If you leave the issue date blank, the PDF uses today’s date.</p>
    <fieldset className="stack">
      <legend className="font-semibold mb-2">Line items</legend>
      {items.map((row, i) => <div className="stack rounded-xl border border-current/15 p-3" key={row.id}>
        <Field label={'Item ' + (i + 1) + ' description'}><input type="text" maxLength={180} required placeholder="Design services" value={row.description} onChange={e => edit(row.id, 'description', e.target.value)} /></Field>
        <div className="fieldrow">
          <Field label="Quantity"><input aria-label={'Item ' + (i + 1) + ' quantity'} type="number" inputMode="decimal" required min="0.01" step="0.01" max="100000" value={row.quantity} onChange={e => edit(row.id, 'quantity', e.target.value)} /></Field>
          <Field label="Unit rate"><input aria-label={'Item ' + (i + 1) + ' unit rate'} type="number" inputMode="decimal" required min="0" step={10 ** -currencyDigits(currency)} max="10000000" placeholder="0.00" value={row.rate} onChange={e => edit(row.id, 'rate', e.target.value)} /></Field>
        </div>
        {items.length > 1 && <div className="actions"><button className="btn secondary" type="button" onClick={() => setItems(prev => prev.filter(x => x.id !== row.id))}>Remove item {i + 1}</button></div>}
      </div>)}
      <div className="actions"><button className="btn secondary" type="button" disabled={items.length >= 25} onClick={() => setItems(prev => [...prev, { id: seq.current++, description: '', quantity: '1', rate: '' }])}>Add item</button></div>
    </fieldset>
    <div className="fieldrow">
      <Field label="Tax (%)"><input type="number" inputMode="decimal" min="0" max="100" step="0.01" value={tax} onChange={e => setTax(e.target.value)} /></Field>
      <Field label="Notes (optional)"><textarea rows={2} maxLength={420} value={notes} onChange={e => setNotes(e.target.value)} placeholder="Payment instructions or a thank-you" /></Field>
    </div>
    <div className="result" aria-live="polite">
      <div className="fieldrow"><span>Subtotal <strong>{usd(money.subtotal, currency)}</strong></span><span>Tax <strong>{usd(money.tax, currency)}</strong></span><span>Total <strong>{usd(money.total, currency)}</strong></span></div>
    </div>
    <div className="actions"><button className="btn primary" disabled={busy}>{busy ? 'Creating PDF…' : 'Download invoice PDF'}</button></div>
    <Notice text={error} /><Notice text={status} status />
  </form>;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const source = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { URL.revokeObjectURL(source); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(source); reject(new Error('This image could not be opened. Try a JPEG, PNG, or WebP image.')); };
    image.src = source;
  });
}

export function ImageTool() {
  const id = useId();
  const [file, setFile] = useState(null);
  const [format, setFormat] = useState('image/webp');
  const [quality, setQuality] = useState(75);
  const [maxWidth, setMaxWidth] = useState('1600');
  const [output, setOutput] = useState(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
    useEffect(() => {
    if (!output) { setPreview(''); return; }
    const url = URL.createObjectURL(output.blob);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [output]);

  function select(f) {
    setError(''); setOutput(null);
    if (!f) { setFile(null); return; }
    if (!/\.(?:jpe?g|png|webp)$/i.test(f.name) && !/^image\/(?:jpeg|png|webp)$/.test(f.type)) {
      setFile(null); setError('Choose a JPEG, PNG, or WebP image.'); return;
    }
    if (f.size < 1 || f.size > 24 * SIZE) {
      setFile(null); setError('Pick a non-empty image up to 24 MB.'); return;
    }
    setFile(f);
  }

  async function compress(e) {
    e.preventDefault(); setError(''); setOutput(null);
    if (!file) { setError('Choose an image first.'); return; }
    setBusy(true);
    const target = Number(maxWidth);
    try {
      const source = await loadImage(file);
      const width = source.naturalWidth, height = source.naturalHeight;
      if (!width || !height || width * height > 52_000_000) throw new Error('This image is too large for browser processing. Use an image up to 52 megapixels.');
      const factor = Math.min(1, target / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * factor));
      canvas.height = Math.max(1, Math.round(height * factor));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Image processing is unavailable in this browser.');
      if (format === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, format, Number(quality) / 100));
      if (!blob) throw new Error('This image could not be encoded.');
      if (blob.type !== format) throw new Error('This browser cannot export that format. Try JPEG or PNG.');
      const ext = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }[format];
      setOutput({ blob, name: safeName(baseName(file.name)) + '-compressed.' + ext, width: canvas.width, height: canvas.height, originalSize: file.size });
    } catch (e) { setError(errText(e, 'The image could not be compressed.')); }
    finally { setBusy(false); }
  }
  return <form className="toolform stack" onSubmit={compress}>
    <div className="upload stack" onDragOver={e => { if (!busy) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (!busy) select(e.dataTransfer.files[0]); }}>
      <label className="field" htmlFor={id}><span>Choose image</span></label>
      <input className="max-w-full" type="file" id={id} accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={e => { select(e.target.files[0]); e.target.value = ''; }} disabled={busy} />
      <p className="helper">{file ? file.name + ' · ' + niceSize(file.size) : 'JPEG, PNG, or WebP. Up to 24 MB. You can also drop a file here.'}</p>
    </div>
    <div className="fieldrow">
      <Field label="Output format"><select value={format} disabled={busy} onChange={e => { setFormat(e.target.value); setOutput(null); }}><option value="image/webp">WebP</option><option value="image/jpeg">JPEG</option><option value="image/png">PNG (lossless)</option></select></Field>
      <Field label="Maximum edge (px)"><input type="number" inputMode="numeric" required min="16" max="4096" step="1" value={maxWidth} disabled={busy} onChange={e => { setMaxWidth(e.target.value); setOutput(null); }} /></Field>
    </div>
    {format !== 'image/png' && <Field label={'Quality: ' + quality + '%'}><input type="range" min="10" max="100" value={quality} disabled={busy} onChange={e => { setQuality(e.target.value); setOutput(null); }} /></Field>}
    <p className="helper">Aspect ratio is preserved. Animated files are exported as a still image.</p>
    <div className="actions"><button className="btn primary" disabled={busy}>{busy ? 'Compressing…' : 'Compress image'}</button></div>
    <Notice text={error} />
    {output && <div className="result stack" aria-live="polite">
      {preview && <img src={preview} alt="Compressed image preview" className="max-h-72 max-w-full rounded-lg object-contain self-start" />}
      <p><strong>{niceSize(output.blob.size)}</strong> · {output.width} × {output.height} px</p>
      <p className="helper">{output.blob.size < output.originalSize
        ? (100 * (1 - output.blob.size / output.originalSize)).toFixed(1) + '% smaller than the original.'
        : 'This output is not smaller than the original. Try lowering the quality or maximum edge.'}</p>
      <div className="actions"><button className="btn secondary" type="button" onClick={() => download(output.blob, output.name)}>Download image</button></div>
    </div>}
  </form>;
}

export function ProfitTool() {
  const [cost, setCost] = useState('10');
  const [sale, setSale] = useState('20');
  const [amount, setAmount] = useState('1');
  const [fee, setFee] = useState('0');
  const [fixed, setFixed] = useState('0');
  const [currency, setCurrency] = useState('USD');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const current = { cost, sale, amount, fee, fixed, currency };
  function update(setter) {
    return (e) => { setter(e.target.value); setResult(null); setError(''); };
  }
  function submit(e) {
    e.preventDefault(); setError('');
    const values = [cost, sale, amount, fee, fixed];
    const [c, s, a, f, x] = values.map(Number);
    if (!values.every(limit) || c < 0 || s < 0 || !Number.isInteger(a) || a < 1 || f < 0 || f > 100 || x < 0) { setResult(null); setError('Enter valid non-negative prices and costs, a whole quantity, and a fee between 0 and 100%.'); return; }
    const revenue = s * a, costs = c * a, fees = revenue * f / 100;
    const basis = costs + fees + x;
    const net = revenue - basis;
    setResult({ revenue, costs, fees, fixed: x, net, margin: revenue > 0 ? net / revenue * 100 : null, markup: basis > 0 ? net / basis * 100 : null, perUnit: net / a, breakEven: f < 100 ? (c + x / a) / (1 - f / 100) : null, currency: current.currency });
  }
  return <form className="toolform stack" onSubmit={submit}>
    <div className="fieldrow">
      <Field label="Selling price per unit"><input type="number" inputMode="decimal" min="0" max="1000000000" step="0.01" required value={sale} onChange={update(setSale)} /></Field>
      <Field label="Cost per unit"><input type="number" inputMode="decimal" min="0" max="1000000000" step="0.01" required value={cost} onChange={update(setCost)} /></Field>
    </div>
    <div className="fieldrow">
      <Field label="Quantity"><input type="number" inputMode="numeric" min="1" max="1000000" step="1" required value={amount} onChange={update(setAmount)} /></Field>
      <Field label="Selling fee (%)"><input type="number" inputMode="decimal" min="0" max="100" step="0.01" required value={fee} onChange={update(setFee)} /></Field>
    </div>
    <div className="fieldrow">
      <Field label="Total fixed costs"><input type="number" inputMode="decimal" min="0" max="1000000000" step="0.01" required value={fixed} onChange={update(setFixed)} /></Field>
      <Currency value={currency} onChange={v => { setCurrency(v); setResult(null); }} />
    </div>
    <div className="actions"><button className="btn primary">Calculate profit</button></div>
    <Notice text={error} />
    {result && <div className="result stack" aria-live="polite">
      <p><strong>{result.net < 0 ? 'Net loss' : 'Net profit'}: {usd(Math.abs(result.net), result.currency)}</strong></p>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {[['Revenue', 'revenue'], ['Product cost', 'costs'], ['Selling fees', 'fees'], ['Fixed costs', 'fixed'], ['Profit per unit', 'perUnit'], ['Break-even price per unit', 'breakEven']].map(([label, key]) =>
          <div key={key}><dt className="helper">{label}</dt><dd className="font-semibold">{result[key] === null ? 'Not available' : usd(result[key], result.currency)}</dd></div>)}
        <div><dt className="helper">Net margin</dt><dd className="font-semibold">{result.margin === null ? 'Not available (zero revenue)' : result.margin.toFixed(2) + '%'}</dd></div>
        <div><dt className="helper">Markup on total cost</dt><dd className="font-semibold">{result.markup === null ? 'Not available (zero costs)' : result.markup.toFixed(2) + '%'}</dd></div>
      </dl>
    </div>}
  </form>;
}

export function PdfTool() {
  const id = useId();
  const seq = useRef(0);
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  function select(batch) {
    setError(''); setStatus('');
    const list = Array.from(batch);
    if (!list.length) return;
    if (list.some(f => f.size < 1 || (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf'))) { setError('Choose only non-empty PDF files.'); return; }
    if (list.length + files.length > 30 || [...files.map(x => x.file), ...list].reduce((sum, f) => sum + f.size, 0) > 80 * SIZE) {
      setError('Add up to 30 PDFs with a combined size of 80 MB.'); return;
    }
    const newRows = list.map(file => ({ id: seq.current++, file }));
    setFiles(prev => [...prev, ...newRows]);
  }
  function move(index, delta) {
    setStatus('');
    setFiles(prev => {
      const to = index + delta;
      if (to < 0 || to >= prev.length) return prev;
      const copy = [...prev];
      [copy[index], copy[to]] = [copy[to], copy[index]];
      return copy;
    });
  }
  async function merge(e) {
    e.preventDefault(); setError(''); setStatus('');
    if (files.length < 2) { setError('Choose at least two PDFs.'); return; }
    setBusy(true);
    try {
      const { PDFDocument } = await import('pdf-lib');
      const doc = await PDFDocument.create();
      let pages = 0;
      for (const {file} of files) {
        let source;
        try {
          source = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
        } catch (e) {
          if (e?.name === 'EncryptedPDFError' || /encrypt|password/i.test(e?.message || '')) {
            throw new Error(file.name + ' is encrypted. Remove password protection before merging.');
          }
          throw new Error(file.name + ' could not be read as a PDF.');
        }
        pages += source.getPageCount();
        if (pages > 700) throw new Error('The merged document is limited to 700 pages.');
        const copy = await doc.copyPages(source, source.getPageIndices());
        copy.forEach(p => doc.addPage(p));
      }
      if (pages === 0) throw new Error('No pages were found in the selected files.');
      const bytes = await doc.save();
      download(new Blob([bytes], { type: 'application/pdf' }), 'merged.pdf');
      setStatus('Merged ' + files.length + ' files (' + pages + ' pages). Check your downloads.');
    } catch (e) { setError(errText(e, 'The PDFs could not be merged.')); }
    finally { setBusy(false); }
  }
  return <form className="toolform stack" onSubmit={merge}>
    <div className="upload stack" onDragOver={e => { if (!busy) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (!busy) select(e.dataTransfer.files); }}>
      <label className="field" htmlFor={id}><span>Choose PDFs</span></label>
      <input className="max-w-full" id={id} type="file" multiple accept="application/pdf,.pdf" onChange={e => { select(e.target.files); e.target.value = ''; }} disabled={busy} />
      <p className="helper">Select or drop 2–30 PDFs. Up to 80 MB combined.</p>
    </div>
    {files.length > 0 && <ol className="stack" aria-label="PDF merge order">
      {files.map(({id: key, file}, i) => <li key={key} className="result stack">
        <p className="break-all"><strong>{i + 1}. {file.name}</strong> <span className="helper">· {niceSize(file.size)}</span></p>
        <div className="actions">
          <button className="btn secondary" type="button" disabled={busy || i === 0} aria-label={'Move ' + file.name + ' up'} onClick={() => move(i, -1)}>Up</button>
          <button className="btn secondary" type="button" disabled={busy || i === files.length - 1} aria-label={'Move ' + file.name + ' down'} onClick={() => move(i, 1)}>Down</button>
          <button className="btn secondary" type="button" disabled={busy} aria-label={'Remove ' + file.name} onClick={() => { setFiles(prev => prev.filter(x => x.id !== key)); setStatus(''); }}>Remove</button>
        </div>
      </li>)}
    </ol>}
    <p className="helper">Pages are merged in the order shown. Interactive form behavior and bookmarks may not carry over.</p>
    <div className="actions"><button className="btn primary" disabled={busy || files.length < 2}>{busy ? 'Merging…' : 'Merge and download PDF'}</button></div>
    <Notice text={error} /><Notice text={status} status />
  </form>;
}
