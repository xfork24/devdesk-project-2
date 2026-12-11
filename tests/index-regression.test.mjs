import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('keeps the accessible Chinese welcome heading', () => {
  assert.match(page, /<html\s+lang="zh-CN">/i);
  assert.match(page, /<main\b[^>]*>[\s\S]*<h1\b[^>]*>欢迎！<\/h1>[\s\S]*<\/main>/i);
});

test('keeps a responsive, self-contained static page', () => {
  assert.match(page, /<meta\s+name="viewport"[^>]*width=device-width/i);
  assert.doesNotMatch(page, /<script\b|<link\b[^>]*\brel="stylesheet"/i);
});
