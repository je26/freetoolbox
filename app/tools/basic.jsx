'use client';

import { useId, useRef, useState } from 'react';

function save(name, content, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function copyText(text) {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {}
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const ok = document.execCommand('copy');
  field.remove();
  if (!ok) throw new Error('Unable to copy. Select the output and copy it manually.');
}

function Note({ error, status }) {
  if (error) return <div className="notice" role="alert">{error}</div>;
  return <div className="helper" role="status" aria-live="polite">{status}</div>;
}

function linesIn(value) {
  return value.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
}

function prettify(input, spaces) {
  const value = input.replace(/^\uFEFF/, '');
  JSON.parse(value);
  const tokens = value.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\]:,]|[^{}\[\]:,\s"]+/g) || [];
  if (spaces === null) return tokens.join('');
  let depth = 0;
  let result = [];
  let outputLength = 0;
  function add(...parts) {
    for (const part of parts) {
      outputLength += part.length;
      if (outputLength > 12_000_000) throw new Error('The formatted result is too large. Try a smaller file or minify instead.');
      result.push(part);
    }
  }
  let indent = () => '\n' + spaces.repeat(depth);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i], next = tokens[i + 1], prev = tokens[i - 1];
    if (t === '{' || t === '[') {
      add(t);
      depth++;
      if (next !== (t === '{' ? '}' : ']')) add(indent());
    } else if (t === '}' || t === ']') {
      depth--;
      if (prev !== (t === '}' ? '{' : '[')) add(indent());
      add(t);
    } else if (t === ',') add(',', indent());
    else if (t === ':') add(': ');
    else add(t);
    if (depth > 512) throw new Error('This file is nested too deeply to format.');
  }
  return result.join('');
}

export function JsonTool() {
  const id = useId();
  const [input, setInput] = useState('');
  const [output, setOutput] = useState('');
  const [indent, setIndent] = useState('2');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const fileSerial = useRef(0);

  function change(value) {
    fileSerial.current++;
    setInput(value);
    setOutput('');
    setError('');
    setStatus('');
  }

  function format(minify) {
    try {
      if (!input.trim()) throw new Error('Paste JSON or choose a file to get started.');
      if (input.length > 3_000_000) throw new Error('Use JSON smaller than 3 million characters.');
      const value = prettify(input, minify ? null : indent === 'tab' ? '\t' : ' '.repeat(Number(indent)));
      setOutput(value);
      setError('');
      setStatus(minify ? 'JSON is valid and minified.' : 'JSON is valid and formatted.');
    } catch (e) {
      setOutput('');
      setStatus('');
      setError(e instanceof SyntaxError ? 'Invalid JSON. ' + e.message : e.message);
    }
  }

  return <form className="toolform" onSubmit={e => { e.preventDefault(); format(false); }}>
    <div className="fieldrow">
      <div className="field">
        <label htmlFor={id + 'f'}>Open a JSON file</label>
        <input className="upload" id={id + 'f'} type="file" accept=".json,application/json,text/plain" onChange={async e => {
          const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
          const serial = ++fileSerial.current;
          try {
            if (file.size > 3_000_000) throw new Error('Choose a JSON file smaller than 3 MB.');
            const value = await file.text(); if (serial === fileSerial.current) change(value);
          } catch (err) { if (serial === fileSerial.current) setError(err.message || 'Could not read this file.'); }
        }} />
      </div>
      <div className="field"><label htmlFor={id + 'indent'}>Indentation</label>
        <select id={id + 'indent'} value={indent} onChange={e => setIndent(e.target.value)}>
          <option value="2">2 spaces</option><option value="4">4 spaces</option><option value="tab">Tab</option>
        </select>
      </div>
    </div>
    <div className="fieldrow">
      <div className="field"><label htmlFor={id + 'input'}>Input JSON</label>
        <textarea id={id + 'input'} className="mono" rows={9} spellCheck={false} value={input} onChange={e => change(e.target.value)} placeholder={'{"tool":"FreeToolBox","local":true}'} />
      </div>
      <div className="field"><label htmlFor={id + 'output'}>Output JSON</label>
        <textarea id={id + 'output'} className="mono" rows={9} spellCheck={false} value={output} readOnly placeholder="Formatted output appears here." />
      </div>
    </div>
    <div className="actions">
      <button className="btn primary" type="submit">Format JSON</button>
      <button className="btn secondary" type="button" onClick={() => format(true)}>Minify JSON</button>
      <button className="btn secondary" type="button" onClick={() => change('{"project":"FreeToolBox","tools":["JSON","QR"],"local":true}')}>Try sample</button>
      <button className="btn secondary" type="button" disabled={!output} onClick={async () => { try { await copyText(output); setStatus('Output copied.'); } catch (e) { setError(e.message); } }}>Copy output</button>
      <button className="btn secondary" type="button" disabled={!output} onClick={() => save('formatted.json', output, 'application/json')}>Download JSON</button>
    </div>
    <Note error={error} status={status} />
  </form>;
}

