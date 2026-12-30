"""The past must not change when the warehouse moves on: that is what a career is built on."""
import sqlite3
import tempfile
import unittest
from pathlib import Path

import sys
sys.path.insert(0, str(Path(__file__).parent.parent))
from warehouse import Config, generate  # noqa: E402
from warehouse.audit import audit  # noqa: E402

SIZE = dict(aisles=6, bins_per_aisle=60, levels=4, skus=200, clients=4, orders_per_day=80, start_date="2026-08-03", horizon=730)


def make(folder, days, seed=42):
    path = Path(folder) / f"{seed}-{days}.sqlite3"
    generate(Config.from_dict({**SIZE, "days": days, "seed": seed}), path)
    return path


class Time(unittest.TestCase):
    def test_the_past_stays_the_same(self):
        with tempfile.TemporaryDirectory() as folder:
            early, late = (sqlite3.connect(make(folder, d)) for d in (30, 59))
            for table, column in (("transactions", "transaction_at"), ("shifts", "shift_date"), ("shipments", "actual_departure"), ("daily_stock", "snapshot_date")):
                sql = f"SELECT * FROM {table} WHERE {column} < '2026-09-01' ORDER BY 1"
                self.assertEqual(early.execute(sql).fetchall(), late.execute(sql).fetchall(), table)
            for table in ("clients", "customers", "suppliers", "carriers"):
                sql = f"SELECT * FROM {table} ORDER BY 1"
                self.assertEqual(early.execute(sql).fetchall(), late.execute(sql).fetchall(), table)
            # an order can move on, but it keeps its number, its customer and its lines
            sql = "SELECT order_id, order_number, client_id, customer_id, created_at, ship_by, carrier_id FROM orders WHERE created_at < '2026-09-01' ORDER BY 1"
            self.assertEqual(early.execute(sql).fetchall(), late.execute(sql).fetchall())
            sql = "SELECT * FROM orders WHERE order_status = 'SHIPPED' AND shipped_at < '2026-09-01' ORDER BY 1"
            self.assertEqual(early.execute(sql).fetchall(), late.execute(sql).fetchall())
            early.close(), late.close()

    def test_nobody_knows_the_future(self):
        with tempfile.TemporaryDirectory() as folder:
            for seed in (1, 42):
                con = sqlite3.connect(make(folder, 30, seed))
                self.assertEqual(con.execute("SELECT COUNT(*) FROM users WHERE hired_on > '2026-09-01' OR left_on > '2026-09-01'").fetchone()[0], 0)
                con.close()

    def test_the_data_adds_up(self):
        with tempfile.TemporaryDirectory() as folder:
            for days in (30, 59):
                self.assertEqual([c for c in audit(make(folder, days)) if c[1]], [])


if __name__ == "__main__":
    unittest.main()
