import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.PLAYWRIGHT_BROWSERS_PATH = '/ms-playwright';
const { chromium } = await import('/opt/devdesk-welcome-browser/node_modules/playwright/index.mjs');
const pageUrl = new URL('../../../index.html', import.meta.url);
const defaultGreeting = '欢迎！';
const blankError = '请输入姓名，不能只包含空白。';
const longError = '姓名不能超过 40 个字符。';
const markup = '<svg onload="window.name=1"></svg>';

const greeting = (name) => `欢迎，${name}！`;
const field = (page) => page.getByRole('textbox', { name: '姓名', exact: true });
const button = (page) => page.getByRole('button', { name: '提交', exact: true });
const alert = (page) => page.getByRole('alert');

async function open(page, name) {
  const url = new URL(pageUrl);
  if (name !== undefined) {
    url.searchParams.set('name', name);
    assert.equal(url.searchParams.get('name'), name);
  }
  await page.goto(url.href, { waitUntil: 'load' });
  assert.equal(page.url(), url.href, '应在实际欢迎页加载指定 URL');
}

async function assertGreeting(page, expected) {
  const heading = page.locator('h1');
  assert.equal(await heading.count(), 1, '欢迎页应只有一个 h1');
  assert.ok(await heading.isVisible(), '问候标题应可见');
  assert.equal(await heading.textContent(), expected);
}

async function assertControls(page) {
  assert.equal(await field(page).count(), 1, '应提供可访问名称为「姓名」的文本框');
  assert.ok(await field(page).isVisible(), '姓名文本框应可见');
  const visibleLabel = page.locator('label').filter({ hasText: /^\s*姓名\s*$/ });
  assert.equal(await visibleLabel.count(), 1, '应提供「姓名」标签');
  assert.ok(await visibleLabel.isVisible(), '姓名标签应可见');
  assert.equal(await page.getByLabel('姓名', { exact: true }).count(), 1, '标签应关联控件');
  assert.equal(await button(page).count(), 1, '应提供可访问名称为「提交」的按钮');
  assert.ok(await button(page).isVisible(), '提交按钮应可见');
}

async function clickSubmit(page, name) {
  const url = page.url();
  const navigations = [];
  const trackNavigation = (frame) => {
    if (frame === page.mainFrame()) navigations.push(frame.url());
  };
  page.on('framenavigated', trackNavigation);
  try {
    await field(page).fill(name);
    assert.equal(await field(page).inputValue(), name, '应用校验应收到完整输入原值');
    await button(page).click();
    assert.deepEqual(navigations, [], '表单提交应留在当前文档');
    assert.equal(page.url(), url);
  } finally {
    page.off('framenavigated', trackNavigation);
  }
}

async function assertNoError(page) {
  const feedback = await page.getByRole('alert', { includeHidden: true }).allTextContents();
  assert.ok(feedback.every((value) => value.trim() === ''), '应无错误文案');
  assert.equal(await page.getByText(blankError, { exact: true }).count(), 0);
  assert.equal(await page.getByText(longError, { exact: true }).count(), 0);
}

async function assertError(page, expected) {
  assert.equal(await alert(page).count(), 1, '应向辅助技术公开一个警报');
  assert.ok(await alert(page).isVisible(), '错误警报应可见');
  assert.equal(await alert(page).textContent(), expected);
  assert.equal(await field(page).count(), 1, '错误反馈应关联姓名文本框');
  assert.equal(await field(page).getAttribute('aria-invalid'), 'true');
  const session = await page.context().newCDPSession(page);
  try {
    const { nodes } = await session.send('Accessibility.getFullAXTree');
    const accessibleField = nodes.find((node) =>
      !node.ignored && node.role?.value === 'textbox' && node.name?.value === '姓名');
    assert.equal(accessibleField?.description?.value, expected, '错误应成为文本框的可访问描述');
    assert.match(await alert(page).ariaSnapshot(), /(?:^|\n)\s*- alert\b/);
    assert.ok((await alert(page).ariaSnapshot()).includes(expected), '可访问树应包含警报文案');
  } finally {
    await session.detach();
  }
}

async function assertPlainText(page) {
  assert.equal(await field(page).count(), 1, '应提供姓名文本框');
  assert.equal(await field(page).inputValue(), markup);
  assert.equal(await page.locator('h1').locator('*').count(), 0, '标记片段应保持为标题文本');
  assert.equal(await page.locator('svg[onload]').count(), 0, '姓名不应生成元素');
  assert.equal(await page.evaluate(() => window.name), 'welcome-probe', '标记中的处理程序不应执行');
  await assertGreeting(page, greeting(markup));
}

async function assertFits(locator, wraps = false) {
  const layout = await locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const box = element.getBoundingClientRect();
    const lines = Array.from(range.getClientRects());
    return {
      lineCount: new Set(lines.map((line) => Math.round(line.top))).size,
      inside: lines.every((line) => line.left >= box.left - 1 && line.right <= box.right + 1),
    };
  });
  assert.ok(layout.inside, '文字应保持在元素宽度内');
  if (wraps) assert.ok(layout.lineCount > 1, '长文字应实际分行');
}

const samples = [
  ['AC-4 ASCII 40 码点', 'a'.repeat(40), 40],
  ['AC-4 ASCII 41 码点', 'a'.repeat(41), 41],
  ['AC-4 首尾空白计入 41 码点', ` ${'a'.repeat(39)} `, 41],
  ['AC-5 补充平面 40 码点', '😀'.repeat(40), 40],
  ['AC-5 补充平面 41 码点', '😀'.repeat(41), 41],
  ['AC-5 组合标记计入 41 码点', `${'a'.repeat(39)}e\u0301`, 41],
];

