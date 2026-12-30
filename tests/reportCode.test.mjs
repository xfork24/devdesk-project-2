import assert from "node:assert/strict";
import test from "node:test";
import { reportCode } from "../src/reportCode.mjs";

// AC-1～AC-4 正例：逐字符断言规范值
test("AC-1 序号 1 左补零为 001", () =>
  assert.equal(reportCode("2025-01-07", 1), "20250107-001"));
test("AC-2 序号 42 补零为 042", () =>
  assert.equal(reportCode("2025-01-07", 42), "20250107-042"));
test("AC-3 序号 999 恰好 3 位原样展示", () =>
  assert.equal(reportCode("2025-01-07", 999), "20250107-999"));
test("AC-4 序号 1000 超位不截断", () => {
  assert.equal(reportCode("2025-01-07", 1000), "20250107-1000");
  assert.notEqual(reportCode("2025-01-07", 1000), "20250107-000");
});

// AC-5 禁止变体反向断言
test("AC-5 禁止日期带连字符", () =>
  assert.notEqual(reportCode("2025-01-07", 1), "2025-01-07-001"));
test("AC-5 禁止斜杠分隔", () =>
  assert.notEqual(reportCode("2025-01-07", 1), "20250107/001"));
test("AC-5 禁止无分隔", () =>
  assert.notEqual(reportCode("2025-01-07", 1), "20250107001"));
test("AC-5 禁止不补零", () =>
  assert.notEqual(reportCode("2025-01-07", 1), "20250107-1"));
test("AC-5 禁止超位截断", () =>
  assert.notEqual(reportCode("2025-01-07", 1000), "20250107-000"));

// AC-6 纯函数确定性
test("AC-6 同入参两次调用结果相同", () => {
  const a = reportCode("2025-01-07", 42);
  const b = reportCode("2025-01-07", 42);
  assert.equal(a, b);
  assert.equal(a, "20250107-042");
});
