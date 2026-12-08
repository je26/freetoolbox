import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../app/tools/basic.jsx', import.meta.url), 'utf8');
const part = (start, end) => source.slice(source.indexOf(start), source.indexOf(end));
const fx = () => runInNewContext(
  part('function linesIn', 'export function JsonTool') +
  part('const timeSyntax', 'export function SubtitleTool') +
  part('const groups', 'export function PasswordTool') +
  '; ({ prettify, convertSubtitles, securePassword, groups })',
  { window: { crypto: webcrypto } }
);

test('JSON formatting retains exact numbers, string escapes and duplicate keys', () => {
  const { prettify } = fx();
  const s = String.raw` { "amount": 900719925474099300012, "text": "a\"  b", "h": [true, false], "h": {} } `;
  assert.equal(prettify(s, null), String.raw`{"amount":900719925474099300012,"text":"a\"  b","h":[true,false],"h":{}}`);
  assert.match(prettify(s, '  '), /\n    true,\n    false\n/);
  assert.throws(() => prettify('{x}', '  '), /JSON|position|property/i);
});
test('Subtitle conversion reads UTF-8 BOM, CRLF, multiline text and VTT settings', () => {
  const { convertSubtitles } = fx();
  const s = '\uFEFF1\r\n00:00:00,000 --> 00:00:15,100\r\nHello!\r\nWorld\r\n';
  const vtt = convertSubtitles(s, 'auto');
  assert.equal(vtt.data, 'WEBVTT\n\n00:00:00.000 --> 00:00:15.100\nHello!\nWorld\n');
  const srt = convertSubtitles('WEBVTT test\n\nNOTE hidden\ntext\n\ncue-32\n00:01.000 --> 00:02.500 line:0\n<v Alice>Hello</v>\n', 'auto');
  assert.equal(srt.data, '1\n00:00:01,000 --> 00:00:02,500\nHello\n');
  assert.throws(() => convertSubtitles('1\n00:00:02,000 --> 00:00:01,000\nReverse\n', 'srt'), /end after/);
});
test('Passwords use selected groups and expected length', () => {
  const { securePassword, groups } = fx();
  const pools = groups.map(([, group]) => group);
  const generated = new Set();
  for (let i = 0; i < 15; i++) {
    const pass = securePassword(32, pools);
    assert.equal(pass.length, 32);
    assert.ok(pools.every(pool => Array.from(pass).some(c => pool.includes(c))));
    generated.add(pass);
  }
  assert.equal(generated.size, 15);
  assert.match(securePassword(16, ['0123456789']), /^\d{16}$/);
});
