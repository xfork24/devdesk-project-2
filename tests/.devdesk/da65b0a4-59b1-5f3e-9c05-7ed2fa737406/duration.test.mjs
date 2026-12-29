// 独立行为测试（Task da65b0a4-59b1-5f3e-9c05-7ed2fa737406）
// 对应 PRD AC-1～AC-9（冻结独立运行器 node_test；仅用 Node 内置模块，零第三方依赖）。
// 说明：采用命名空间导入 src/duration.mjs —— Red 阶段平台预置空接口、命名导出缺失时，
// 不会触发模块装载错误，所有缺失功能一律表现为本文件内的业务断言失败（有效 Red）。
import { test } from "node:test";
import assert from "node:assert/strict";
import * as duration from "../../../src/duration.mjs";

// 每条用例先以业务断言确认「命名导出 parseDuration 为函数」这一预期功能，
// 再调用被测函数；导出缺失时该断言失败（而非 TypeError 逃逸）。
function expectParseDuration() {
  assert.equal(
    typeof duration.parseDuration,
    "function",
    "src/duration.mjs 应以命名导出提供 parseDuration(text) 函数",
  );
  return duration.parseDuration;
}

test("AC-1 四个合法示例分别返回精确秒数", () => {
  const parseDuration = expectParseDuration();
  assert.equal(parseDuration("1h30m"), 5400);
  assert.equal(parseDuration("45m"), 2700);
  assert.equal(parseDuration("90s"), 90);
  assert.equal(parseDuration("2h"), 7200);
});

test("AC-2 完整组合 1h30m45s 返回 5445", () => {
  const parseDuration = expectParseDuration();
  assert.equal(parseDuration("1h30m45s"), 5445);
});

test("AC-3 空文本抛 RangeError", () => {
  const parseDuration = expectParseDuration();
  assert.throws(() => parseDuration(""), RangeError);
});

test("AC-4 未知单位抛 RangeError", () => {
  const parseDuration = expectParseDuration();
  assert.throws(() => parseDuration("1d"), RangeError);
});

test("AC-5 次序颠倒抛 RangeError", () => {
  const parseDuration = expectParseDuration();
  assert.throws(() => parseDuration("30m1h"), RangeError);
});

test("AC-6 重复单位抛 RangeError", () => {
  const parseDuration = expectParseDuration();
  assert.throws(() => parseDuration("10m20m"), RangeError);
});

test("AC-7 小数抛 RangeError", () => {
  const parseDuration = expectParseDuration();
  assert.throws(() => parseDuration("1.5h"), RangeError);
});

test("AC-9 ESM 命名导出形态可导入且为函数", () => {
  // 命名空间访问 parseDuration 属性成立即证明其为命名导出（而非 default 导出）。
  assert.equal(typeof duration.parseDuration, "function");
});

test("PRD 默认口径边缘：零值段/前导零合法，纯空白/仅单位无数字非法", () => {
  const parseDuration = expectParseDuration();
  assert.equal(parseDuration("0h30m"), 1800);
  assert.equal(parseDuration("007m"), 420); // 前导零按十进制数值处理：7 分钟 = 420 秒（返回值恒为秒）
  assert.throws(() => parseDuration(" "), RangeError);
  assert.throws(() => parseDuration("h"), RangeError);
});
