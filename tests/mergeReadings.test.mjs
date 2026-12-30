import test from "node:test";
import assert from "node:assert/strict";
import { mergeReadings } from "../src/mergeReadings.mjs";

const r = (o) => ({ 厂区: "", 设备编号: "", 时间戳: "", 压力: "", 温度: "", 运行小时: "", ...o });

// AC-9 空列表
test("AC-9 空列表返回空结果，不报错", () => {
  assert.deepEqual(mergeReadings([]), []);
});

// AC-1 同键合并；厂区/设备编号不同不合并；trim；大小写敏感
test("AC-1 同键合并为 1 条，键不同不合并", () => {
  const same = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00" }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00" }),
  ]);
  assert.equal(same.length, 1);
  const diffPlant = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00" }),
    r({ 厂区: "B区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00" }),
  ]);
  assert.equal(diffPlant.length, 2);
  const diffDev = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00" }),
    r({ 厂区: "A区", 设备编号: "P-02", 时间戳: "2024-01-01T10:00" }),
  ]);
  assert.equal(diffDev.length, 2);
  const trimmed = mergeReadings([
    r({ 厂区: " A区 ", 设备编号: " P-01 ", 时间戳: "2024-01-01T09:00" }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00" }),
  ]);
  assert.equal(trimmed.length, 1);
  const cased = mergeReadings([
    r({ 厂区: "a", 设备编号: "p-01", 时间戳: "2024-01-01T09:00" }),
    r({ 厂区: "A", 设备编号: "P-01", 时间戳: "2024-01-01T10:00" }),
  ]);
  assert.equal(cased.length, 2);
});

// AC-2 同日合并；跨零点为 2 条（Asia/Shanghai）
test("AC-2 同日合并、跨零点分两条（Asia/Shanghai 日历日）", () => {
  const sameDay = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T08:00" }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T23:00" }),
  ]);
  assert.equal(sameDay.length, 1);
  const acrossMidnight = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T23:59+08:00" }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-02T00:01+08:00" }),
  ]);
  assert.equal(acrossMidnight.length, 2);
});

// AC-3 乱序时间戳取较晚；并列取输入末条；无时间戳透传
test("AC-3 乱序时间戳取较晚值", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 压力: 1.5 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 1.2 }),
  ]);
  assert.equal(out[0].压力, 1.5);
});
test("AC-3 时间戳并列取输入顺序末条", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 1.2 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 1.4 }),
  ]);
  assert.equal(out[0].压力, 1.4);
});
test("AC-3 无时间戳条目按原样透传，不并组", () => {
  const a = r({ 厂区: "A区", 设备编号: "P-01", 压力: 9.9 });
  const b = r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 1.2 });
  const out = mergeReadings([a, b]);
  assert.equal(out.length, 2);
  assert.equal(out[0], a); // 原对象引用
  assert.deepEqual(out[0], { 厂区: "A区", 设备编号: "P-01", 时间戳: "", 压力: 9.9, 温度: "", 运行小时: "" });
});

// AC-4 / AC-5 最大值
test("AC-4 温度取最高值", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 温度: 28 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 温度: 31.5 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T11:00", 温度: 30 }),
  ]);
  assert.equal(out[0].温度, 31.5);
});
test("AC-5 运行小时取最大值", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 运行小时: 90 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 运行小时: 100 }),
  ]);
  assert.equal(out[0].运行小时, 100);
});

// AC-6 未识别字段不写入输出、不参与比较
test("AC-6 未识别字段（备注）不出现在结果且不参与比较", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 温度: 30, 备注: "ok" }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 温度: 28, 备注: "later" }),
  ]);
  assert.equal(out.length, 1);
  assert.equal(Object.keys(out[0]).length, 6);
  assert.equal(out[0].备注, undefined);
  assert.deepEqual(Object.keys(out[0]).sort(), ["厂区", "设备编号", "压力", "温度", "时间戳", "运行小时"].sort());
});

// AC-7 混合有值/空值
test("AC-7 混合有值/空值，结果从有值条目取值", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: null, 温度: 30, 运行小时: "" }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 压力: 1.4, 温度: null, 运行小时: 100 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T11:00", 压力: "  ", 温度: 29, 运行小时: null }),
  ]);
  assert.equal(out[0].压力, 1.4);
  assert.equal(out[0].温度, 30);
  assert.equal(out[0].运行小时, 100);
});

// AC-8 全空字段为空文本
test("AC-8 某字段全部无值 → 空文本，不报错", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: null }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 压力: "" }),
  ]);
  assert.equal(out[0].压力, "");
});

// AC-10 单条恒等
test("AC-10 单条输入按值恒等输出（空字段保持空文本）", () => {
  const single = r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00" });
  const out = mergeReadings([single]);
  assert.deepEqual(out, [r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00" })]);
});

// AC-11 2 设备 × 2 日期 → 4 条
test("AC-11 2 设备 × 2 日期恰出 4 条，无分组元数据字段", () => {
  const input = [];
  for (const dev of ["P-01", "P-02"]) {
    for (const day of ["2024-01-01", "2024-01-02"]) {
      input.push(r({ 厂区: "A区", 设备编号: dev, 时间戳: `${day}T09:00` }));
      input.push(r({ 厂区: "A区", 设备编号: dev, 时间戳: `${day}T10:00` }));
    }
  }
  const out = mergeReadings(input);
  assert.equal(out.length, 4);
  for (const item of out) assert.equal(Object.keys(item).length, 6);
});

// AC-12 缺厂区条目不并组、原样保留
test("AC-12 缺厂区条目不并组且原样保留", () => {
  const missing = { 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 2.0 };
  const normal = r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 1.2 });
  const out = mergeReadings([missing, normal]);
  assert.equal(out.length, 2);
  assert.equal(out[0], missing); // 原对象引用、逐字段原值
  assert.equal(out[0].厂区, undefined);
});

// AC-13 并列最大值唯一确定
test("AC-13 温度/运行小时并列最大值唯一确定", () => {
  const first = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 温度: 31, 运行小时: 100 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 温度: 31, 运行小时: 100 }),
  ]);
  const second = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 温度: 31, 运行小时: 100 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 温度: 31, 运行小时: 100 }),
  ]);
  assert.deepEqual(first, second);
  assert.equal(first[0].温度, 31);
  assert.equal(first[0].运行小时, 100);
});

// AC-14 纯函数
test("AC-14 不修改输入且重复调用结果一致", () => {
  const input = [
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 1.2, 温度: 30 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 压力: 1.4, 温度: 28, 运行小时: 100, 备注: "ok" }),
  ];
  const snapshot = JSON.parse(JSON.stringify(input));
  const out1 = mergeReadings(input);
  const out2 = mergeReadings(input);
  assert.deepEqual(input, snapshot);
  assert.deepEqual(out1, out2);
  // PRD 原始示例：压力取最后 1.4、温度取最高 30、小时最大 100、备注排除
  assert.equal(out1.length, 1);
  assert.equal(out1[0].压力, 1.4);
  assert.equal(out1[0].温度, 30);
  assert.equal(out1[0].运行小时, 100);
  assert.equal(out1[0].备注, undefined);
});

// 非数组输入抛 TypeError
test("非数组输入抛 TypeError", () => {
  assert.throws(() => mergeReadings("nope"), TypeError);
  assert.throws(() => mergeReadings(null), TypeError);
});
