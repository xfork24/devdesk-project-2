import test from "node:test";
import { execFileSync } from "node:child_process";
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
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 温度: "31.5" }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T11:00", 温度: 30 }),
  ]);
  assert.equal(out[0].温度, "31.5");
});
test("AC-5 运行小时取最大值", () => {
  const out = mergeReadings([
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 运行小时: 90 }),
    r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T10:00", 运行小时: "100" }),
  ]);
  assert.equal(out[0].运行小时, "100");
});

test("AC-6 PRD 正例保留自有空文本备注和安全属性", () => {
  const first = r({ 厂区: "A区", 设备编号: "P-01", 时间戳: "2024-01-01T09:00", 压力: 1.2, 温度: 30 });
  const other = { ...first, 设备编号: "P-02" };
  const invalid = { ...first, 厂区: "", 备注: "保留" };
  const out = mergeReadings([
    first,
    { ...first, 时间戳: "2024-01-01T10:00", 压力: 1.4, 温度: 28, 运行小时: 100, 备注: "ok", ["__proto__"]: "额外字段" },
    other,
    invalid,
  ]);
  assert.deepEqual(out[0], {
    ...first, 时间戳: "2024-01-01T10:00", 压力: 1.4, 运行小时: 100, 备注: "", ["__proto__"]: "",
  });
  assert.equal(Object.getPrototypeOf(out[0]), Object.prototype);
  assert.equal(Object.hasOwn(out[1], "备注"), false);
  assert.equal(out[2], invalid);
  assert.equal(out[2].备注, "保留");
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
  assert.equal(out[0].温度, "");
  assert.equal(out[0].运行小时, "");
});

// AC-10 单条恒等
test("AC-10 单条输入按值恒等输出（空字段保持空文本）", () => {
  const single = r({ 厂区: " A区 ", 设备编号: " P-01 ", 时间戳: "2024-01-01T09:00",
    压力: null, 温度: "31.5", 运行小时: "100" });
  const out = mergeReadings([single]);
  assert.deepEqual(out, [{ ...single, 压力: "" }]);
});

// AC-11 2 设备 × 2 日期 → 4 条
test("AC-11 2 设备 × 2 日期恰出 4 条，无分组元数据字段", () => {
  const input = [];
  const expected = [];
  for (const dev of ["P-01", "P-02"]) {
    for (const day of ["2024-01-01", "2024-01-02"]) {
      input.push(r({ 厂区: "A区", 设备编号: dev, 时间戳: `${day}T09:00` }));
      const latest = r({ 厂区: "A区", 设备编号: dev, 时间戳: `${day}T10:00`, 压力: expected.length });
      input.push(latest);
      expected.push(latest);
    }
  }
  const out = mergeReadings(input);
  assert.deepEqual(out, expected);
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
  // PRD 原始示例：压力取最后 1.4、温度取最高 30、小时最大 100、备注为空文本
  assert.equal(out1.length, 1);
  assert.equal(out1[0].压力, 1.4);
  assert.equal(out1[0].温度, 30);
  assert.equal(out1[0].运行小时, 100);
  assert.equal(out1[0].备注, "");
});

// 非数组输入抛 TypeError
test("非数组输入抛 TypeError", () => {
  assert.throws(() => mergeReadings("nope"), TypeError);
  assert.throws(() => mergeReadings(null), TypeError);
});

const reading = (时间戳, fields) => r({ 厂区: "A区", 设备编号: "P-01", 时间戳, ...fields });

test("AC-1/AC-11 厂区或设备编号含 NUL 时各自保留读数", () => {
  const first = reading("2024-01-01T09:00", { 厂区: "A\u0000B", 设备编号: "C", 压力: 1 });
  const second = { ...first, 厂区: "A", 设备编号: "B\u0000C", 压力: 2 };
  assert.deepEqual(mergeReadings([first, second]), [first, second]);
});

test("AC-2 纯日期与上海当地时刻同组，并按该日开始排序", () => {
  const later = reading("2024-01-01T10:00", { 压力: 2 });
  const midnight = reading("2024-01-01", { 压力: 1 });
  assert.deepEqual(mergeReadings([later, midnight]), [later]);
});