export function QrTool() {
  const id = useId();
  const [input, setInput] = useState('');
  const [size, setSize] = useState('512');
  const [level, setLevel] = useState('M');
  const [image, setImage] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const generation = useRef(0);

  function reset() {
    generation.current++;
    setImage(null);
    setPending(false);
    setError('');
    setStatus('');
  }

  async function generate(e) {
    e.preventDefault();
    if (!input.trim()) { setError('Enter a URL or text to encode.'); return; }
    if (new TextEncoder().encode(input).length > 2953) { setError('This text is too long for one QR code. Use a shorter value.'); return; }
    const serial = ++generation.current;
    setPending(true);
    setError('');
    setStatus('Generating QR code…');
    try {
      const mod = await import('qrcode');
      const QRCode = mod.default || mod;
      const options = { width: Number(size), margin: 4, errorCorrectionLevel: level, color: { dark: '#111827', light: '#ffffff' } };
      const png = await QRCode.toDataURL(input, options);
      const svg = await QRCode.toString(input, { ...options, type: 'svg' });
      if (serial !== generation.current) return;
      setImage({ png, svg });
      setStatus('QR code ready to download.');
    } catch {
      if (serial !== generation.current) return;
      setImage(null);
      setStatus('');
      setError('Could not encode that value. Try shorter text or a lower correction level.');
    } finally {
      if (serial === generation.current) setPending(false);
    }
  }

  return <form className="toolform" onSubmit={generate}>
    <div className="field"><label htmlFor={id + 'text'}>URL or text</label>
      <textarea id={id + 'text'} rows={4} value={input} onChange={e => { reset(); setInput(e.target.value); }} maxLength={6000} placeholder="https://example.com" />
    </div>
    <div className="fieldrow">
      <div className="field"><label htmlFor={id + 'size'}>PNG size</label>
        <select id={id + 'size'} value={size} onChange={e => { reset(); setSize(e.target.value); }}>
          <option value="256">256 px</option><option value="512">512 px</option><option value="1024">1024 px</option>
        </select>
      </div>
      <div className="field"><label htmlFor={id + 'level'}>Error correction</label>
        <select id={id + 'level'} value={level} onChange={e => { reset(); setLevel(e.target.value); }}>
          <option value="L">Low</option><option value="M">Medium</option><option value="Q">Quartile</option><option value="H">High</option>
        </select>
      </div>
    </div>
    <div className="actions">
      <button className="btn primary" type="submit" disabled={pending}>{pending ? 'Generating…' : 'Generate QR code'}</button>
      {image && <><a className="btn secondary" download="qr-code.png" href={image.png}>Download PNG</a>
        <button className="btn secondary" type="button" onClick={() => save('qr-code.svg', image.svg, 'image/svg+xml')}>Download SVG</button></>}
    </div>
    {image && <div className="result">
      {/* Browser-generated data URL; no Next.js image server. */}
      <img width={256} height={256} className="max-w-full rounded-md" alt="Generated QR code, ready to scan" src={image.png} />
    </div>}
    <Note error={error} status={status} />
  </form>;
}

const timeSyntax = /^(?:(\d{2,}):)?([0-5]\d):([0-5]\d)([.,])(\d{3})$/;

