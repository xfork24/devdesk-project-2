import assert from "node:assert/strict";
import test from "node:test";
import { toHours } from "../src/hours.mjs";

test("90 分钟是 1.50 工时", () => assert.equal(toHours(90), "1.50"));
test("0 分钟是 0.00 工时", () => assert.equal(toHours(0), "0.00"));
test("非数字被拒绝", () => assert.throws(() => toHours("90"), /请输入数字/));
test("-1 分钟返回负数提示", () => assert.equal(toHours(-1), "工时不能为负数"));
test("-60 分钟返回相同负数提示", () => assert.equal(toHours(-60), "工时不能为负数"));
test("90 分钟换算结果保持不变（补充用例）", () => assert.equal(toHours(90), "1.50"));
test("0 分钟换算结果保持不变（补充用例）", () => assert.equal(toHours(0), "0.00"));
