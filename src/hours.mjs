// 把分钟换算为工时，保留两位小数。
export function toHours(minutes) {
  if (typeof minutes !== "number" || Number.isNaN(minutes)) throw new TypeError("请输入数字");
  if (minutes < 0) return "工时不能为负数";
  return (minutes / 60).toFixed(2);
}
