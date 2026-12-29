// parseDuration(text): 解析形如 `1h30m`、`45m`、`90s`、`2h` 的时长文本为总秒数。
// 单位仅限 h、m、s，必须按 h→m→s 次序出现，每个单位至多一次，数字为非负整数。
// 空文本、未知单位、次序颠倒、重复单位、小数（及非字符串输入）统一抛 RangeError。

export function parseDuration(text) {
  if (typeof text !== 'string') {
    throw new RangeError('parseDuration: 输入必须为字符串');
  }
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(text);
  if (match === null || text === '') {
    throw new RangeError(`parseDuration: 非法时长文本 ${JSON.stringify(text)}`);
  }
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2] ?? 0);
  const seconds = Number(match[3] ?? 0);
  return hours * 3600 + minutes * 60 + seconds;
}
