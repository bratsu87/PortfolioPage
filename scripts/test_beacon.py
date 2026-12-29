"""Regression checks for update, size limits, approval and revocation."""
import json
import unittest
from unittest.mock import patch
import publish_beacon as pb
from check_beacon import ROOT


class Releases(unittest.TestCase):
    def setUp(self):
        self.old = {"approved": ["a"*96], "blocked": []}

    def test_release_file(self):
        pb.releases((ROOT / pb.FILE).read_bytes())

    def test_upgrade_then_rollback(self):
        new = pb.next_release(self.old, "b"*96, False)
        self.assertEqual(new["approved"], ["b"*96, "a"*96])
        self.assertEqual(new, pb.next_release(new, "b"*96, False))
        restored = pb.next_release(new, "", True)
        self.assertEqual(restored["approved"], self.old["approved"])
        with self.assertRaises(ValueError):
            pb.next_release(restored, "b"*96, False)

    def test_bad_version(self):
        for bad in ["", "../script", "f"*95, "A"*96]:
            with self.assertRaises(ValueError):
                pb.next_release(self.old, bad, False)

    def test_reject_overlap(self):
        with self.assertRaises(ValueError):
            pb.releases(json.dumps(dict(self.old, blocked=["a"*96])))

    def test_bounded_history(self):
        versions = self.old
        for c in "bcde":
            versions = pb.next_release(versions, c*96, False)
        self.assertEqual(versions["approved"], [c*96 for c in "edc"])
        with self.assertRaises(ValueError):
            pb.next_release(versions, "c"*96, False)


if __name__ == "__main__":
    unittest.main()
