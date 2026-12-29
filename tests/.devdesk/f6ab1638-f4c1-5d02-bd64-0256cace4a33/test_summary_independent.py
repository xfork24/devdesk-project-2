"""Task f6ab1638-f4c1-5d02-bd64-0256cace4a33 的独立行为测试（python_unittest）。

覆盖已冻结验收条目（PRD AC-1 ~ AC-6 及设计补充）：
- AC-1/2/3：文案字符串精确相等（连接符 U+2013「–」、全角逗号「，」、数字两侧半角空格）
- AC-4：total=0 返回「没有记录」
- AC-5：页码越界抛 ValueError
- AC-6：9 组非法参数逐组合独立 assertRaises(ValueError)，不合并省略
- 补充（设计「方案取舍」冻结决策）：bool 入参按非法拒绝

导入路径固定 from paging.summary import summary；仅用标准库，无第三方依赖。
"""

import os
import sys
import unittest

# 仓库根目录引导：保证无论以何种 CWD/入口运行本目录，paging 包均可导入。
_HERE = os.path.dirname(os.path.abspath(__file__))
_REPO_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(_HERE)))
if _REPO_ROOT not in sys.path:
    sys.path.insert(0, _REPO_ROOT)

from paging.summary import summary


class SummaryTextTests(unittest.TestCase):
    """AC-1 ~ AC-4：文案按字符精确相等。"""

    def test_ac1_middle_full_page(self):
        # AC-1（用户原始示例一）：45 条、第 2 页、每页 20 条。
        self.assertEqual(summary(45, 2, 20), "第 21–40 条，共 45 条")

    def test_ac2_last_partial_page(self):
        # AC-2（用户原始示例二）：末页不满页，b 截断至 total。
        self.assertEqual(summary(45, 3, 20), "第 41–45 条，共 45 条")

    def test_ac3_first_page_boundary(self):
        # AC-3（规则推导的首页边界）：a=(page-1)*size+1=1，b=min(page*size,total)=20。
        self.assertEqual(summary(45, 1, 20), "第 1–20 条，共 45 条")

    def test_ac4_total_zero_returns_no_records(self):
        # AC-4：total=0 不视为非法参数，返回固定文案（PRD 假设 A1/Q1 默认口径）。
        self.assertEqual(summary(0, 1, 20), "没有记录")


class SummaryPageRangeTests(unittest.TestCase):
    """AC-5：页码越界。"""

    def test_ac5_page_beyond_last_raises_valueerror(self):
        # total=45、size=20 时 max_page=3，page=4 越界必须抛 ValueError。
        with self.assertRaises(ValueError):
            summary(45, 4, 20)


class SummaryInvalidArgumentsTests(unittest.TestCase):
    """AC-6：非法参数逐组合独立断言（不得合并或省略）。"""

    def test_ac6_page_zero(self):
        with self.assertRaises(ValueError):
            summary(45, 0, 20)

    def test_ac6_page_negative(self):
        with self.assertRaises(ValueError):
            summary(45, -1, 20)

    def test_ac6_page_not_integer_float(self):
        with self.assertRaises(ValueError):
            summary(45, 2.5, 20)

    def test_ac6_size_zero(self):
        with self.assertRaises(ValueError):
            summary(45, 2, 0)

    def test_ac6_size_negative(self):
        with self.assertRaises(ValueError):
            summary(45, 2, -5)

    def test_ac6_size_not_integer_float(self):
        with self.assertRaises(ValueError):
            summary(45, 2, 1.5)

    def test_ac6_total_negative(self):
        with self.assertRaises(ValueError):
            summary(-1, 1, 20)

    def test_ac6_total_not_integer_float(self):
        with self.assertRaises(ValueError):
            summary(45.0, 2, 20)

    def test_ac6_total_not_integer_string(self):
        with self.assertRaises(ValueError):
            summary("45", 2, 20)

    def test_supplement_bool_is_rejected(self):
        # 设计「方案取舍」冻结决策：bool 是 int 子类但语义非计数，判为非法。
        with self.assertRaises(ValueError):
            summary(True, 1, 20)


if __name__ == "__main__":
    unittest.main()