test('中文欢迎页 · 独立浏览器验收', { timeout: 120_000 }, async (suite) => {
  const browser = await chromium.launch({ timeout: 12_000 });
  try {
    assert.equal(browser.version(), '145.0.7632.0', '应使用冻结的 Chromium 版本');

    async function run(label, check) {
      await suite.test(label, { timeout: 12_000 }, async () => {
        const context = await browser.newContext({ offline: true, viewport: { width: 320, height: 640 } });
        try {
          context.setDefaultTimeout(3_000);
          context.setDefaultNavigationTimeout(5_000);
          const page = await context.newPage();
          try {
            await check(page);
          } finally {
            await page.close();
          }
        } finally {
          await context.close();
        }
      });
    }

    await run('AC-1 无姓名首访', async (page) => {
      await open(page);
      await assertGreeting(page, defaultGreeting);
      await assertNoError(page);
    });

    await run('AC-2 点击提交小明', async (page) => {
      await open(page);
      await assertControls(page);
      await clickSubmit(page, '小明');
      await assertGreeting(page, greeting('小明'));
    });

    for (const [label, raw] of [['空字符串', ''], ['纯空白', ' \u3000 ']]) {
      await run(`AC-3 拒绝${label}后更正`, async (page) => {
        await open(page);
        await assertControls(page);
        await clickSubmit(page, '小明');
        await assertGreeting(page, greeting('小明'));
        await clickSubmit(page, raw);
        await assertGreeting(page, greeting('小明'));
        await assertError(page, blankError);
        assert.equal(await field(page).inputValue(), raw, '应保留草稿');
        await clickSubmit(page, '小红');
        await assertGreeting(page, greeting('小红'));
        await assertNoError(page);
        assert.equal(await field(page).getAttribute('aria-invalid'), null);
      });
    }

    for (const [label, raw, points] of samples) {
      await run(label, async (page) => {
        assert.equal(Array.from(raw).length, points);
        await open(page);
        await assertControls(page);
        await clickSubmit(page, '小明');
        await assertGreeting(page, greeting('小明'));
        await clickSubmit(page, raw);
        if (points === 40) {
          await assertGreeting(page, greeting(raw));
          await assertNoError(page);
        } else {
          await assertGreeting(page, greeting('小明'));
          await assertError(page, longError);
        }
      });
    }

    for (const viaUrl of [false, true]) {
      await run(`AC-6 ${viaUrl ? 'URL' : '表单'}将标记片段作为普通文本`, async (page) => {
        assert.ok(Array.from(markup).length <= 40);
        await page.addInitScript(() => { window.name = 'welcome-probe'; });
        await open(page, viaUrl ? markup : undefined);
        if (!viaUrl) {
          await assertControls(page);
          await clickSubmit(page, markup);
        }
        await assertPlainText(page);
      });
    }

    await run('AC-7 URL 首次恢复和刷新', async (page) => {
      await open(page, '小明');
      for (const phase of ['直接访问', '刷新']) {
        if (phase === '刷新') await page.reload({ waitUntil: 'load' });
        await assertGreeting(page, greeting('小明'));
        assert.equal(await field(page).count(), 1, `${phase}应提供姓名文本框`);
        assert.equal(await field(page).inputValue(), '小明');
        await assertNoError(page);
      }
    });

    for (const [label, raw, error] of [
      ['空值', '', blankError],
      ['纯空白', ' \u3000 ', blankError],
      ['解码后 41 码点', '😀'.repeat(41), longError],
    ]) {
      await run(`AC-8 URL ${label}`, async (page) => {
        await open(page, raw);
        await assertGreeting(page, defaultGreeting);
        await assertError(page, error);
        assert.equal(await field(page).inputValue(), '', '无效 URL 姓名不应预填到输入框');
      });
    }

    await run('AC-9 320px 键盘提交、换行和卡片', async (page) => {
      await open(page);
      await assertControls(page);
      assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN');
      assert.match(await page.locator('meta[name="viewport"]').getAttribute('content'), /width\s*=\s*device-width/);
      assert.equal(await page.evaluate(() => innerWidth), 320);
      await page.keyboard.press('Tab');
      assert.ok(await field(page).evaluate((element) => element === document.activeElement), 'Tab 应聚焦姓名文本框');
      await page.keyboard.insertText('小明');
      await page.keyboard.press('Enter');
      await assertGreeting(page, greeting('小明'));
      const longName = 'W'.repeat(40);
      await field(page).fill(longName);
      await page.keyboard.press('Tab');
      assert.ok(await button(page).evaluate((element) => element === document.activeElement), '下一次 Tab 应聚焦提交按钮');
      await page.keyboard.press('Space');
      await assertGreeting(page, greeting(longName));
      assert.equal(page.url(), pageUrl.href);
      await assertFits(page.locator('h1'), true);
      await clickSubmit(page, '');
      await assertError(page, blankError);
      await assertFits(alert(page));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '页面应无横向溢出');

      // Enlarge the feedback text to exercise wrapping even when the default font fits.
      await alert(page).evaluate((element) => { element.style.fontSize = '32px'; });
      await assertFits(alert(page), true);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

      const card = page.locator('main');
      assert.equal(await card.count(), 1);
      const appearance = await card.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          centered: Math.abs(box.left + box.width / 2 - innerWidth / 2) <= 1,
          rounded: parseFloat(style.borderTopLeftRadius) > 0,
          distinctBackground: style.backgroundColor !== getComputedStyle(document.body).backgroundColor,
        };
      });
      assert.deepEqual(appearance, { centered: true, rounded: true, distinctBackground: true });
    });
  } finally {
    await browser.close();
  }
});
