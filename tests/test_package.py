import unittest

import paging


class Package(unittest.TestCase):
    def test_it_can_be_imported(self):
        self.assertEqual(paging.__name__, "paging")
