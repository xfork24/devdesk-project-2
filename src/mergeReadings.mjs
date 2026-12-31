const fields = ["厂区", "设备编号", "时间戳", "压力", "温度", "运行小时"];
const maxInstant = 8_640_000_000_000_000;
const minute = 60_000;
const day = 24 * 60 * minute;
const offsetProbeDistance = 2 * day;
const shanghai = new Intl.DateTimeFormat("en", {
  timeZone: "Asia/Shanghai",
  calendar: "gregory",
  numberingSystem: "latn",
  era: "short",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZoneName: "longOffset",
});
const isoTimestamp = /^(?<year>\d{4}|[+-]\d{6})-(?<month>\d{2})-(?<date>\d{2})(?:T(?<hour>\d{2}):(?<minute>\d{2})(?::(?<second>\d{2})(?:\.(?<fraction>\d+))?)?(?<offset>Z|[+-]\d{2}:?\d{2})?)?$/i;

function isBlank(value) {
  return value == null || (typeof value === "string" && value.trim() === "");
}

function ownField(record, field) {
  if (Object.prototype.propertyIsEnumerable.call(record, field)) return record[field];
}

function shanghaiParts(instant) {
  return Object.fromEntries(shanghai.formatToParts(instant).map(({ type, value }) => [type, value]));
}

function shanghaiOffset(instant) {
  const { timeZoneName } = shanghaiParts(instant);
  if (timeZoneName === "GMT") return 0;
  // longOffset 在历史时区含秒数时一并返回，例如 GMT+08:05:43。
  const [hours, minutes, seconds = 0] = timeZoneName.slice(4).split(":").map(Number);
  const milliseconds = (hours * 60 + minutes) * minute + seconds * 1000;
  return timeZoneName[3] === "-" ? -milliseconds : milliseconds;
}

function shanghaiInstant(wallTime, dateOnly) {
  const probes = [wallTime - offsetProbeDistance, wallTime, wallTime + offsetProbeDistance];
  const offsets = new Set(probes.map((probe) => (
    shanghaiOffset(Math.max(-maxInstant, Math.min(maxInstant, probe)))
  )));
  const candidates = [...offsets]
    .map((offset) => wallTime - offset)
    .filter((instant) => Math.abs(instant) <= maxInstant)
    .sort((a, b) => a - b);
  const exact = candidates.find((instant) => instant + shanghaiOffset(instant) === wallTime);
  if (exact !== undefined || !dateOnly || candidates.length < 2) return exact;

  // 午夜被跳过时，两种偏移推得的候选夹住切换点。纯日期取当日第一个瞬间。
  let first = candidates[0];
  let last = candidates.at(-1);
  while (first < last) {
    const middle = first + Math.floor((last - first) / 2);
    if (middle + shanghaiOffset(middle) < wallTime) first = middle + 1;
    else last = middle;
  }
  const local = first + shanghaiOffset(first);
  if (local >= wallTime && local < wallTime + day) return first;
}

function parseIsoTimestamp(value) {
  const parts = isoTimestamp.exec(value.trim())?.groups;
  if (!parts || parts.year === "-000000") return;
  const year = Number(parts.year);
  const month = Number(parts.month);
  const date = Number(parts.date);
  const hour = Number(parts.hour ?? 0);
  const minutes = Number(parts.minute ?? 0);
  const seconds = Number(parts.second ?? 0);
  const fraction = parts.fraction ?? "";
  const milliseconds = Number(fraction.slice(0, 3).padEnd(3, "0"));
  if (month < 1 || month > 12 || date < 1 || hour > 24 || minutes > 59 || seconds > 59) return;
  // 合法 24:00 在下方累加为次日零点，小数部分必须逐位为零。
  if (hour === 24 && (minutes !== 0 || seconds !== 0 || /[1-9]/.test(fraction))) return;

  // 公历每 400 年重复。先在常规年份校验日期，再加回周期，以免墙上时间在 Date 端点溢出。
  const cycles = Math.floor((year - 2000) / 400);
  const calendarDate = new Date(Date.UTC(year - cycles * 400, month - 1, date));
  if (calendarDate.getUTCMonth() !== month - 1) return;
  const wallTime = calendarDate.getTime() + cycles * 146097 * day
    + (hour * 60 + minutes) * minute + seconds * 1000 + milliseconds;

  const { offset } = parts;
  if (!offset) return shanghaiInstant(wallTime, parts.hour === undefined);
  if (offset.toUpperCase() === "Z") return wallTime;
  const digits = offset.slice(1).replace(":", "");
  const offsetHours = Number(digits.slice(0, 2));
  const offsetMinutes = Number(digits.slice(2));
  if (offsetHours > 23 || offsetMinutes > 59) return;
  const offsetMilliseconds = (offsetHours * 60 + offsetMinutes) * minute;
  return wallTime + (offset[0] === "-" ? offsetMilliseconds : -offsetMilliseconds);
}

