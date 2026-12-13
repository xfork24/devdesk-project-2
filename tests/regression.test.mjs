import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('welcome page retains a responsive Chinese document and one semantic heading',()=>{
  assert.match(html,/<html[^>]*lang="zh-CN"/);
  assert.match(html,/<meta[^>]*name="viewport"/);
  assert.equal((html.match(/<main(?:\s|>)/g)||[]).length,1);
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1);
  assert.match(html,/欢迎/);
});
