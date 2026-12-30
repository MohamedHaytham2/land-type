"""Checks for the Field page."""
import json
import unittest

import app as field


class FieldTests(unittest.TestCase):
    def test_columns_and_classes(self):
        self.assertEqual(len(field.COLUMNS), 36)
        self.assertEqual(len(field.NAMES), 6)

    def test_scores_cover_every_class_and_sum_to_a_hundred(self):
        bands = field.SAMPLES[0]["bands"]
        rows = field.scores(bands)
        self.assertEqual(len(rows), 6)
        self.assertAlmostEqual(sum(r["p"] for r in rows), 100.0, delta=0.4)

    def test_scores_are_sorted(self):
        rows = field.scores(field.SAMPLES[3]["bands"])
        self.assertEqual(rows, sorted(rows, key=lambda r: -r["p"]))

    def test_samples_carry_a_real_label(self):
        self.assertGreaterEqual(len(field.SAMPLES), 24)
        for s in field.SAMPLES:
            self.assertEqual(len(s["bands"]), 36)
            self.assertIn(s["truth"], field.NAMES.values())

    def test_results_file_matches_the_model(self):
        results = json.loads((field.ROOT / "results.json").read_text())
        self.assertGreater(results["accuracy"], 80.0)
        self.assertEqual(results["test_rows"], 2000)
        self.assertEqual(results["features"], 36)

    def test_a_known_pixel_is_named_correctly(self):
        hits = 0
        for s in field.SAMPLES:
            if field.scores(s["bands"])[0]["name"] == s["truth"]:
                hits += 1
        self.assertGreaterEqual(hits, int(0.75 * len(field.SAMPLES)))

    def test_server_has_both_routes(self):
        self.assertTrue(hasattr(field.Field, "do_GET"))
        self.assertTrue(hasattr(field.Field, "do_POST"))


if __name__ == "__main__":
    unittest.main()