function normalizeTimestamp(value) {
  let instant;
  if (typeof value === "string") {
    instant = parseIsoTimestamp(value);
  } else if (typeof value === "number") {
    instant = value;
  } else if (value !== null && typeof value === "object") {
    try {
      instant = Date.prototype.getTime.call(value);
    } catch {
      return;
    }
  }
  if (!Number.isFinite(instant) || Math.abs(instant) > maxInstant) return;
  // 日期取瞬间所在的整数毫秒，避免负小数被截断到下一日。
  const { era, year, month, day } = shanghaiParts(Math.floor(instant));
  return { instant, dateKey: [era, year, month, day].join("/") };
}

function getOrCreateMap(map, key) {
  if (!map.has(key)) map.set(key, new Map());
  return map.get(key);
}

function preferEqualValue(value, previous) {
  if (typeof value === "string") return typeof previous === "string" && value < previous;
  return typeof previous === "string" || (Object.is(previous, -0) && Object.is(value, 0));
}

function maxReading(entries, field) {
  let bestNumber = -Infinity;
  let bestValue = "";
  for (const { record } of entries) {
    const value = ownField(record, field);
    if (typeof value !== "number" && (typeof value !== "string" || isBlank(value))) continue;
    const number = Number(value);
    if (!Number.isFinite(number)) continue;
    if (number > bestNumber || (number === bestNumber && preferEqualValue(value, bestValue))) {
      bestNumber = number;
      bestValue = value;
    }
  }
  return bestValue;
}

function mergeGroup({ plant, device, entries }) {
  let latest = entries[0];
  let pressureInstant = -Infinity;
  let pressure = "";
  const otherFields = new Set();
  for (const entry of entries) {
    if (entry.instant >= latest.instant) latest = entry;
    const value = ownField(entry.record, "压力");
    if (!isBlank(value) && entry.instant >= pressureInstant) {
      pressureInstant = entry.instant;
      pressure = value;
    }
    for (const key of Object.keys(entry.record)) {
      if (!fields.includes(key)) otherFields.add(key);
    }
  }

  const single = entries.length === 1;
  return {
    厂区: single ? latest.rawPlant : plant,
    设备编号: single ? latest.rawDevice : device,
    时间戳: latest.timestamp,
    压力: pressure,
    温度: maxReading(entries, "温度"),
    运行小时: maxReading(entries, "运行小时"),
    // 对象展开将 __proto__ 等键写为普通自有属性。
    ...Object.fromEntries([...otherFields].map((key) => [key, ""])),
  };
}

export function mergeReadings(readings) {
  if (!Array.isArray(readings)) throw new TypeError("请输入读数数组");

  const byPlant = new Map();
  const output = [];
  const pendingGroups = [];
  for (const record of readings) {
    if (record === null || typeof record !== "object" || Array.isArray(record)) {
      output.push(record);
      continue;
    }

    const rawPlant = ownField(record, "厂区");
    const rawDevice = ownField(record, "设备编号");
    const plant = typeof rawPlant === "string" ? rawPlant.trim() : "";
    const device = typeof rawDevice === "string" ? rawDevice.trim() : "";
    const timestamp = ownField(record, "时间戳");
    const time = plant && device && normalizeTimestamp(timestamp);
    if (!time) {
      output.push(record);
      continue;
    }

    const byDevice = getOrCreateMap(byPlant, plant);
    const byDate = getOrCreateMap(byDevice, device);
    let group = byDate.get(time.dateKey);
    if (!group) {
      group = { plant, device, entries: [], position: output.length };
      byDate.set(time.dateKey, group);
      pendingGroups.push(group);
      output.push(undefined);
    }
    group.entries.push({ record, rawPlant, rawDevice, timestamp, instant: time.instant });
  }

  for (const group of pendingGroups) output[group.position] = mergeGroup(group);
  return output;
}
