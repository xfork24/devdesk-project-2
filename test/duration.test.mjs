// parseDuration 回归测试（仓库常规测试目录，由 npm test / node --test 自动发现）
// 覆盖用户要求的每一种情况：合法示例、完整组合，以及空文本、未知单位、次序颠倒、重复单位、小数。
import assert from "node:assert/strict";
import test from "node:test";
import { parseDuration } from "../src/duration.mjs";

test("合法示例返回精确秒数（1h30m→5400、45m→2700、90s→90、2h→7200）", () => {
  assert.equal(parseDuration("1h30m"), 5400);
  assert.equal(parseDuration("45m"), 2700);
  assert.equal(parseDuration("90s"), 90);
  assert.equal(parseDuration("2h"), 7200);
});

test("完整组合 1h30m45s 返回 5445", () => {
  assert.equal(parseDuration("1h30m45s"), 5445);
});

test("空文本抛 RangeError", () => {
  assert.throws(() => parseDuration(""), RangeError);
});

test("未知单位抛 RangeError", () => {
  assert.throws(() => parseDuration("1d"), RangeError);
});

test("次序颠倒抛 RangeError", () => {
  assert.throws(() => parseDuration("30m1h"), RangeError);
});

test("重复单位抛 RangeError", () => {
  assert.throws(() => parseDuration("10m20m"), RangeError);
});

test("小数抛 RangeError", () => {
  assert.throws(() => parseDuration("1.5h"), RangeError);
});
