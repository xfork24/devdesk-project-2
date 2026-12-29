/**
 * 合并区间。
 * @param {unknown} list 期望 Array<[number, number]>
 * @returns {Array<[number, number]>} 按起点升序、已合并的新数组；元素为新建二元数组，不与输入共享引用
 * @throws {TypeError} 顶层非数组；元素非数组或长度≠2；成员非有限数字（含 NaN、±Infinity、字符串、bigint 等）
 * @throws {RangeError} start > end
 */
export function mergeIntervals(list) {
  if (!Array.isArray(list)) {
    throw new TypeError('mergeIntervals: 输入必须是数组');
  }
  const normalized = list.map((item) => {
    if (!Array.isArray(item) || item.length !== 2) {
      throw new TypeError('mergeIntervals: 每个元素必须是恰好两个成员的数组');
    }
    const [start, end] = item;
    if (!Number.isFinite(start) || !Number.isFinite(end)) {
      throw new TypeError('mergeIntervals: start 与 end 必须是有限数字');
    }
    if (start > end) {
      throw new RangeError('mergeIntervals: start 不能大于 end');
    }
    return [start, end];
  });

  normalized.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of normalized) {
    const last = merged[merged.length - 1];
    if (last !== undefined && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }
  return merged;
}
