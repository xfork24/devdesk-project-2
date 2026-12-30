// 生成设备点检日报编号：`YYYYMMDD-NNN`。
// date 为 ISO 日期文本 "YYYY-MM-DD"（如 "2025-01-07"）；sequence 为当天序号（≥ 1 的整数）。
// 序号不足 3 位左侧补零，超过 3 位按实际位数完整展示，绝不截断。纯函数，无副作用。
export function reportCode(date, sequence) {
  const yyyymmdd = date.replaceAll("-", "");
  const seq = String(sequence).padStart(3, "0");
  return `${yyyymmdd}-${seq}`;
}
