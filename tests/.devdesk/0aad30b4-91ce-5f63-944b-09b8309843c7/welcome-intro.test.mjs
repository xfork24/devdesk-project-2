import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const pageUrl = new URL('../../../index.html', import.meta.url);
const voidElements = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const rawTextElements = new Set(['script', 'style', 'textarea', 'title']);

function textContent(source) {
  return source.replace(/&#(?:x([\da-f]+)|(\d+));?|&(amp|lt|gt|quot|apos|period);/gi, (entity, hex, decimal, name) => {
    if (name) {
      return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", period: '.' }[name] ?? entity;
    }
    const codePoint = hex ? Number.parseInt(hex, 16) : Number(decimal);
    return codePoint > 0 && codePoint <= 0x10ffff ? String.fromCodePoint(codePoint) : '\ufffd';
  });
}

function readPageElements(html) {
  // Scan the welcome page's static markup, keeping element parents and text.
  const tokens = /<!--[\s\S]*?-->|<![^>]*>|<(?<closing>\/?)(?<tag>[a-z][^\s/"'<>]*)(?<attributes>(?:"[^"]*"|'[^']*'|[^"'<>])*)>|(?<text>[^<]+|<)/gi;
  const elements = [];
  const open = [];

  for (let token = tokens.exec(html); token; token = tokens.exec(html)) {
    const { closing, tag, attributes, text } = token.groups;
    const parent = open.at(-1);
    const inTemplate = parent?.inTemplate || parent?.name === 'template';
    if (text !== undefined) {
      if (!inTemplate) {
        for (const element of open) {
          if (element.name === 'h1' || element.name === 'p') element.text += textContent(text);
        }
      }
      continue;
    }
    if (!tag) continue;

    const name = tag.toLowerCase();
    if (closing) {
      const index = open.findLastIndex(element => element.name === name);
      if (index !== -1) open.length = index;
      continue;
    }

    const attribute = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    const id = Array.from(attributes.matchAll(attribute)).find(([, key]) => key.toLowerCase() === 'id');
    const element = { name, id: id && textContent(id[2] ?? id[3] ?? id[4] ?? ''), parent, inTemplate, text: '' };
    if (!inTemplate) elements.push(element);

    if (rawTextElements.has(name)) {
      const end = new RegExp('</' + name + '\\s*>', 'gi');
      end.lastIndex = tokens.lastIndex;
      const close = end.exec(html);
      tokens.lastIndex = close ? end.lastIndex : html.length;
    } else if (!voidElements.has(name)) {
      open.push(element);
    }
  }
  return elements;
}

test('AC-1: the welcome heading is immediately followed by the site introduction', () => {
  const elements = readPageElements(readFileSync(pageUrl, 'utf8'));
  const heading = elements.find(element => element.name === 'h1' &&
    element.parent?.name === 'main' && element.text === '欢迎！');
  assert.ok(heading, '现有主内容区应保留「欢迎！」一级标题');

  const nextSibling = elements.slice(elements.indexOf(heading) + 1)
    .find(element => element.parent === heading.parent);
  assert.equal(nextSibling?.name, 'p', '「欢迎！」标题后缺少紧邻的介绍段落 <p>');
  assert.equal(nextSibling.id, 'welcome-intro', '介绍段落的 ID 应为 welcome-intro');
  assert.equal(nextSibling.text, '这是 DevDesk 的软件交付验收页面。', '介绍段落应逐字显示指定文案');
  assert.equal(elements.filter(element => element.id === 'welcome-intro').length, 1,
    '全页应恰好有一个元素使用 welcome-intro ID');
});
