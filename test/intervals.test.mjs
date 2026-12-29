import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeIntervals } from '../src/intervals.mjs';

test('AC-1: 空数组返回新空数组', () => {
  const out = mergeIntervals([]);
  assert.deepEqual(out, []);
  assert.notEqual(out, undefined);
});

test('AC-2: 单区间内容不变且返回新数组', () => {
  const input = [[1, 3]];
  const out = mergeIntervals(input);
  assert.deepEqual(out, [[1, 3]]);
  assert.notEqual(out, input);
  assert.notEqual(out[0], input[0]);
});

test('AC-3: 乱序输入按起点升序输出', () => {
  assert.deepEqual(mergeIntervals([[3, 5], [1, 2], [2, 4]]), [[1, 5]]);
});

test('AC-4: 重叠区间合并', () => {
  assert.deepEqual(mergeIntervals([[1, 3], [2, 5]]), [[1, 5]]);
});

test('AC-5: 首尾相接区间合并', () => {
  assert.deepEqual(mergeIntervals([[1, 2], [2, 3]]), [[1, 3]]);
});

test('AC-6: 包含关系合并', () => {
  assert.deepEqual(mergeIntervals([[1, 10], [2, 3]]), [[1, 10]]);
});

test('AC-7: 不修改输入且输出元素为新建数组', () => {
  const input = [[3, 5], [1, 2], [2, 4]];
  const snapshot = JSON.parse(JSON.stringify(input));
  const out = mergeIntervals(input);
  assert.deepEqual(input, snapshot);
  for (let i = 0; i < out.length; i++) {
    assert.notEqual(out[i], input[i]);
  }
});

test('AC-8: 元素格式不对抛 TypeError', () => {
  assert.throws(() => mergeIntervals([[1]]), TypeError);
  assert.throws(() => mergeIntervals([[1, 2, 3]]), TypeError);
  assert.throws(() => mergeIntervals([[1, '2']]), TypeError);
  assert.throws(() => mergeIntervals([[NaN, 2]]), TypeError);
  assert.throws(() => mergeIntervals([[1, Infinity]]), TypeError);
  assert.throws(() => mergeIntervals('nope'), TypeError);
});

test('AC-9: start 大于 end 抛 RangeError', () => {
  assert.throws(() => mergeIntervals([[3, 1]]), RangeError);
});
