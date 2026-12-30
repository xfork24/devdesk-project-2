// 点检读数合并：同一设备同一天的多条读数合并为一条。
// 纯函数：不修改输入、无副作用、无模块级状态。
const FIELDS = ["厂区", "设备编号", "时间戳", "压力", "温度", "运行小时"];

function isBlank(v) {
  return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
}

function toNumberOrNull(v) {
  if (isBlank(v)) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// Asia/Shanghai 日历日 YYYY-MM-DD：上海自 1991 年起无夏令时，固定 +08:00 偏移精确等价。
function dayOf(ts) {
  let d;
  // 无时区标记的字符串视为上海当地时间，解析时补 +08:00；
  // 其余（带 Z/±hh:mm 偏移、Date、毫秒数）按绝对时刻 +8h 取 UTC 日历日。
  if (typeof ts === "string" && !/(?:Z|[+-]\d{2}:?\d{2})$/i.test(ts.trim())) {
    d = new Date(ts.trim() + "+08:00");
  } else {
    d = new Date(ts);
  }
  if (Number.isNaN(d.getTime())) return null;
  return new Date(d.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

export function mergeReadings(readings) {
  if (!Array.isArray(readings)) throw new TypeError("请输入读数数组");

  const groups = new Map(); // key -> { firstIndex, items }
  const order = []; // 输出槽位：(index, groupKey | null)

  for (let i = 0; i < readings.length; i++) {
    const item = readings[i];
    const plant = typeof item?.厂区 === "string" ? item.厂区.trim() : "";
    const device = typeof item?.设备编号 === "string" ? item.设备编号.trim() : "";
    let groupKey = null;
    if (plant !== "" && device !== "") {
      const day = dayOf(item.时间戳);
      if (day !== null) groupKey = `${plant}\u0000${device}\u0000${day}`;
    }
    if (groupKey === null) {
      order.push([i, null]); // 不并组，原样透传
    } else {
      if (!groups.has(groupKey)) {
        groups.set(groupKey, { firstIndex: i, items: [] });
        order.push([i, groupKey]);
      }
      groups.get(groupKey).items.push(item);
    }
  }

  return order.map(([, groupKey]) => {
    if (groupKey === null) return null;
    const items = groups.get(groupKey).items;

    // 时间戳：组内最晚，并列取输入末条
    let latest = items[0];
    for (const it of items) {
      const a = new Date(it.时间戳).getTime();
      const b = new Date(latest.时间戳).getTime();
      if (a >= b) latest = it;
    }

    // 压力：有值条目中时间戳最晚者，并列取输入末条
    let pressure = "";
    let pressureWinner = null;
    for (const it of items) {
      if (isBlank(it.压力) || toNumberOrNull(it.压力) === null) continue;
      if (
        pressureWinner === null ||
        new Date(it.时间戳).getTime() >= new Date(pressureWinner.时间戳).getTime()
      ) {
        pressureWinner = it;
      }
    }
    if (pressureWinner !== null) pressure = pressureWinner.压力;

    // 温度 / 运行小时：经 Number() 转为有限数字的最大值；并列唯一确定
    const pickMax = (field) => {
      let best = null;
      for (const it of items) {
        const n = toNumberOrNull(it[field]);
        if (n === null) continue;
        if (best === null || n > best) best = n;
      }
      return best === null ? "" : best;
    };

    return {
      厂区: typeof latest.厂区 === "string" ? latest.厂区.trim() : "",
      设备编号: typeof latest.设备编号 === "string" ? latest.设备编号.trim() : "",
      时间戳: latest.时间戳,
      压力: pressure,
      温度: pickMax("温度"),
      运行小时: pickMax("运行小时"),
    };
  }).map((v, i) => v ?? readings[order[i][0]]); // 透传条目保持原对象引用
}
