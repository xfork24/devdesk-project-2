import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { closeSync, copyFileSync, fstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Script } from 'node:vm';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const entry = 'tests/regression.test.mjs';
const structureTitle = 'welcome page retains a responsive Chinese document and one semantic heading';
const tapFlags = ['--test-isolation=none', '--test-reporter=tap'];
const submitBinding = "form.addEventListener('submit', (event) => {";
const limit = 'Array.from(raw).length > 40';
const greeting = 'heading.textContent = `欢迎，${result.name}！`;';
const feedback = 'feedback.textContent = nameErrors[result.reason];';
const invalid = "input.setAttribute('aria-invalid', 'true');";

const mutations = [
  ['默认问候', '<h1>欢迎！</h1>', '<h1>欢迎来访！</h1>'],
  ['派发实际绑定的 submit', submitBinding,
    "form.addEventListener('submit', () => {});\n    form.addEventListener('reset', (event) => {"],
  ['submit 阻止原生默认操作', 'event.preventDefault();', 'void event;'],
  ['有效提交更新问候', greeting,
    "if (window.location.search !== '') " + greeting],
  ['纯空白校验', 'raw.trim().length === 0', 'raw.length === 0'],
  ['纯空白的具体反馈', feedback,
    "feedback.textContent = result.reason === 'blank' ? '' : nameErrors[result.reason];"],
  ['纯空白的 aria-invalid', invalid,
    "if (result.reason !== 'blank') " + invalid],
  ['40 个含补充字符的码点可通过', limit,
    '(Array.from(raw).length === 40 ? raw.length : Array.from(raw).length) > 40'],
  ['41 个含补充字符的码点被拒绝', limit,
    limit + ' && !(Array.from(raw).length === 41 && raw.length > 41)'],
  ['保留 40 码点有效姓名的首尾空格', 'return { ok: true, name: raw };',
    'return { ok: true, name: raw.trim() };'],
  ['41 码点原始长度计入首尾空格', limit, 'Array.from(raw.trim()).length > 40'],
  ['纯空白保留原问候', feedback,
    feedback + "\n        if (result.reason === 'blank') heading.textContent = '表单验证失败';"],
  ['超限保留上一次有效问候', feedback,
    feedback + "\n        if (result.reason === 'tooLong') heading.textContent = '欢迎！';"],
  ['超限的具体反馈', feedback,
    "feedback.textContent = result.reason === 'tooLong' ? '' : nameErrors[result.reason];"],
  ['超限的 aria-invalid', invalid,
    "if (result.reason !== 'tooLong') " + invalid],
  ['有效提交清除既有反馈', "feedback.textContent = '';",
    'if (!feedback.textContent) feedback.textContent = "";'],
  ['有效提交清除既有 aria-invalid', "input.removeAttribute('aria-invalid');", 'void input;'],
  ['URL name 初始化问候', 'urlName !== null && updateGreeting(urlName)', 'urlName !== null'],
  ['URL name 回填输入框', 'input.value = urlName;', 'void urlName;'],
  ['标记内容按字面文本处理', greeting,
    greeting.replace('result.name', "result.name.replace(/<[^>]*>/g, '')")],
  ['标题禁止写入 innerHTML', greeting,
    'if (result.name.includes("<")) {\n        ' + greeting.replace('textContent', 'innerHTML') +
    '\n      } else {\n        ' + greeting + '\n      }'],
];