for (const [endOfDay, nextMidnight] of [
  ["2024-01-01T24:00+08:00", "2024-01-02T00:00+08:00"],
  ["2024-01-01T24:00Z", "2024-01-02T08:00+08:00"],
  ["2024-01-01T24:00", "2024-01-02T00:00+08:00"],
  ["2024-12-31T24:00:00.0000", "2025-01-01T00:00+08:00"],
]) {
  test(`AC-2/AC-12 合法日末 ${endOfDay} 与次日等价时刻同组`, () => {
    const end = reading(endOfDay, { 压力: 1 });
    const next = reading(nextMidnight, { 压力: 2 });
    assert.deepEqual(mergeReadings([end, next]), [next]);
    assert.deepEqual(mergeReadings([next, end]), [end]);
  });
}

test("AC-12 日末表示仅接受合法日期与全零的分、秒和小数", () => {
  const invalid = [
    reading("2024-01-01T24:01+08:00"),
    reading("2024-01-01T24:00:01Z"),
    reading("2024-01-01T24:00:00.0001"),
    reading("2024-02-30T24:00Z"),
  ];
  const valid = reading("2024-01-02T00:00+08:00");
  const out = mergeReadings([...invalid, valid]);
  assert.deepEqual(out, [...invalid, valid]);
  invalid.forEach((record, index) => assert.equal(out[index], record));
});

test("AC-2 1991 上海夏令时与现代 UTC 跨日均按当地日期归组", () => {
  const historical = reading("1991-07-01T16:30:00Z", { 压力: 2 });
  assert.deepEqual(mergeReadings([reading("1991-07-01T15:30:00Z"), historical]), [historical]);
  const modern = reading("2024-01-01T17:00:00Z", { 压力: 3 });
  const previousDay = reading("2024-01-01T23:59");
  assert.deepEqual(mergeReadings([previousDay, reading("2024-01-02"), modern]), [previousDay, modern]);
});

test("AC-2 上海历史墙上时间处理重叠、跳时和秒级偏移", () => {
  const overlap = reading("1991-09-15T01:30", { 压力: 1 });
  const between = reading("1991-09-14T17:00Z", { 压力: 2 });
  const gap = reading("1991-04-14T02:30");
  assert.deepEqual(mergeReadings([overlap, gap, between]), [between, gap]);
  assert.equal(mergeReadings([gap])[0], gap);

  const dateWithSkippedMidnight = reading("1940-06-01", { 压力: 1 });
  const firstMoment = reading("1940-05-31T16:00Z", { 压力: 2 });
  assert.deepEqual(mergeReadings([dateWithSkippedMidnight, firstMoment]), [firstMoment]);

  const historical = reading("1900-01-01T12:00", { 压力: 1 });
  const sameInstant = reading("1900-01-01T03:54:17Z", { 压力: 2 });
  assert.deepEqual(mergeReadings([sameInstant, historical]), [historical]);
  assert.deepEqual(mergeReadings([historical, sameInstant]), [sameInstant]);
});

test("AC-3/AC-14 混合时间格式的完整结果独立于宿主 TZ", () => {
  const input = [
    reading("2024-01-01T10:00+08:00", { 压力: 1.5 }),
    reading("2024-01-01T09:00", { 压力: 1.2 }),
  ];
  const program = `
    import { mergeReadings } from ${JSON.stringify(new URL("../src/mergeReadings.mjs", import.meta.url).href)};
    process.stdout.write(JSON.stringify(mergeReadings(${JSON.stringify(input)})));
  `;
  const results = ["UTC", "Asia/Shanghai"].map((TZ) => JSON.parse(execFileSync(
    process.execPath, ["--input-type=module", "-e", program],
    { env: { ...process.env, TZ }, encoding: "utf8", timeout: 5000 },
  )));
  assert.deepEqual(results, [[input[0]], [input[0]]]);
});

test("AC-3 同瞬间取末条，非空文本压力胜出，空压力只影响自身字段", () => {
  const a = reading("2024-01-01T10:00+08:00", { 压力: 1.2 });
  const b = reading("2024-01-01T02:00Z", { 压力: "高" });
  const c = reading("2024-01-01T11:00", { 压力: " " });
  assert.deepEqual(mergeReadings([a, b, c]), [{ ...c, 压力: "高" }]);
});

