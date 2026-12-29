"""summary(total, page, size) 的单元测试（覆盖 AC-1 ~ AC-6）。"""

import unittest

from paging.summary import summary


class SummaryTextTests(unittest.TestCase):
    def test_ac1_middle_full_page(self):
        self.assertEqual(summary(45, 2, 20), "第 21–40 条，共 45 条")

    def test_ac2_last_partial_page(self):
        self.assertEqual(summary(45, 3, 20), "第 41–45 条，共 45 条")

    def test_ac3_first_page_boundary(self):
        self.assertEqual(summary(45, 1, 20), "第 1–20 条，共 45 条")

    def test_ac4_total_zero_returns_no_records(self):
        self.assertEqual(summary(0, 1, 20), "没有记录")


class SummaryPageRangeTests(unittest.TestCase):
    def test_ac5_page_beyond_last_raises_valueerror(self):
        with self.assertRaises(ValueError):
            summary(45, 4, 20)


class SummaryInvalidArgumentsTests(unittest.TestCase):
    def test_ac6_page_zero(self):
        with self.assertRaises(ValueError):
            summary(45, 0, 20)

    def test_ac6_page_negative(self):
        with self.assertRaises(ValueError):
            summary(45, -1, 20)

    def test_ac6_page_float(self):
        with self.assertRaises(ValueError):
            summary(45, 2.5, 20)

    def test_ac6_size_zero(self):
        with self.assertRaises(ValueError):
            summary(45, 2, 0)

    def test_ac6_size_negative(self):
        with self.assertRaises(ValueError):
            summary(45, 2, -5)

    def test_ac6_size_float(self):
        with self.assertRaises(ValueError):
            summary(45, 2, 1.5)

    def test_ac6_total_negative(self):
        with self.assertRaises(ValueError):
            summary(-1, 1, 20)

    def test_ac6_total_float(self):
        with self.assertRaises(ValueError):
            summary(45.0, 2, 20)

    def test_ac6_total_string(self):
        with self.assertRaises(ValueError):
            summary("45", 2, 20)


class SummaryBoolArgumentsTests(unittest.TestCase):
    def test_bool_rejected(self):
        with self.assertRaises(ValueError):
            summary(True, 1, 20)


if __name__ == "__main__":
    unittest.main()