function runEntry(cwd, flags = []) {
  const args = ['--test', ...flags, entry];
  const directory = mkdtempSync(join(tmpdir(), 'welcome-output-'));
  const log = join(directory, 'output');
  try {
    const fd = openSync(log, 'w');
    try {
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      const result = spawnSync(process.execPath, args, {
        cwd,
        env,
        stdio: ['ignore', fd, fd],
        timeout: 4000,
        killSignal: 'SIGKILL',
      });
      assert.ok(fstatSync(fd).size <= 1024 * 1024, `Node 测试输出超过 1 MiB（${args.join(' ')}）`);
      const output = readFileSync(log, 'utf8');
      if (result.error) throw new Error(`${result.error.message}\n${output}`, { cause: result.error });
      assert.equal(result.signal, null, output);
      return { status: result.status, output };
    } finally {
      closeSync(fd);
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function assertStructurePassed(output) {
  const passed = [...output.matchAll(/^ok \d+ - (.*)$/gm)].map((match) => match[1]);
  assert.ok(passed.includes(structureTitle), output);
  assert.match(output, /^# cancelled 0$/m);
  assert.match(output, /^# skipped 0$/m);
  assert.match(output, /^# todo 0$/m);
}

function assertBusinessFailure(output, allowsHtmlWriteRejection) {
  // Leaf failures have a diagnostic block. Parent tests may also report a failed subtest.
  const failures = [...output.matchAll(/^([ \t]*)not ok \d+ - ([^\r\n]+)\r?\n([\s\S]*?)^\1  \.{3}$/gm)];
  assert.ok(failures.length > 0, `变异必须触发可定位的行为断言\n${output}`);
  const leaves = failures.filter(([, , , diagnostic]) => !/^\s*failureType: 'subtestsFailed'\s*$/m.test(diagnostic));
  assert.ok(leaves.length > 0, output);
  for (const [, , name, diagnostic] of leaves) {
    const assertion = /^\s*code: 'ERR_ASSERTION'\s*$/m.test(diagnostic);
    const htmlWriteRejection = allowsHtmlWriteRejection && /\berror:[^\r\n]*innerHTML[^\r\n]*/i.test(diagnostic) &&
      !/\b(?:TypeError|ReferenceError|SyntaxError)\b/.test(diagnostic);
    assert.ok(assertion || htmlWriteRejection, `变异测试「${name}」未产生行为断言失败\n${output}`);
  }
}

function verifyMutation(html, [name, before, after], t) {
  assert.equal(html.split(before).length, 2, `变异位置须唯一（${name}）`);
  const mutated = html.replace(before, () => after);
  const scripts = [...mutated.matchAll(/<script type="module">([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length, 1, `变异后须保留唯一内联模块（${name}）`);
  assert.doesNotThrow(() => new Script(scripts[0][1], { filename: 'index.html' }));

  const directory = mkdtempSync(join(tmpdir(), 'welcome-entry-'));
  try {
    mkdirSync(join(directory, 'tests'));
    copyFileSync(join(root, entry), join(directory, entry));
    writeFileSync(join(directory, 'index.html'), mutated);
    const { status, output } = runEntry(directory, tapFlags);
    assertStructurePassed(output);
    assert.equal(status, 1, `变异「${name}」必须被实际入口检出\n${output}`);
    assertBusinessFailure(output, name === '标题禁止写入 innerHTML');
    const failures = output.split('\n').filter((line) => /^\s*not ok \d+ - /.test(line));
    t.diagnostic(failures.map((line) => line.trim()).join(' | '));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

test('默认入口执行原结构检查和欢迎页姓名行为回归', { timeout: 110_000 }, async (t) => {
  t.diagnostic(`${process.execPath} ${process.version} (${process.platform}/${process.arch})`);
  assert.equal(process.versions.node.split('.')[0], '24');

  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const normal = runEntry(root);
  t.diagnostic(`node --test ${entry} 退出 ${normal.status}\n${normal.output}`);
  assert.equal(normal.status, 0, normal.output);
  const details = runEntry(root, tapFlags);
  t.diagnostic(`node --test ${tapFlags.join(' ')} ${entry} 退出 ${details.status}\n${details.output}`);
  assert.equal(details.status, 0, details.output);
  assertStructurePassed(details.output);
  const executed = Number(details.output.match(/^# pass (\d+)$/m)?.[1]);
  assert.ok(executed > 1, `默认入口缺少姓名行为回归，实际仅通过 ${executed} 项\n${details.output}`);

  for (const mutation of mutations) {
    await t.test(mutation[0], (child) => verifyMutation(html, mutation, child));
  }
});