test("AC-3 小数毫秒按原精度取最晚压力和时间戳", () => {
  const later = reading(0.75, { 压力: 1.5 });
  const earlier = reading(0.25, { 压力: 1.2 });
  assert.deepEqual(mergeReadings([later, earlier]), [later]);
});

test("AC-11 上海午夜前的负小数毫秒归前一日", () => {
  const beforeMidnight = reading(-28800000.5, { 压力: 1 });
  const midnight = reading(-28800000, { 压力: 2 });
  assert.deepEqual(mergeReadings([beforeMidnight, midnight]), [beforeMidnight, midnight]);
});

test("AC-3 ISO 亚毫秒与带偏移、上海当地和数字时间戳统一排序", () => {
  const later = reading("1970-01-01T00:00:00.000750Z", { 压力: 1.5 });
  for (const timestamp of [
    "1970-01-01T00:00:00.000250Z",
    "1970-01-01T08:00:00.000250+0800",
    "1970-01-01T08:00:00.000250",
    0.25,
  ]) {
    assert.deepEqual(mergeReadings([later, reading(timestamp, { 压力: 1.2 })]), [later], String(timestamp));
  }
});

test("AC-3 ISO 小数位逐位比较，等价数字和 ISO 时间戳取输入末条", () => {
  const later = reading("1970-01-01T00:00:00.0007500000000000000001Z", { 压力: 1.5 });
  const equivalent = reading("1970-01-01T00:00:00.0007500Z", { 压力: 1.2 });
  const numeric = reading(0.75, { 压力: 1.3 });
  assert.deepEqual(mergeReadings([later, equivalent, numeric]), [later]);
  assert.deepEqual(mergeReadings([equivalent, numeric]), [numeric]);
  assert.deepEqual(mergeReadings([numeric, equivalent]), [equivalent]);

  const farNumeric = reading(2000000000000000.25, { 压力: 2 });
  const farEarlier = reading("+065347-06-24T03:33:20.00023Z", { 压力: 1 });
  const farEquivalent = reading("+065347-06-24T03:33:20.00025Z", { 压力: 3 });
  assert.deepEqual(mergeReadings([farNumeric, farEarlier]), [farNumeric]);
  assert.deepEqual(mergeReadings([farNumeric, farEquivalent]), [farEquivalent]);
  assert.deepEqual(mergeReadings([farEquivalent, farNumeric]), [farNumeric]);
});

test("AC-3 纪元前 ISO 小数毫秒与数字时间戳统一排序", () => {
  const later = reading("1969-12-31T23:59:59.999750Z", { 压力: 1.5 });
  const earlier = reading(-0.75, { 压力: 1.2 });
  assert.deepEqual(mergeReadings([later, earlier]), [later]);
  const equivalent = reading(-0.25, { 压力: 1.3 });
  assert.deepEqual(mergeReadings([equivalent, later]), [later]);
  const justBeforeEpoch = reading(-Number.MIN_VALUE, { 压力: 1 });
  const epoch = reading(new Date(0), { 压力: 2 });
  assert.deepEqual(mergeReadings([epoch, justBeforeEpoch]), [epoch]);
});

test("AC-11 ISO 亚毫秒上海午夜前后分组，午夜后按原精度排序", () => {
  const before = reading("1969-12-31T23:59:59.999999999999999999+08:00", { 压力: 1 });
  const after = reading("1970-01-01T00:00:00.000000000000000001", { 压力: 2 });
  const midnight = reading("1969-12-31T16:00:00Z", { 压力: 3 });
  assert.deepEqual(mergeReadings([before, after, midnight]), [before, after]);
});

test("AC-3/AC-12 Date 端点内的 ISO 亚毫秒保留排序精度", () => {
  const upper = reading(8640000000000000, { 压力: 1 });
  const justUnder = reading("+275760-09-13T07:59:59.9999+08:00", { 压力: 2 });
  assert.deepEqual(mergeReadings([upper, justUnder]), [upper]);
  assert.deepEqual(mergeReadings([justUnder, reading(8640000000000000 - 1)]), [justUnder]);

  const lower = reading(-8640000000000000, { 压力: 1 });
  const justOver = reading("-271821-04-20T00:00:00.0001Z", { 压力: 2 });
  assert.deepEqual(mergeReadings([justOver, lower]), [justOver]);
});

