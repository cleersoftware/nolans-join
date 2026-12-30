"""Every question in the story must have one clear answer, in every branch a player can be hired at."""
import json
import os
import re
import sqlite3
import tempfile
import unittest
from pathlib import Path

import sys
sys.path.insert(0, str(Path(__file__).parent.parent))
from warehouse import Config, generate  # noqa: E402
from warehouse.audit import audit  # noqa: E402
from warehouse.story import BRANCHES, HIDDEN, add_cases, add_people, limit_access, only_reading, settings  # noqa: E402

STORIES = [json.loads(p.read_text()) for p in sorted((Path(__file__).parent.parent / "public/story").glob("month*.json"))]


ONLY = [int(m) for m in os.environ.get("MONTHS", "").split(",") if m]     # MONTHS=5,6 checks only those


def work(con, sql):
    """How hard SQLite has to work for a query, counted the way the game does it."""
    steps = []
    con.set_progress_handler(lambda: steps.append(1), 20000)
    con.execute(sql).fetchall()
    con.set_progress_handler(None, 0)
    return len(steps)


class Story(unittest.TestCase):
    def check_branch(self, branch):
        """Every question of every month, in one branch."""
        name = BRANCHES[branch][0]
        with tempfile.TemporaryDirectory() as folder:
            told = {}                                        # the facts of a month stay the same however far the career has moved on
            for story in STORIES:
                if ONLY and story["month"] not in ONLY:
                    continue
                cons = {}
                for snap, days in enumerate(story["days"], 1):
                    path = Path(folder) / f"{branch}-{days}.sqlite3"
                    generate(Config.from_dict(settings(branch, days)), path)
                    before = self.stock_gap(path)
                    add_people(path, "Alex Peeters")
                    for month, facts in add_cases(path).items():
                        known = told.setdefault(month, dict(facts))
                        self.assertEqual({**facts, **known}, {**known, **facts})
                        known.update(facts)
                    wrong = [c[0] for c in audit(path) if c[1]]                  # the planted stock adds up as well
                    noor = story["month"] == 17 and days == story["days"][0]     # except on the one morning when a WHERE was missing
                    self.assertEqual(wrong, ["inventory equals the replayed log"] if noor else [])
                    (self.assertNotEqual if noor else self.assertEqual)(self.stock_gap(path), before)
                    cons[snap] = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
                    limited = bool(story.get("limited")) and snap == 1
                    if limited:
                        limit_access(cons[snap])
                    cons[snap].set_authorizer(only_reading(limited))
                if story.get("limited"):
                    self.check_the_hidden_client(cons)
                self.check_a_month(name, story, cons, told[str(story["month"])])
                for con in cons.values():
                    con.close()

    def check_a_month(self, name, story, cons, facts):
        def fill(text):
            return re.sub(r"\{(\w+)\}", lambda m: "you" if m[1] == "name" else str(facts[m[1]]), text)

        def one(con, sql):
            rows = con.execute(fill(sql)).fetchall()
            self.assertEqual(len(rows), 1)
            return rows[0][0]

        def values(put):                                         # what somebody types into a form. some of it is looked up first
            return {k: str(one(con, v["sql"])) if isinstance(v, dict) else fill(v) for k, v in put.items()}

        for item in story["items"]:
            con, seen = cons[item.get("snapshot", 1)], []
            if item.get("python"):
                compile(item["starter"], item["id"], "exec")
            else:
                first = values(next((a["tests"][0]["put"] for a in item.get("asks", ()) if a["kind"] == "tool"), {}))
                self.assertTrue(con.execute(fill(item.get("starter", "SELECT 1")), first).fetchall(), item["id"])
            if "check" in item:                                  # the yes or no that the story counts on
                self.assertEqual(bool(one(con, item["check"]["sql"])), item["check"]["is"], item["id"])
            for ask in item.get("asks", ()):
                with self.subTest(branch=name, ask=ask["id"]):
                    self.assertEqual(len(ask["hints"]), 3)
                    if ask["kind"] == "view":
                        cur = con.execute(ask["sql"])
                        self.assertLessEqual(set(ask["columns"]), {d[0] for d in cur.description})
                        for c in ask["checks"]:                  # the questions, asked to the view as if it were a table
                            asked = one(con, c["sql"].replace(ask["view"], f"({ask['sql'].rstrip(';')})"))
                            self.assertAlmostEqual(asked, one(con, c["want"]), delta=.02)
                            self.assertTrue(asked)
                        continue
                    if ask["kind"] == "alarm":                   # it rings when it is set, or nobody could tell that it works
                        self.assertTrue(1 <= len(con.execute(ask["sql"]).fetchall()) <= 5)
                        continue
                    if "only" in ask:                            # exactly these columns, by name
                        self.assertEqual([d[0] for d in con.execute(ask["sql"], values(ask["tests"][0]["put"])).description], ask["only"])
                    if ask["kind"] == "tool":                    # the example tool gets every case right that Dexter tries
                        for case in ask["tests"]:
                            cells = [c for r in con.execute(ask["sql"], values(case["put"])).fetchall() for c in r]
                            said = (" ".join(map(str, cells)) or ask.get("none", "")).lower()     # what the form says if nothing is found
                            if "sql" in case:
                                right = one(con, fill(case["sql"]))
                                self.assertTrue(right and any(isinstance(c, (int, float)) and abs(c - right) < .006 for c in cells), (case, said, right))
                            elif "want" in case:
                                self.assertTrue(any(w in said for w in case["want"]), (case, said))
                            self.assertFalse(any(w in said for w in case.get("not", ())), (case, said))
                        continue
                    if ask["kind"] == "choice":                  # the log must really say yes or no
                        if "check" in ask:
                            self.assertEqual(bool(one(con, fill(ask["check"]["sql"]))), ask["check"]["is"])
                        self.assertTrue(all(bool(o.get("right")) != bool(o.get("no")) for o in ask["options"]))
                        if "..." not in ask["hints"][2]:
                            con.execute(fill(ask["hints"][2])).fetchall()
                        continue
                    if "fast" in ask:                            # the starter is really too slow, and the answer really isn't
                        self.assertGreater(work(con, item["starter"]), 1.5 * ask["fast"])
                        self.assertLess(work(con, ask["sql"]), ask["fast"])
                    if ask["kind"] == "board":                   # a chart needs a label and a number, or one number
                        rows = con.execute(fill(ask["sql"])).fetchall()
                        self.assertTrue(rows and isinstance(rows[0][-1], (int, float)))
                        self.assertEqual(len(rows) == 1, ask["chart"] == "number")
                        continue
                    if ask["kind"] == "result":
                        self.check_a_list(con, ask, con.execute(fill(ask["sql"])).fetchall())
                        continue
                    answer = one(con, ask["sql"])
                    self.assertTrue(answer, "the answer is empty or zero")
                    if ask["id"] == "o-s3":
                        self.assertTrue(95.5 < answer < 100, answer)     # the real number has to be better than the made-up one
                    for trap in ask.get("traps", ()):
                        if not trap.get("may_match"):            # the dearest item to buy can also be the dearest to sell
                            self.assertNotEqual(one(con, trap["sql"]), answer, trap["say"])
                    seen.append(answer)
            if item["id"] in ("truck", "blocked"):               # each step must really narrow it down
                self.assertEqual(seen, sorted(set(seen), reverse=True), name)

    def stock_gap(self, path):
        con = sqlite3.connect(path)
        rows = con.execute("""SELECT client_id, units - (SELECT SUM(quantity) FROM inventory JOIN items i USING (item_id) WHERE i.client_id = d.client_id),
            locations_used - (SELECT COUNT(DISTINCT location_code) FROM inventory JOIN items i USING (item_id) WHERE i.client_id = d.client_id)
            FROM daily_stock d WHERE snapshot_date = (SELECT MAX(snapshot_date) FROM daily_stock) ORDER BY 1""").fetchall()
        con.close()
        return rows

    def check_a_list(self, con, ask, rows):
        self.assertEqual(len({r[0] for r in rows}), 10)
        self.assertEqual(len(ask["hints"]), 3)
        for trap in ask["traps"]:
            if not trap.get("may_match"):
                self.assertNotEqual(set(rows), set(con.execute(trap["sql"]).fetchall()), trap["say"])
        for other in ask["accept"]:
            con.execute(other).fetchall()

    def check_the_hidden_client(self, cons):
        count = f"SELECT COUNT(*) FROM transactions WHERE client_id = {HIDDEN}"
        self.assertEqual(cons[1].execute(count).fetchone()[0], 0)
        self.assertEqual(cons[1].execute("SELECT COUNT(*) FROM v_transactions WHERE client_name LIKE 'Luma%'").fetchone()[0], 0)
        self.assertGreater(cons[2].execute(count).fetchone()[0], 0)
        for table in ("transactions", "v_transactions"):         # no way around it
            with self.assertRaises(sqlite3.DatabaseError):
                cons[1].execute(f"SELECT COUNT(quantity) FROM main.{table}")
        with self.assertRaises(sqlite3.DatabaseError):
            cons[1].execute("ATTACH ':memory:' AS other")

    def test_conversations_always_end(self):
        for item in (i for story in STORIES for i in story["items"]):
            steps = item.get("steps", {})
            for name, options in steps.items():
                for option in options:
                    self.assertIn(option.get("to", name), [*steps, "asks", "done"])
                self.assertTrue(any(o.get("to", name) != name for o in options), name)
            if any(o.get("to") == "asks" for options in steps.values() for o in options):
                self.assertTrue(item.get("asks"))

    def test_the_story_holds_together(self):
        everything = [i for story in STORIES for i in story["items"]]
        names = [i["id"] for i in everything] + [a["id"] for i in everything for a in i.get("asks", ())]
        self.assertEqual(len(names), len(set(names)), "two things have the same id")
        flags = set(re.findall(r'"flag": "(\w+)"', json.dumps([[i.get("choices"), i.get("steps"), i.get("asks")] for i in everything]))) | {i["flag"] for i in everything if "flag" in i}
        for story in STORIES:
            ids = {i["id"] for i in story["items"]} | {a["id"] for i in story["items"] for a in i.get("asks", ())}
            self.assertEqual(len(story["calendar"]), story["workdays"] + 1)
            self.assertEqual(sum(bool(i.get("crisis")) for i in story["items"]), 1)
            for item in story["items"]:
                self.assertLessEqual({n.removeprefix("read:") for n in item.get("needs", ())}, ids)
                self.assertIn(item.get("helps", item["id"]), ids)
                if "helps" in item:                             # a colleague who takes over has to leave an answer
                    self.assertTrue(next(i for i in story["items"] if i["id"] == item["helps"]).get("taken"))
                self.assertIn(item["from"], story["people"])
                self.assertTrue(item.get("asks") or item.get("choices") or item.get("steps") or item.get("link") or item.get("game") or item.get("pages"))
                versions = [p["v"] for p in item.get("pages", ())]          # a report history goes from new to old
                self.assertEqual(versions, sorted(versions, reverse=True))
                self.assertTrue(all(p["on"] and p["by"] and p["note"] and p["sql"] for p in item.get("pages", ())))
                for rule in [item.get("if", {})] + [p["if"] for p in item["body"] if isinstance(p, dict)]:
                    named = [f for key in ("flag", "not") for f in ([rule[key]] if isinstance(rule.get(key), str) else rule.get(key, []))]
                    self.assertTrue(set(named) <= flags, rule)
                    for key, known in ("home", {"parents", "share", "flat", "house", "tower", "city", "canal", "camper"}), ("ride", {"train", "bike", "old", "lease", "sport"}):
                        self.assertLessEqual(set([rule[key]] if isinstance(rule.get(key), str) else rule.get(key, [])), known)
                    self.assertTrue("choice" not in rule or rule["choice"][0] in names, rule)
                self.assertIsInstance(item["body"][0], (str, dict))
        self.assertNotIn("\u2014", json.dumps(STORIES, ensure_ascii=False))

    def test_the_shop_is_filled_in_well(self):
        """shop.json is made to be changed by hand, so this says exactly what is wrong with a line."""
        root = Path(__file__).resolve().parents[1] / "public"
        shop, ids = json.loads((root / "shop.json").read_text(encoding="utf-8")), []
        for part in ("wallpapers", "things", "homes", "rides", "computers"):
            for x in shop[part].values() if isinstance(shop[part], dict) else shop[part]:
                where = f"{part}: {x.get('name', x)}"
                self.assertTrue(x.get("name"), where + " has no name")
                self.assertGreaterEqual(x.get("price", x.get("cash", -1)), 0, where + " has no price")
                self.assertTrue(part != "wallpapers" or x.get("image"), where + " has no image")
                self.assertTrue("image" not in x or (root / x["image"]).is_file(), f"{where}: there is no file public/{x.get('image')}")
                for key in ("month", "from"):
                    self.assertIn(x.get(key, 1), range(1, 25), f"{where}: {key} has to be 1 to 24")
                ids.append(x.get("id") or x["name"])
        self.assertEqual(len(ids), len(set(ids)), "two things in the shop have the same id")
        for x in shop["moments"]:                                # chats that belong to a home or a ride
            need = x["if"]
            self.assertTrue(need.get("home") in shop["homes"] or need.get("ride") in {*shop["rides"], *(r.get("kind") for r in shop["rides"].values())}, x["id"])
            self.assertTrue(all(o["to"] == "done" and o["reply"] and o.get("thing", "captain") in shop["gifts"] for o in x["steps"]["start"]), x["id"])
            self.assertLessEqual(set(x.get("needs", ())), {y["id"] for y in shop["moments"]})

    def test_the_market_is_filled_in_well(self):
        """market.json is made to be changed by hand as well."""
        market = json.loads((Path(__file__).resolve().parents[1] / "public/market.json").read_text(encoding="utf-8"))
        ids = [c["id"] for c in market["companies"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(market["filler"]), 24)
        self.assertEqual(len(market["reporters"]), 4)
        for c in market["companies"]:
            self.assertTrue(c["name"] and c["about"] and c["price"] > 0 and 0 < c["wild"] < .1, c["id"])
            for e in c["events"]:
                self.assertTrue(0 < e["chance"] < 1 and 1 < e["up"][0] <= e["up"][1] and 0 < e["down"][0] <= e["down"][1] < 1, e["news"])
                self.assertTrue(e["news"] and e["won"] and e["lost"])

    def test_no_two_things_have_the_same_id(self):
        """The packing game once had a clock called bar, just like the bar at the top, and shrank the wrong one."""
        root = Path(__file__).resolve().parents[1] / "public"
        page = set(re.findall(r'id="([\w-]+)"', (root / "index.html").read_text(encoding="utf-8")))
        for script in (root / "js").glob("*.js"):
            self.assertFalse(page & set(re.findall(r'id="([\w-]+)"', script.read_text(encoding="utf-8"))), script.name)

    def test_dexter_never_goes_into_it(self):
        """The ending needs this: he is always polite about Nolan, and never says whose join it was."""
        for story in (s for s in STORIES if s["month"] < 23):         # in July 2028 he says it himself
            for item in (i for i in story["items"] if i["from"] == "dexter"):
                self.assertNotRegex(json.dumps(item).lower(), r"nolan'?s? (join|mistake|fault|bug)|i never asked")

    def test_the_browser_gets_the_latest_simulator(self):
        from tools.make_warehouse import ROOT, bundle
        self.assertEqual((ROOT / "public/warehouse.json").read_text(), bundle(), "run: python3 tools/make_warehouse.py")


for number, (town, _) in enumerate(BRANCHES):                    # one test each, so they can run side by side: -k Antwerp
    setattr(Story, f"test_branch_{town}", lambda self, number=number: self.check_branch(number))


if __name__ == "__main__":
    unittest.main()
