// 独立行为测试：bin/redact.sh 日志脱敏命令（Task b286ac89-aecb-5e04-933c-4cfd66dc2943）
// 运行器：node_test（冻结配置）。仅用 Node 内建模块，零安装、零网络。
// 覆盖 AC-1～AC-5（精确 stdout 字节 + 退出码 0）；AC-6 正式回执由项目回归 sh tests/run.sh 承接，
// 本文件另含一条既有行为守卫用例（sh bin/version.sh 仍输出 1.0.0），Red/Green 两阶段均预期通过。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
// 本文件位于 <repoRoot>/tests/.devdesk/<task-uuid>/ 下，仓库根为其上三级。
const repoRoot = path.resolve(here, '..', '..', '..');

const SPAWN_TIMEOUT_MS = 10_000;

// 异步 spawn 并吞掉 stdin 写入的 EPIPE：Red 基线下命令缺席/早退是业务事实，
// 不得让管道写入竞态伪装成测试设施故障；判定统一交给「退出码 + stdout 字节」业务断言。
function runScript(script, input) {
  return new Promise((resolve, reject) => {
    const child = spawn('sh', [script], { cwd: repoRoot });
    const stdoutChunks = [];
    const stderrChunks = [];
    let settled = false;
    const finish = (fn) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        fn();
      }
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      finish(() => reject(new Error(`redact.sh 超过 ${SPAWN_TIMEOUT_MS}ms 未退出，已 SIGKILL`)));
    }, SPAWN_TIMEOUT_MS);
    child.stdin.on('error', () => {});
    child.stdout.on('data', (c) => stdoutChunks.push(c));
    child.stderr.on('data', (c) => stderrChunks.push(c));
    child.on('error', (err) => finish(() => reject(err)));
    child.on('close', (code) =>
      finish(() =>
        resolve({
          status: code,
          stdout: Buffer.concat(stdoutChunks),
          stderr: Buffer.concat(stderrChunks),
        }),
      ),
    );
    child.stdin.end(input);
  });
}

const runRedact = (input) => runScript('bin/redact.sh', input);

async function assertRedacted(label, input, expected) {
  const r = await runRedact(input);
  const expectedBuf = Buffer.from(expected, 'utf8');
  assert.equal(
    r.status,
    0,
    `${label}: 契约要求正常路径退出码 0，实际 ${r.status}；stderr=${JSON.stringify(r.stderr.toString('utf8'))}`,
  );
  assert.ok(
    r.stdout.equals(expectedBuf),
    `${label}: stdout 逐字节不符\n  input    = ${JSON.stringify(input)}\n  expected = ${JSON.stringify(expectedBuf.toString('utf8'))}\n  actual   = ${JSON.stringify(r.stdout.toString('utf8'))}`,
  );
}

test('AC-1 一行一处：行首 token=abc123，值止于行尾', async () => {
  await assertRedacted('AC-1a', 'token=abc123\n', 'token=***\n');
});

test('AC-1 一行一处：行中 req token=abc123 end', async () => {
  await assertRedacted('AC-1b', 'req token=abc123 end\n', 'req token=*** end\n');
});

test('AC-1 一行一处：值止于空白 token=abc def', async () => {
  await assertRedacted('AC-1c', 'token=abc def\n', 'token=*** def\n');
});

test('AC-2 一行多处：a token=x b token=y 全部替换', async () => {
  await assertRedacted('AC-2', 'a token=x b token=y\n', 'a token=*** b token=***\n');
});

test('AC-3 mytoken= 不改动：左定界不满足则原样输出', async () => {
  await assertRedacted('AC-3', 'mytoken=secret\n', 'mytoken=secret\n');
});

test('AC-4 无匹配：输出与输入逐字符相同', async () => {
  const input = 'plain log line one\nsecond ordinary line, nothing to redact\n';
  await assertRedacted('AC-4', input, input);
});

test('AC-5 空输入：空出且退出码 0', async () => {
  await assertRedacted('AC-5', '', '');
});

test('AC-6 守卫：sh bin/version.sh 仍输出 1.0.0（本用例 Red/Green 均预期通过）', async () => {
  const r = await runScript('bin/version.sh', '');
  assert.equal(r.status, 0, `AC-6 守卫: version.sh 退出码应为 0，实际 ${r.status}`);
  // 断言语义与既有 tests/run.sh 的 [ "$(sh bin/version.sh)" = 1.0.0 ] 一致（去除尾部换行）。
  assert.equal(
    r.stdout.toString('utf8').trim(),
    '1.0.0',
    `AC-6 守卫: version.sh 输出应为 1.0.0，实际 ${JSON.stringify(r.stdout.toString('utf8'))}`,
  );
});
