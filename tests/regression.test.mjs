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

import { runInNewContext } from 'node:vm';

const vmTimeout = 1000;
const defaultGreeting = '欢迎！';
const blankFeedback = '请输入姓名，不能只包含空白。';
const lengthFeedback = '姓名不能超过 40 个字符。';

function createPage(search = '') {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, attributes]) => /\stype\s*=\s*(?:"module"|'module'|module)(?=\s|$)/i.test(attributes)
      && !/\ssrc(?=\s|=|$)/i.test(attributes));
  assert.equal(scripts.length, 1, 'index.html must contain exactly one inline module script');
  const [, , script] = scripts[0];

  const initialHeading = html.match(/<h1\b[^>]*>([^<]*)<\/h1>/i);
  assert.ok(initialHeading, 'index.html must contain an h1 with initial text');
  let headingText = initialHeading[1];
  const headingWrites = [];
  const heading = {
    get textContent() {
      return headingText;
    },
    set textContent(value) {
      headingWrites.push(value);
      headingText = value;
    },
    set innerHTML(value) {
      assert.fail(`Unexpected heading.innerHTML write: ${value}`);
    },
  };
  const listeners = new Map();
  const form = {
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
  };
  const attributes = new Map();
  const input = {
    value: '',
    setAttribute(name, value) {
      attributes.set(name, value);
    },
    removeAttribute(name) {
      attributes.delete(name);
    },
  };
  const feedback = { textContent: '' };
  const elements = new Map([
    ['greeting-form', form],
    ['visitor-name', input],
    ['name-error', feedback],
  ]);
  const document = {
    querySelector: (selector) => selector === 'h1' ? heading : null,
    getElementById: (id) => elements.get(id) ?? null,
  };

  runInNewContext(script, { document, window: { location: { search } }, URLSearchParams }, {
    filename: 'index.html (inline module)',
    timeout: vmTimeout,
  });

  return {
    heading,
    headingWrites,
    input,
    feedback,
    attributes,
    submit(rawName) {
      const listener = listeners.get('submit');
      assert.equal(typeof listener, 'function', 'The page must register a submit listener');
      input.value = rawName;
      let defaultPrevented = false;
      const event = {
        preventDefault() {
          defaultPrevented = true;
        },
      };
      runInNewContext('listener(event)', { listener, event }, { timeout: vmTimeout });
      assert.ok(defaultPrevented, 'The submit listener must call preventDefault()');
    },
  };
}

function assertGreeting(page, expected) {
  assert.equal(page.heading.textContent, expected);
  assert.equal(page.feedback.textContent, '');
  assert.equal(page.attributes.has('aria-invalid'), false);
}

function assertRejection(page, expectedGreeting, expectedFeedback) {
  assert.equal(page.heading.textContent, expectedGreeting);
  assert.equal(page.feedback.textContent, expectedFeedback);
  assert.equal(page.attributes.get('aria-invalid'), 'true');
}

test('shows the default greeting before submission', () => {
  assertGreeting(createPage(), defaultGreeting);
});

test('a valid submit updates the greeting and clears existing feedback and aria-invalid', () => {
  const page = createPage();
  page.submit(' ');
  assertRejection(page, defaultGreeting, blankFeedback);

  page.submit('小林');
  assertGreeting(page, '欢迎，小林！');
});

test('rejects a whitespace-only name and preserves the original greeting', () => {
  const page = createPage();
  page.submit(' \t　');
  assertRejection(page, defaultGreeting, blankFeedback);
});

test('accepts 40 Unicode code points including a supplementary character', () => {
  const page = createPage();
  const name = '林'.repeat(39) + '🌿';
  page.submit(name);
  assertGreeting(page, `欢迎，${name}！`);
});

test('rejects 41 Unicode code points including a supplementary character', () => {
  const page = createPage();
  page.submit('林'.repeat(40) + '🌿');
  assertRejection(page, defaultGreeting, lengthFeedback);
});

test('preserves leading and trailing spaces in a name of 40 code points', () => {
  const page = createPage();
  const name = ` ${'林'.repeat(38)} `;
  page.submit(name);
  assertGreeting(page, `欢迎，${name}！`);
});

test('counts leading and trailing spaces toward the 41-code-point rejection', () => {
  const page = createPage();
  page.submit(` ${'林'.repeat(39)} `);
  assertRejection(page, defaultGreeting, lengthFeedback);
});

test('an overlong submission preserves the previous successful greeting', () => {
  const page = createPage();
  page.submit('小林');
  assertGreeting(page, '欢迎，小林！');

  page.submit('林'.repeat(41));
  assertRejection(page, '欢迎，小林！', lengthFeedback);
});

test('initializes the greeting and input from the URL name', () => {
  const page = createPage(`?name=${encodeURIComponent('小林')}`);
  assertGreeting(page, '欢迎，小林！');
  assert.equal(page.input.value, '小林');
});

test('writes markup in a name literally through textContent', () => {
  const page = createPage();
  page.submit('<b>小林</b>');
  assertGreeting(page, '欢迎，<b>小林</b>！');
  assert.deepEqual(page.headingWrites, ['欢迎，<b>小林</b>！']);
});