function parseTime(value, source) {
  const m = value.match(timeSyntax);
  if (!m || m[4] !== (source === 'srt' ? ',' : '.') || (source === 'srt' && !m[1])) {
    throw new Error('Invalid timecode: ' + value);
  }
  const total = (+((m[1] || '0')) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 + Number(m[5]);
  if (!Number.isSafeInteger(total)) throw new Error('Timestamp is too large.');
  return total;
}

function writeTime(ms, target) {
  const parts = [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60];
  return parts.map(v => String(v).padStart(2, '0')).join(':') + (target === 'srt' ? ',' : '.') + String(ms % 1000).padStart(3, '0');
}

function convertSubtitles(input, choice) {
  const text = linesIn(input).trim();
  const vttHeader = /^WEBVTT(?:[ \t].*)?(?:\n|$)/.test(text);
  const source = choice === 'auto' ? vttHeader ? 'vtt' : 'srt' : choice;
  const target = source === 'srt' ? 'vtt' : 'srt';
  if (source === 'vtt' && !vttHeader) throw new Error('A WebVTT file must start with WEBVTT.');
  if (source === 'srt' && vttHeader) throw new Error('The input is WebVTT. Select Auto-detect or VTT to SRT.');
  let blocks = text.split(/\n[\t ]*\n+/);
  if (source === 'vtt') blocks = blocks.slice(1);
  let note = 0, cues = [];
  for (const block of blocks) {
    const rows = block.split('\n');
    if (source === 'vtt' && /^(NOTE(?:[ \t]|$)|STYLE[ \t]*$|REGION[ \t]*$)/.test(rows[0])) { note++; continue; }
    const i = rows[0].includes('-->') ? 0 : 1;
    const parts = rows[i]?.trim().match(/^(\S+)\s*-->\s*(\S+)(?:[ \t]+(.*))?$/);
    if (!parts || rows.length <= i + 1) throw new Error('Cue ' + (cues.length + 1) + ' is missing a timing line or subtitle text.');
    const start = parseTime(parts[1], source), end = parseTime(parts[2], source);
    if (end <= start) throw new Error('Cue ' + (cues.length + 1) + ' must end after it starts.');
    const timing = writeTime(start, target) + ' --> ' + writeTime(end, target);
    let body = rows.slice(i + 1).join('\n');
    if (target === 'srt') {
      body = body.replace(/<\d{2}:\d{2}(?::\d{2})?\.\d{3}>|<\/?(?:c(?:\.[\w-]+)*|v(?: [^>]*)?|lang(?: [^>]*)?)>/g, '');
      if (parts[3]) note++;
    }
    cues.push((target === 'srt' ? String(cues.length + 1) + '\n' : '') + timing + '\n' + body);
  }
  if (!cues.length) throw new Error('No subtitle cues were found.');
  return { target, count: cues.length, note, data: (target === 'vtt' ? 'WEBVTT\n\n' : '') + cues.join('\n\n') + '\n' };
}

export function SubtitleTool() {
  const id = useId();
  const [input, setInput] = useState('');
  const [filename, setFilename] = useState('subtitles');
  const [mode, setMode] = useState('auto');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const fileSerial = useRef(0);

  function change(value, name = 'subtitles') {
    fileSerial.current++;
    setInput(value);
    setFilename(name);
    setResult(null);
    setStatus('');
    setError('');
  }

  function submit(e) {
    e.preventDefault();
    setResult(null);
    setError('');
    setStatus('');
    if (!input.trim()) { setError('Paste subtitle text or choose an SRT or VTT file.'); return; }
    if (input.length > 3_000_000) { setError('Use subtitle text smaller than 3 million characters.'); return; }
    try {
      const value = convertSubtitles(input, mode);
      setResult(value);
      setStatus(value.count + (value.count === 1 ? ' cue' : ' cues') + ' converted to ' + value.target.toUpperCase() + (value.note ? '. VTT-only settings or metadata were omitted.' : '.'));
    } catch (e) { setError(e.message); }
  }

  return <form className="toolform" onSubmit={submit}>
    <div className="fieldrow">
      <div className="field"><label htmlFor={id + 'file'}>Open a subtitle file</label>
        <input className="upload" id={id + 'file'} type="file" accept=".srt,.vtt,text/vtt,text/plain" onChange={async e => {
          const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
          const serial = ++fileSerial.current;
          try {
            if (file.size > 3_000_000) throw new Error('Choose a subtitle file smaller than 3 MB.');
            const text = await file.text();
            if (serial === fileSerial.current) change(text, file.name.replace(/\.(srt|vtt)$/i, ''));
          } catch (err) { if (serial === fileSerial.current) setError(err.message || 'Could not read this file.'); }
        }} />
      </div>
      <div className="field"><label htmlFor={id + 'mode'}>Conversion direction</label>
        <select id={id + 'mode'} value={mode} onChange={e => { setMode(e.target.value); setResult(null); setError(''); setStatus(''); }}>
          <option value="auto">Auto-detect</option><option value="srt">SRT to VTT</option><option value="vtt">VTT to SRT</option>
        </select>
      </div>
    </div>
    <div className="fieldrow">
      <div className="field"><label htmlFor={id + 'in'}>Input subtitles</label>
        <textarea className="mono" id={id + 'in'} value={input} rows={8} spellCheck={false} placeholder="Paste SRT or WebVTT here." onChange={e => change(e.target.value, filename)} />
      </div>
      <div className="field"><label htmlFor={id + 'out'}>Converted subtitles</label>
        <textarea className="mono" id={id + 'out'} value={result?.data || ''} rows={8} spellCheck={false} readOnly placeholder="Converted subtitle text appears here." />
      </div>
    </div>
    <div className="actions">
      <button className="btn primary" type="submit">Convert subtitles</button>
      <button className="btn secondary" type="button" onClick={() => { change('1\n00:00:01,000 --> 00:00:03,500\nHello from FreeToolBox.\n\n2\n00:00:04,000 --> 00:00:07,000\nFiles stay in your browser.\n'); setMode('auto'); }}>Try sample</button>
      <button className="btn secondary" type="button" disabled={!result} onClick={async () => { try { await copyText(result.data); setStatus('Subtitles copied.'); } catch (e) { setError(e.message); } }}>Copy output</button>
      <button className="btn secondary" type="button" disabled={!result} onClick={() => save(filename + '.' + result.target, result.data, result.target === 'vtt' ? 'text/vtt;charset=utf-8' : 'text/plain;charset=utf-8')}>Download subtitles</button>
    </div>
    <Note error={error} status={status} />
  </form>;
}

const groups = [
  ['Uppercase', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'],
  ['Lowercase', 'abcdefghijklmnopqrstuvwxyz'],
  ['Digits', '0123456789'],
  ['Symbols', '!@#$%&*+-=?_~^{}[]:.,'],
];

function securePassword(length, pools) {
  const chars = pools.join('');
  const ceiling = 256 - (256 % chars.length);
  let bytes = new Uint8Array(128), position = bytes.length;
  function index() {
    for (;;) {
      if (position === bytes.length) {
        window.crypto.getRandomValues(bytes);
        position = 0;
      }
      const byte = bytes[position++];
      if (byte < ceiling) return byte % chars.length;
    }
  }
  for (;;) {
    const candidate = Array.from({ length }, () => chars[index()]).join('');
    if (pools.every(pool => Array.from(candidate).some(char => pool.includes(char)))) return candidate;
  }
}

export function PasswordTool() {
  const id = useId();
  const [length, setLength] = useState(20);
  const [options, setOptions] = useState([true, true, true, true]);
  const [exclude, setExclude] = useState(false);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  function generate(e) {
    e.preventDefault();
    if (!options.some(Boolean)) { setError('Choose at least one character group.'); return; }
    try {
      const pools = groups.filter((_, i) => options[i]).map(([, group]) => exclude ? group.replace(/[0O1lI]/g, '') : group);
      setOutput(securePassword(length, pools));
      setError('');
      setStatus('New password generated on this device.');
    } catch {
      setOutput('');
      setStatus('');
      setError('Secure randomness is unavailable. Use an up-to-date browser.');
    }
  }

  return <form className="toolform" onSubmit={generate} autoComplete="off">
    <div className="field">
      <label htmlFor={id + 'length'}>Password length: {length} characters</label>
      <input id={id + 'length'} type="range" min={8} max={128} value={length} onChange={e => { setLength(Number(e.target.value)); setOutput(''); setError(''); setStatus(''); }} />
    </div>
    <fieldset className="field">
      <legend>Include character groups</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {groups.map(([label], i) => <label key={label} className="flex items-center gap-2">
          <input type="checkbox" checked={options[i]} onChange={e => {
            setOptions(options.map((v, n) => n === i ? e.target.checked : v));
            setOutput(''); setError(''); setStatus('');
          }} />{label}
        </label>)}
      </div>
    </fieldset>
    <label className="flex items-center gap-2"><input type="checkbox" checked={exclude} onChange={e => { setExclude(e.target.checked); setOutput(''); setError(''); setStatus(''); }} /> Exclude look-alike characters (0, O, 1, l, I)</label>
    <div className="field">
      <label htmlFor={id + 'password'}>Generated password</label>
      <textarea className="mono" id={id + 'password'} rows={2} value={output} readOnly placeholder="Your password appears here." spellCheck={false} autoCapitalize="off" />
    </div>
    <div className="actions">
      <button className="btn primary" type="submit">Generate password</button>
      <button className="btn secondary" type="button" disabled={!output} onClick={async () => { try { await copyText(output); setStatus('Password copied.'); } catch (e) { setError(e.message); } }}>Copy password</button>
    </div>
    <p className="helper">Use a unique password for each account and store it in a password manager.</p>
    <Note error={error} status={status} />
  </form>;
}