test("AC-11/AC-12 超出 Date 端点的 ISO 亚毫秒独立按原引用透传", () => {
  const upper = reading(8640000000000000, { 压力: 1 });
  const lower = reading(-8640000000000000, { 压力: 2 });
  const invalid = [
    "+275760-09-13T00:00:00.0001Z",
    "+275760-09-13T08:00:00.0001+08:00",
    "+275760-09-13T08:00:00.000000000000000001",
    "-271821-04-19T23:59:59.9999Z",
  ].map((timestamp) => reading(timestamp, { 压力: 3 }));
  const out = mergeReadings([upper, ...invalid, lower]);
  assert.deepEqual(out, [upper, ...invalid, lower]);
  invalid.forEach((record, index) => assert.equal(out[index + 1], record));
});

test("AC-7 各读数字段独立跳过空值并保留零", () => {
  const first = reading("2024-01-01T09:00", { 压力: 0, 温度: null, 运行小时: "" });
  const second = reading("2024-01-01T10:00", { 压力: null, 温度: 0, 运行小时: " " });
  const third = reading("2024-01-01T11:00", { 压力: "", 温度: "", 运行小时: 0 });
  const latest = reading("2024-01-01T12:00", { 压力: " ", 温度: " ", 运行小时: null });
  const missing = { 厂区: latest.厂区, 设备编号: latest.设备编号, 时间戳: "2024-01-01T13:00" };
  assert.deepEqual(mergeReadings([first, second, third, latest, missing]), [
    { ...missing, 压力: 0, 温度: 0, 运行小时: 0 },
  ]);
});

test("AC-12 缺失时间戳独立透传，毫秒 0 有效", () => {
  const missing = reading(null);
  const zero = reading(0, { 压力: 2 });
  assert.deepEqual(mergeReadings([missing, zero, reading("1970-01-01T00:00:00Z")]), [
    missing, { ...zero, 时间戳: "1970-01-01T00:00:00Z" },
  ]);
  assert.equal(mergeReadings([missing, zero])[0], missing);
});

test("AC-12 两个 Date 端点可与其他记录同批计算", () => {
  const earliest = reading(-8640000000000000, { 压力: 1 });
  const latest = reading(new Date(8640000000000000), { 压力: 2 });
  const other = reading("2024-01-01");
  const expected = [earliest, other, latest];
  let output;
  assert.doesNotThrow(() => { output = mergeReadings(expected); });
  assert.deepEqual(output, expected);
  for (let index = 0; index < expected.length; index++) {
    assert.notEqual(output[index], expected[index]);
  }
});

test("AC-12 无效年月日、时钟、非记录及缺失设备键按原位置透传", () => {
  const invalid = [
    reading("2024-02-30T01:00+08:00"), reading("2024-01-01T12:60Z"),
    reading("2024-01-01T10:00+25:00"), reading(" "), reading(true),
    reading("2024-01-01", { 设备编号: undefined }),
    reading("2024-01-01", { 厂区: " " }), null, 42, [],
  ];
  const first = reading("2024-01-01T01:00");
  const latest = reading("2024-01-01T10:00");
  const out = mergeReadings([first, ...invalid, latest]);
  assert.deepEqual(out, [latest, ...invalid]);
  invalid.forEach((value, index) => assert.equal(out[index + 1], value));
});

test("AC-13 等值数字与字符串、不同字符串及正负零的原值选择确定", () => {
  for (const [a, b, winner] of [[31, "31", 31], ["31.0", "31", "31"], [-0, 0, 0]]) {
    const first = reading("2024-01-01T09:00", { 温度: a, 运行小时: b });
    const second = reading("2024-01-01T10:00", { 温度: b, 运行小时: a });
    for (const input of [[first, second], [second, first]]) {
      const [out] = mergeReadings(input);
      assert.equal(out.温度, winner);
      assert.equal(out.运行小时, winner);
    }
  }
});
