import assert from "node:assert/strict";
import test from "node:test";
import { toHours } from "../src/hours.mjs";

test("90 分钟是 1.50 工时", () => assert.equal(toHours(90), "1.50"));
test("0 分钟是 0.00 工时", () => assert.equal(toHours(0), "0.00"));
test("非数字被拒绝", () => assert.throws(() => toHours("90"), /请输入数字/));
