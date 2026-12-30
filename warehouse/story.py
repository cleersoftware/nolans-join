"""The people and small touches the story needs, added on top of a finished warehouse.

Rules: never touch a row that the simulator uses in the logs, and give the same result every month.
"""
import random
import sqlite3
from datetime import date, timedelta

# Branches of the company. Every seed is checked by tests/test_story.py.
BRANCHES = [("Antwerp", 48), ("Beringen", 105), ("Lille", 89), ("Hamburg", 23), ("Gdansk", 92), ("Porto", 176)]
SIZE = dict(aisles=10, bins_per_aisle=40, levels=4, skus=200, clients=4, orders_per_day=80,
            start_date="2026-08-03", horizon=730,
            busy_days={"2026-11-23": 1.4, "2026-11-24": 1.4, "2026-11-25": 1.6, "2026-11-26": 2, "2026-11-27": 3.4, "2026-11-28": 1.6, "2026-11-30": 1.8})
NOLAN = 19
HIDDEN = 4                                                       # Luma Nord Electronics
CAST = [  # id, login, first name, last name, role, hired on. Numbers from 900 are never used by the simulator.
    (900, "pallet", "Pallet", "Cat", "PEST_CONTROL", "2021-04-01"),
    (901, "mokafor", "Marit", "Okafor", "MANAGER", "2016-02-01"),
    (902, "dlindgren", "Dexter", "Lindgren", "ANALYST", "2019-09-02"),
    (903, "bvisser", "Bram", "Visser", "SUPERVISOR", "2008-05-13"),
    (904, "praman", "Priya", "Raman", "FINANCE", "2018-01-08"),
    (905, "sdewit", "Sander", "de Wit", "SALES", "2023-02-01"),
    (906, "nhaddad", "Noor", "Haddad", "INTERN", "2026-09-01"),
]


def settings(branch, days):
    name, seed = BRANCHES[branch % len(BRANCHES)]
    return {**SIZE, "name": f"South-East {name}", "seed": seed, "days": days}



def limit_access(con):
    """On the first day your login can't see Luma Nord's transactions. Nolan closed them off, and nobody asked why.

    The rows are still there. Temporary views with the same names hide them, and the real table refuses to be read directly.
    ATTACH would open a second, writable database, so that is always off.
    """
    view = con.execute("SELECT sql FROM sqlite_master WHERE name = 'v_transactions'").fetchone()[0].split(" AS", 1)[1]
    con.execute(f"CREATE TEMP VIEW transactions AS SELECT * FROM main.transactions WHERE client_id <> {HIDDEN}")
    con.execute(f"CREATE TEMP VIEW v_transactions AS {view}")


def only_reading(limited):
    def allow(action, table, column, database, view):
        if action in (sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH):
            return sqlite3.SQLITE_DENY
        if limited and action == sqlite3.SQLITE_READ and database == "main" and view is None and table in ("transactions", "v_transactions"):
            return sqlite3.SQLITE_DENY
        return sqlite3.SQLITE_OK
    return allow


def add_people(path, player="New Intern"):
    con = sqlite3.connect(path)
    logins = ["nblom", "you"] + [c[1] for c in CAST]              # a warehouse worker may have the same login by chance
    con.execute(f"UPDATE users SET username = username || '2' WHERE username IN ({','.join('?' * len(logins))})", logins)
    con.execute("UPDATE users SET last_name = 'Bloem' WHERE last_name = 'Blom'")     # there is only one Blom in this story
    con.execute("""UPDATE users SET username = 'nblom', first_name = 'Nolan', last_name = 'Blom', email = 'nblom@warehouse.example.com',
                   user_role = 'ANALYST', shift_name = NULL, hired_on = '2024-03-04', left_on = '2026-08-07', is_active = 1
                   WHERE user_id = ?""", (NOLAN,))
    first, _, last = " ".join(player.split()).partition(" ")
    people = CAST + [(907, "you", first or "New", last or "Intern", "INTERN", "2026-09-01")]
    con.executemany("""INSERT INTO users (user_id, username, first_name, last_name, email, user_role, hired_on, is_active)
                       VALUES (?, ?, ?, ?, ?, ?, ?, 1)""",
                    [(i, login, a, b, f"{login}@warehouse.example.com", role, hired) for i, login, a, b, role, hired in people])
    con.commit()
    con.close()


# ---------- customer service: complaints that can be checked in the log ----------
def add_cases(path):
    """Finds the orders that clients write about, and plants the ones that were left behind. Returns the facts for the mails, per month.

    Every month's mails are about the month before. Only days that are over are used to choose, so the same orders are found again
    however far the career has moved on.
    """
    con = sqlite3.connect(path)
    con.execute("PRAGMA journal_mode = OFF")                     # nobody else sees this file yet, so no safety net is needed
    con.execute("PRAGMA synchronous = OFF")
    con.execute("PRAGMA cache_size = -120000")
    last = con.execute("SELECT MAX(transaction_at) FROM transactions").fetchone()[0]
    facts = {"1": august(con)}
    if last > "2026-09-30":
        facts["2"] = september(con)
    if last > "2026-10-30":
        facts["3"] = october(con)
    if last > "2026-11-30":
        facts["4"] = november(con)
        count_night(con, "TRIAL", "2026-11-30 20:00:00", every=5)
    if last > "2026-12-31":
        facts["5"] = monthly(con, "2026-12", left=4, fine=1, back=1)
        gnomes(con)
    if last > "2027-01-31":
        facts["6"] = monthly(con, "2027-01", left=1, fine=4, back=4)
        bills = books(con, last)
        con.execute("CREATE TABLE storage_income (period VARCHAR(7) PRIMARY KEY, places_used DECIMAL(8,1), amount DECIMAL(10,2))")
        con.execute("DROP TABLE import_items")                   # the gnomes have moved to Genk
        for period in sorted({b[1] for b in bills}):
            con.execute("INSERT INTO storage_income VALUES (?, ?, ?)", (period, round(sum(b[2] for b in bills if b[1] == period), 1),
                                                                        round(sum(b[5] for b in bills if b[1] == period), 2)))
    if last > "2027-02-28":
        facts["7"] = {**monthly(con, "2027-02", left=3, fine=1, back=1), **recall(con)}
    if last > "2027-03-31 23":
        facts["8"] = monthly(con, "2027-03", left=4, fine=3, back=4)
    if last > "2027-04-30 23":
        facts["9"] = monthly(con, "2027-04", left=1, fine=4, back=1)
        con.execute("""CREATE TABLE invoices (invoice_id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES clients (client_id), period VARCHAR(7) NOT NULL,
            places_used DECIMAL(8,1), amount DECIMAL(10,2), report_name VARCHAR(40), sent_by INTEGER REFERENCES users (user_id))""")
        for n, (client, period, places, _, report, amount, sender) in enumerate(sorted(bills, key=lambda b: (b[1], b[0])), 1):
            con.execute("INSERT INTO invoices VALUES (?, ?, ?, ?, ?, ?, ?)", (n, client, period, places, amount, report, sender))
    if last > "2027-05-31 23":
        facts["10"] = monthly(con, "2027-05", left=3, fine=1, back=4)
        con.execute("""CREATE TABLE client_rates (client_id INTEGER NOT NULL REFERENCES clients (client_id), storage_rate DECIMAL(6,3), valid_from DATE NOT NULL, valid_to DATE)""")
        for client, rate in con.execute("SELECT client_id, storage_rate FROM clients ORDER BY client_id").fetchall():
            year, month = RENEWED[client].split("-")
            before = (date(int(year), int(month), 1) - timedelta(1)).isoformat()
            con.execute("INSERT INTO client_rates VALUES (?, ?, '2022-01-01', ?)", (client, round(rate * .96, 3), before))
            con.execute("INSERT INTO client_rates VALUES (?, ?, ?, NULL)", (client, rate, RENEWED[client] + "-01"))
    if last > "2027-06-30 23":
        facts["11"] = monthly(con, "2027-06", left=1, fine=3, back=1)
        logs(con)
    if last > "2027-07-31 23":
        facts["12"] = monthly(con, "2027-07", left=4, fine=1, back=4)
        new_system(con)
    if last > "2027-08-31 23":
        facts["13"] = monthly(con, "2027-08", left=3, fine=4, back=1)
        guestbook(con)
        con.execute("DROP TABLE new_stock")                      # the two systems agree now
    if last > "2027-09-30 23":
        facts["14"] = monthly(con, "2027-09", left=1, fine=3, back=4)
    if last > "2027-10-31 23":
        facts["15"] = monthly(con, "2027-10", left=4, fine=3, back=1)
    if last > "2027-11-30 23":
        facts["16"] = monthly(con, "2027-11", left=1, fine=3, back=4)
    if last > "2027-12-29 23":
        count_night(con, "SECOND", "2027-12-29 18:00:00", 3)
    if last > "2027-12-31 23":
        facts["17"] = monthly(con, "2027-12", left=3, fine=1, back=4)
    if last > "2028-01-31 23":
        facts["18"] = monthly(con, "2028-01", left=1, fine=3, back=4)
        letters(con)
        for name, sql in (("three_a", "FROM orders o WHERE o.created_at"), ("three_b", "FROM orders o WHERE o.shipped_at"), ("three_c", "FROM orders o JOIN order_lines USING (order_id) WHERE o.created_at")):
            facts["18"][name] = con.execute(f"SELECT COUNT(*) {sql} BETWEEN '2028-01-01' AND '2028-02-01'").fetchone()[0]
    if last > "2028-02-29 23":
        facts["19"] = monthly(con, "2028-02", left=3, fine=1, back=4)
        views(con)
    if last > "2028-03-31 23":
        facts["20"] = monthly(con, "2028-03", left=1, fine=4, back=4)
        con.execute("CREATE TABLE old_mails (mail_no INTEGER PRIMARY KEY, sent_at TIMESTAMP NOT NULL, sender VARCHAR(40) NOT NULL, receiver VARCHAR(60) NOT NULL, subject VARCHAR(60), body VARCHAR(300))")
        con.executemany("INSERT INTO old_mails VALUES (?, ?, ?, ?, ?, ?)", [(n, *line.split("|")) for n, line in enumerate(OLD_MAILS.strip().split("\n"), 1)])
    if last > "2028-04-30 23":
        facts["21"] = monthly(con, "2028-04", left=4, fine=1, back=4)
    if last > "2028-05-31 23":
        facts["22"] = {**monthly(con, "2028-05", left=1, fine=3, back=4), **lunch(con)}
        changes(con)
    if last > "2028-06-30 23":
        facts["23"] = monthly(con, "2028-06", left=3, fine=1, back=4)
        north(con)
    if last > "2028-07-31 23":
        facts["24"] = {"first_customer": facts["1"]["left_customer"], "first_name": facts["1"]["left_name"], "first_order": facts["1"]["left_order"]}
    if last > "2026-12-29 23":
        count_night(con, "FINAL", "2026-12-29 20:00:00", every=1)
    in_time_order(con)
    if "2028-01-01" < last < "2028-01-10":                       # Noor, on the first morning of January
        con.execute("UPDATE inventory SET quantity = 18")
    con.commit()
    con.close()
    return facts


def in_time_order(con):
    """The planted rows were added at the end of the log. Number everything again, so nothing gives them away."""
    make = con.execute("SELECT sql FROM sqlite_master WHERE name = 'transactions'").fetchone()[0]
    indexes = [r[0] for r in con.execute("SELECT sql FROM sqlite_master WHERE tbl_name = 'transactions' AND type = 'index' AND sql IS NOT NULL")]
    columns = [r[1] for r in con.execute("PRAGMA table_info(transactions)")][1:]
    con.execute(make.replace("CREATE TABLE transactions", "CREATE TABLE renumbered", 1))
    con.execute(f"""INSERT INTO renumbered SELECT ROW_NUMBER() OVER (ORDER BY transaction_at, transaction_id), {', '.join(columns)}
                    FROM transactions ORDER BY transaction_at, transaction_id""")
    con.commit()
    con.execute("PRAGMA legacy_alter_table = ON")                # leaves the views alone, they only know the name
    con.execute("DROP TABLE transactions")
    con.execute("ALTER TABLE renumbered RENAME TO transactions")
    for sql in indexes:
        con.execute(sql)


def lines(con, client, begin, end, clean_from, clean_to, order="ORDER BY o.order_id, i.item_id"):
    """Whole order lines that were picked and shipped, of products that nobody corrected in that time."""
    return con.execute("""
        SELECT o.order_id, o.order_number, i.sku, i.sku_name, ol.qty_picked, i.item_id, i.home_location, date(o.shipped_at), c.customer_name
        FROM orders o JOIN order_lines ol USING (order_id) JOIN items i USING (item_id) JOIN customers c USING (customer_id)
        WHERE o.client_id = ? AND o.shipped_at BETWEEN ? AND ? AND c.customer_type = 'B2C' AND c.customer_name NOT LIKE '%Blom'
          AND ol.qty_picked = ol.qty_ordered AND ol.qty_picked BETWEEN 2 AND 4 AND i.is_lot_controlled = 0
          AND (SELECT COUNT(*) FROM order_lines x WHERE x.order_id = o.order_id) > 1
          AND (SELECT COUNT(*) FROM order_lines x WHERE x.order_id = o.order_id AND x.item_id = i.item_id) = 1
          AND i.item_id NOT IN (SELECT t.item_id FROM transactions t WHERE t.transaction_type IN ('ADJUST', 'RETURN')
                                AND t.transaction_at >= ? AND t.transaction_at < ?) """ + order, (client, begin, end, clean_from, clean_to)).fetchall()


def named(name, row):
    return dict(zip((f"{name}_order", f"{name}_sku", f"{name}_name", f"{name}_qty", f"{name}_customer"), (*row[1:5], row[8])))


def left_behind(con, name, *where):
    """The log says it left, but it stayed on the shelf, and a count finds it three days later."""
    for row in lines(con, *where):
        found = con.execute("""SELECT datetime(transaction_at, '+45 seconds'), user_id FROM transactions
                               WHERE transaction_type = 'COUNT' AND transaction_at >= date(?1, '+3 days') AND transaction_at < date(?1, '+4 days')
                               ORDER BY transaction_id LIMIT 1""", (row[7],)).fetchone()
        home = con.execute("""SELECT COUNT(*) FROM transactions WHERE order_id = ? AND item_id = ? AND transaction_type = 'PICK'
                              AND from_location = ?""", (row[0], row[5], row[6])).fetchone()[0] == 1
        if found and home:
            plant(con, item=row[5], location=row[6], quantity=row[4], moment=found[0], user=found[1])
            return named(name, row)
    raise ValueError(f"no order for {name}")


def sent_back(con, name, client, begin, end, broken):
    """A return that is the only one of its product in that time, and that was or wasn't written off right after it came in."""
    row = con.execute(f"""
        SELECT o.order_number, i.sku, i.sku_name, t.quantity, c.customer_name FROM transactions t JOIN orders o USING (order_id)
        JOIN items i ON i.item_id = t.item_id JOIN customers c ON c.customer_id = o.customer_id
        WHERE t.transaction_type = 'RETURN' AND t.client_id = ?1 AND t.transaction_at >= ?2 AND t.transaction_at < ?3 AND c.customer_name NOT LIKE '%Blom'
          AND t.item_id IN (SELECT x.item_id FROM transactions x WHERE x.transaction_type = 'RETURN' AND x.transaction_at >= ?2 AND x.transaction_at < ?3 GROUP BY 1 HAVING COUNT(*) = 1)
          AND {"EXISTS (SELECT 1 FROM transactions a WHERE a.item_id = t.item_id AND a.transaction_type = 'ADJUST' AND a.reason_code = 'DAMAGED_RETURN' AND a.quantity = t.quantity AND a.transaction_at BETWEEN t.transaction_at AND datetime(t.transaction_at, '+3 minutes'))"
               if broken else "t.item_id NOT IN (SELECT a.item_id FROM transactions a WHERE a.transaction_type = 'ADJUST' AND a.transaction_at >= ?2 AND a.transaction_at < ?3)"}
        ORDER BY t.transaction_id LIMIT 1""", (client, begin, end)).fetchone()
    return dict(zip((f"{name}_order", f"{name}_sku", f"{name}_name", f"{name}_qty", f"{name}_customer"), row))


def august(con):
    clean = ("2026-08-01", "2026-09-01")
    facts = {**left_behind(con, "left", 1, "2026-08-17", "2026-08-27", *clean), **left_behind(con, "angry", 3, "2026-08-17", "2026-08-27", *clean)}
    facts.update(named("fine", lines(con, 3, "2026-08-17", "2026-08-27", *clean, "ORDER BY o.order_id DESC, i.item_id LIMIT 1")[0]))
    facts.update(sent_back(con, "back", 1, *clean, broken=True))
    # Left in time, whatever the customer says, and there is still stock to send another one.
    time = con.execute("""
        SELECT o.order_number, i.sku, i.sku_name, c.customer_name FROM orders o JOIN order_lines ol USING (order_id) JOIN items i USING (item_id)
        JOIN customers c USING (customer_id) WHERE o.client_id = 2 AND c.customer_type = 'B2C' AND o.shipped_at < o.ship_by
          AND o.shipped_at BETWEEN '2026-08-20' AND '2026-08-27' AND ol.qty_picked > 0 AND c.customer_name NOT LIKE '%Blom'
          AND (SELECT COUNT(*) FROM order_lines x JOIN orders y USING (order_id) WHERE x.item_id = i.item_id AND y.created_at < '2026-08-27') > 5
        ORDER BY o.order_id, i.item_id LIMIT 1""").fetchone()
    where = con.execute("""SELECT o.order_number, c.customer_name FROM orders o JOIN customers c USING (customer_id)
                           WHERE o.client_id = 2 AND o.shipped_at BETWEEN '2026-08-27' AND '2026-09-01' AND c.customer_type = 'B2C'
                             AND c.customer_name NOT LIKE '%Blom' ORDER BY o.order_id DESC LIMIT 1""").fetchone()
    return {**facts, **dict(zip(("time_order", "time_sku", "time_name", "time_customer"), time)), "where_order": where[0], "where_customer": where[1]}


def november(con):
    clean = ("2026-11-01", "2026-12-01")
    facts = left_behind(con, "left4", 1, "2026-11-06", "2026-11-20", *clean)
    facts["left4_place"] = con.execute("SELECT home_location FROM items WHERE sku = ?", (facts["left4_sku"],)).fetchone()[0]
    # The auditor wants to see one product twice: on the shelf and in the log.
    facts["proof_sku"], facts["proof_name"] = con.execute("""SELECT i.sku, i.sku_name FROM transactions t JOIN items i USING (item_id)
        WHERE t.client_id = 2 AND t.transaction_type = 'PICK' AND t.transaction_at < '2026-12-01' GROUP BY i.item_id ORDER BY COUNT(*) DESC, i.item_id LIMIT 1""").fetchone()
    return facts


def monthly(con, month, left, fine, back):
    """The usual cases of one month: something left behind, something that wasn't, and a return that is fine."""
    year, number = map(int, month.split("-"))
    clean = (f"{month}-01", f"{year + number // 12}-{number % 12 + 1:02d}-01")
    return {**left_behind(con, "left", left, f"{month}-02", f"{month}-17", *clean),
            **named("fine", lines(con, fine, f"{month}-02", f"{month}-20", *clean, "ORDER BY o.order_id DESC, i.item_id LIMIT 1")[0]),
            **sent_back(con, "good", back, *clean, broken=False)}


def recall(con):
    """One batch of food that went to a good number of people before 1 March, and that is still on the shelves as well."""
    came = {}                                                    # batch: product, best before
    for lot, item, date in con.execute("SELECT lot_number, item_id, expiry_date FROM inbound_lines WHERE lot_number IS NOT NULL"):
        came[lot] = (item, date)
    dates = list(came.values())
    for lot, _, first in con.execute("""
            SELECT lot_number, COUNT(DISTINCT order_id), MIN(transaction_at) FROM transactions
            WHERE transaction_type = 'PICK' AND client_id = 2 AND lot_number IS NOT NULL AND transaction_at < '2027-03-01'
            GROUP BY lot_number HAVING COUNT(DISTINCT order_id) BETWEEN 25 AND 60 ORDER BY 2 DESC, 1""").fetchall():
        item, date = came.get(lot, (None, None))
        here = con.execute("""SELECT SUM(CASE WHEN from_location IS NULL THEN quantity WHEN to_location IS NULL THEN -quantity ELSE 0 END)
                              FROM transactions WHERE lot_number = ? AND transaction_at < '2027-03-01'""", (lot,)).fetchone()[0]
        if first >= "2027-01-15" and here > 100 and dates.count((item, date)) == 1:
            row = (*con.execute("SELECT sku, sku_name FROM items WHERE item_id = ?", (item,)).fetchone(), lot, date)
            break
    return dict(zip(("lot_sku", "lot_name", "lot", "lot_date"), row))


INVOICE_TABLE = ["invoices", "Every storage invoice we have sent. Finance has opened this table for you.", [
    ["invoice_id", "One line per invoice"], ["client_id", "Who had to pay"], ["period", "The month, like 2027-04"], ["places_used", "Average number of places in use"],
    ["amount", "Euros"], ["report_name", "The report that made the invoice"], ["sent_by", "The user_id that sent it"]]]
def logs(con):
    """Who logged in during June, from where, and what they asked. One of them is a stranger."""
    rng = random.Random(int(con.execute("SELECT SUM(unit_cost * 100) FROM items").fetchone()[0]) + 2)
    con.execute("""CREATE TABLE logins (login_id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users (user_id), logged_in_at TIMESTAMP NOT NULL,
        place VARCHAR(10) NOT NULL, address VARCHAR(16) NOT NULL)""")
    con.execute("""CREATE TABLE query_log (query_id INTEGER PRIMARY KEY, login_id INTEGER NOT NULL REFERENCES logins (login_id), asked_at TIMESTAMP NOT NULL,
        asked VARCHAR(80), rows_returned INTEGER NOT NULL)""")
    home = {901: "198.51.100.7", 905: "198.51.100.33"}               # Marit looks at her number at night, Sander works from the train
    rows = []
    for d in range(30):
        day = date(2027, 6, 1) + timedelta(d)
        if day.weekday() < 5:
            for user in (901, 902, 903, 904, 905, 906, 907):
                rows.append((f"{day} 0{rng.choice([7, 8, 8])}:{rng.randint(10, 59)}:{rng.randint(10, 59)}", user, "inside", f"10.0.1.{user - 880}"))
            if rng.random() < .45:
                rows.append((f"{day} 18:{rng.randint(10, 59)}:{rng.randint(10, 59)}", 905, "outside", home[905]))
        if day.weekday() < 6:
            for (user,) in con.execute("SELECT DISTINCT user_id FROM shifts WHERE shift_date = ? ORDER BY user_id", (day.isoformat(),)):
                rows.append((con.execute("SELECT MIN(clock_in) FROM shifts WHERE shift_date = ? AND user_id = ?", (day.isoformat(), user)).fetchone()[0], user, "inside", f"10.0.2.{user}"))
        if rng.random() < .5:
            rows.append((f"{day} 03:{rng.randint(5, 25):02d}:{rng.randint(10, 59)}", 901, "outside", home[901]))
    rows += [("2027-06-01 02:00:00", NOLAN, "inside", "10.0.0.2"), ("2027-07-01 02:00:00", NOLAN, "inside", "10.0.0.2"),
             ("2027-07-01 03:09:12", 901, "outside", home[901]), ("2027-07-01 03:12:40", 905, "outside", "203.0.113.19")]
    asked = 0
    for n, (at, user, place, address) in enumerate(sorted(rows), 1):
        con.execute("INSERT INTO logins VALUES (?, ?, ?, ?, ?)", (n, user, at, place, address))
        if address == "203.0.113.19":
            what = [("SELECT name FROM sqlite_master", 24), ("SELECT * FROM clients", 4), ("SELECT * FROM client_rates", 8),
                    ("SELECT * FROM invoices", con.execute("SELECT COUNT(*) FROM invoices").fetchone()[0]),
                    ("SELECT * FROM customers", con.execute("SELECT COUNT(*) FROM customers WHERE country = 'LU'").fetchone()[0])]
        elif user == NOLAN:
            what = [("storage_invoice_FINAL_2", 1)]
        elif user == 901 and place == "outside":
            what = [("board: orders still in the building", 1)]
        else:
            what = [(rng.choice(["stock per place", "orders of today", "open deliveries", "SELECT * FROM orders", "picks per person"]), rng.randint(5, 300)) for _ in range(rng.randint(1, 2))]
        for k, (text, count) in enumerate(what):
            asked += 1
            con.execute("INSERT INTO query_log VALUES (?, ?, datetime(?, ?), ?, ?)", (asked, n, at, f"+{20 + k * 47} seconds", text, count))


RATE_TABLE = ["client_rates", "What every client pays per place per day, with the date from which it counts. From the contracts.", [
    ["client_id", "The client"], ["storage_rate", "Euros per place per day"], ["valid_from", "First day of this rate"], ["valid_to", "Last day, or empty if it still counts"]]]
LOGIN_TABLE = ["logins", "Everybody who logged in to the system in June, and in the first hours of July.", [
    ["login_id", "One line per login"], ["user_id", "Whose account it was"], ["logged_in_at", "When"], ["place", "inside or outside the building"], ["address", "The network address it came from"]]]
QUERY_TABLE = ["query_log", "What they asked the database after they had logged in.", [
    ["query_id", "One line per question"], ["login_id", "Belongs to a line in logins"], ["asked_at", "When"], ["asked", "The query, or the name of the report"], ["rows_returned", "How many lines they got back"]]]
def lunch(con):
    """Days on which somebody's lunch was stolen, and days on which it wasn't, so that exactly one person fits. Uses the shifts as they are."""
    worked = {}
    for user, day in con.execute("SELECT DISTINCT user_id, shift_date FROM shifts WHERE shift_date >= '2028-05-02' AND shift_date < '2028-06-01' AND user_id <> ? ORDER BY 1, 2", (NOLAN,)):
        worked.setdefault(user, set()).add(day)
    days = sorted(set().union(*worked.values()))
    best = None
    for user, own in sorted(worked.items()):
        gone, quiet, left = [], [], set(worked) - {user}
        while left and len(gone) + len(quiet) < 9:
            use = [(sum((d in worked[u]) == (d in own) for u in left), len(gone) >= 3 and d in own, d) for d in days if d not in gone + quiet and (d in own or len(gone) >= 3)]
            if len(gone) >= 3 and not quiet:                     # at least one day with an alibi
                use = [x for x in use if x[2] not in own]
            if not use:
                break
            day = min(use)[2]
            (gone if day in own else quiet).append(day)
            left = {u for u in left if (day in worked[u]) == (day in own)}
        suspects = sum(all(d in worked[u] for d in gone) for u in worked)
        if not left and quiet and suspects > 1 and (best is None or len(gone) + len(quiet) < len(best[1]) + len(best[2])):
            best = (user, sorted(gone), sorted(quiet))
    user, gone, quiet = best

    def say(dates):
        said = [f"{int(d[-2:])}" for d in dates]
        return (", ".join(said[:-1]) + " and " if said[:-1] else "") + said[-1] + " May"
    return {"thief": con.execute("SELECT first_name FROM users WHERE user_id = ?", (user,)).fetchone()[0], "thief_n": len(gone), "thief_days": say(gone), "quiet_days": say(quiet),
            "thief_list": ", ".join(f"'{d}'" for d in gone), "quiet_list": ", ".join(f"'{d}'" for d in quiet)}


def letters(con):
    """Forty letters from people who want to work here. Three of them wrote twice, and one is eight years old."""
    rng = random.Random(40)
    con.execute("CREATE TABLE applicants (letter_no INTEGER PRIMARY KEY, applicant VARCHAR(40) NOT NULL, applied_on DATE NOT NULL, skills VARCHAR(120) NOT NULL, letter VARCHAR(160))")
    names = """Emma Wouters, Lars Nielsen, Yara Haddad, Finn de Boer, Ines Moreau, Oskar Lind, Zeynep Kaya, Jonas Beck, Lina Peeters, Hugo Lambert, Mira Novak, Tim Janssens,
        Sara Costa, Noah Willems, Amira Said, Pieter Claes, Julia Kowalska, Arne Dahl, Fatou Diallo, Bas Vermeer, Elena Rossi, Karim Aziz, Nele Maes, Tomas Horak, Wen Li, Rosa Alves,
        Daan Smit, Leila Amrani, Victor Baert, Hanne Olsen, Milan Petrov, Eva Goossens, Ali Demir, Anouk Jacobs, Samir Khan, Greta Holm""".split(",")
    lines = ["I'm a quick learner.", "I've always loved boxes.", "I ask the parrot first, and then a person.", "Please find my photo attached. The other photo is my brother.", "I once sorted my mother's spices by weight.",
             "I'm looking for a new challenge.", "My hobbies are trains and being on time.", "I don't know much yet, but I read things twice.", "I heard that there's a cat."]
    people = [" ".join(n.split()) for n in names]
    rows = [(p, ["Excel"] * (rng.random() < .75) + rng.sample(["SQL", "Python", "Teamwork", "Forklift", "Dutch", "French", "Listening", "Breathing", "PowerPoint", "Cheese", "Statistics"], rng.randint(1, 3)), rng.choice(lines)) for p in people]
    rows += [(p, s, "I'm writing again, because I'm not sure if my first letter has arrived.") for p, s, _ in rng.sample(rows, 3)]
    rng.shuffle(rows)
    rows.append(("Mats Willems", ["Not being worried"], "I am 8. I know you already, so you do not have to explain anything."))
    for n, (who, skills, letter) in enumerate(rows, 1):
        con.execute("INSERT INTO applicants VALUES (?, ?, ?, ?, ?)", (n, who, f"2028-01-{10 + n // 3:02d}", ", ".join(skills), letter))


def views(con):
    """Everybody who ever opened the source of the invoice report, since that is being kept."""
    con.execute("CREATE TABLE report_views (view_id INTEGER PRIMARY KEY, seen_at TIMESTAMP NOT NULL, who VARCHAR(40) NOT NULL, version INTEGER NOT NULL)")
    you = con.execute("SELECT first_name || ' ' || last_name FROM users WHERE user_id = 907").fetchone()[0]
    rows = [("2025-01-09 10:12", "Dexter Lindgren", 60), ("2025-02-20 16:45", "Dexter Lindgren", 60), ("2025-03-11 09:02", "Nolan Blom", 61), ("2025-03-11 09:40", "Nolan Blom", 61),
            ("2025-05-06 11:20", "Dexter Lindgren", 61), ("2025-07-02 14:31", "Nolan Blom", 62), ("2025-08-14 17:32", "Nolan Blom", 63), ("2025-08-14 17:51", "Nolan Blom", 63),
            ("2025-08-21 08:15", "Callum Reid", 63), ("2025-08-21 08:16", "Callum Reid", 63), ("2025-09-04 09:30", "Nolan Blom", 63), ("2025-11-18 10:05", "Nolan Blom", 63),
            ("2026-06-23 18:40", "Dexter Lindgren", 63), ("2026-06-24 07:55", "Callum Reid", 63), ("2026-06-24 08:30", "Ines Duarte", 63), ("2026-08-03 21:14", "Dexter Lindgren", 63),
            ("2027-06-02 09:10", "Yusuf Demir", 63), ("2027-06-02 09:11", "Yusuf Demir", 63), ("2027-10-07 10:20", you, 63), ("2027-10-07 11:05", "Priya Raman", 63), ("2027-10-29 19:41", you, 63), ("2027-10-29 19:58", you, 64)]
    con.executemany("INSERT INTO report_views VALUES (?, ?, ?, ?)", [(n, f"{at}:00", who, v) for n, (at, who, v) in enumerate(rows, 1)])


OLD_MAILS = """2024-03-05 09:12|Marit Okafor|Nolan Blom|Welcome|I know it's your second day, so no hurry with this one. If you get stuck, ask Dexter. He knows everything.
2024-03-05 09:20|Nolan Blom|Dexter Lindgren|Hello|Marit says that you know everything. Where are the pens?
2024-03-05 09:41|Dexter Lindgren|Nolan Blom|RE: Hello|Sorry, I only know everything about tables. Try Priya's cupboard. Knock first.
2024-04-02 16:30|Nolan Blom|Sander de Wit|RE: Numbers??|Here they are. Yes, again. No, not in blue.
2024-04-02 16:31|Sander de Wit|Nolan Blom|RE: RE: Numbers??|THANK YOU!! Can you also do them in blue?
2024-05-14 11:05|Bram Visser|Nolan Blom|STAPLER|MY STAPLER IS IN A JELLY. I KNOW THAT IT WAS YOU. IT IS BEAUTIFUL.
2024-05-14 11:09|Nolan Blom|Bram Visser|RE: STAPLER|It's a new way of storing things. Chilled class.
2024-06-20 13:00|Nolan Blom|Dexter Lindgren|Whales|You play them every day. I like the third one. Does she have a name?
2024-06-20 13:22|Dexter Lindgren|Nolan Blom|RE: Whales|Nobody has ever asked me that. Sorry, I need a moment. Her name is Henrietta.
2024-09-03 08:50|Nolan Blom|Marit Okafor|The website|It says that we store 150 products. Who can change that?
2024-09-03 09:15|Marit Okafor|Nolan Blom|RE: The website|Oh, bless you.
2024-11-29 23:40|Nolan Blom|Bram Visser|Black Friday|We did it. I can't feel my hands. That was the best day I've had here.
2024-11-29 23:41|Bram Visser|Nolan Blom|RE: Black Friday|YOU MAY SIT AT OUR TABLE.
2024-12-19 17:10|Nolan Blom|All staff|Secret Santa|I've drawn myself. I'm giving myself a day off.
2024-12-20 08:30|Dexter Lindgren|Nolan Blom|A small thing|There's something on your desk. They're only socks. Sorry if they're too much.
2024-12-20 08:44|Nolan Blom|Dexter Lindgren|RE: A small thing|WHALES. I'm never taking these off again.
2025-02-11 10:30|Callum Reid|Nolan Blom|Slides|Nathan, more like fire, please.
2025-02-11 10:32|Nolan Blom|Callum Reid|RE: Slides|It's Nolan. The slides are on fire now.
2025-03-11 09:55|Nolan Blom|Dexter Lindgren|Old reports|I'm moving all the reports to the new server. Some of them are ancient. I like the notes in them. Whoever wrote these was in a hurry.
2025-03-11 10:20|Dexter Lindgren|Nolan Blom|RE: Old reports|We were all in a hurry. Sorry about the mess.
2025-07-02 14:20|Callum Reid|Nolan Blom|Report|The column should be called amount. Not total. Amount sounds bigger.
2025-08-14 17:20|Nolan Blom|Dexter Lindgren|Lunch tomorrow?|I've found something in an old report. You know that one better than anybody. Every client with a new contract pays both rates in it. It has to change. Can I show you?
2025-08-14 17:58|Nolan Blom|Callum Reid|The storage invoice is wrong|Every client with a new contract pays both rates, the old one and the new one. Luma Nord and Casa Morrow since this month. The others are going to follow when they renew. Can we stop it before tonight?
2025-08-15 08:55|Dexter Lindgren|Nolan Blom|RE: Lunch tomorrow?|Sorry, I can't today. Sorry. Next week?
2025-08-20 16:12|Nolan Blom|Callum Reid|RE: The storage invoice is wrong|Did you get my mail? It ran again last night. It's a real problem.
2025-08-26 09:00|Nolan Blom|Dexter Lindgren|RE: RE: Lunch tomorrow?|It's next week. I'm hungry.
2025-08-26 11:47|Dexter Lindgren|Nolan Blom|RE: RE: RE: Lunch tomorrow?|Sorry. It's very busy. You should tell Callum about it, that's the right way. I'm sorry, Nolan.
2025-09-01 17:30|Nolan Blom|Callum Reid|Third time: the storage invoice|I'm not going to write a fourth one. Clients are paying double. Somebody has to decide this, and I'm not allowed to.
2025-09-02 08:03|Callum Reid|Nolan Blom|RE: Third time: the storage invoice|After the count.
2026-01-12 10:15|Nolan Blom|Callum Reid|It's after the count|So?
2026-03-20 12:00|Nolan Blom|Marit Okafor|A question|If you see something, and you say it, and nothing happens, how often do you have to say it?
2026-03-20 12:40|Marit Okafor|Nolan Blom|RE: A question|That sounds serious. Come by this afternoon? Oh no, I'm in Hamburg. Monday?
2026-08-07 16:20|Nolan Blom|All staff|Bye|The cold store door sticks, so push. The report isn't mine, but the comment is. Look after the cat.
2026-08-07 16:55|Bram Visser|Nolan Blom|RE: Bye|WHO WILL HIDE MY STAPLER NOW.
2026-08-07 23:48|Dexter Lindgren|Nolan Blom|(no subject)|Sorry."""

CALLUM_MAILS = """2025-08-14 17:58|Nolan Blom|Callum Reid|The storage invoice is wrong|Every client with a new contract pays both rates, the old one and the new one. Can we stop it before tonight?
2025-08-21 08:22|Callum Reid|Dexter Lindgren|Storage report|Blom says that the old storage report charges double. You know that thing. Is it true?
2025-08-21 09:45|Dexter Lindgren|Callum Reid|RE: Storage report|Yes. I'm sorry. It's one line. I can repair it today.
2025-08-21 09:52|Callum Reid|Dexter Lindgren|RE: RE: Storage report|Leave it. If the client isn't complaining, let them pay. We need the quarter.
2025-09-02 08:03|Callum Reid|Nolan Blom|RE: Third time: the storage invoice|After the count.
2026-01-15 11:10|Callum Reid|Dexter Lindgren|Numbers|Storage is far above target. The board is delighted. Nobody touches anything.
2026-06-23 19:02|Ines Duarte|Callum Reid|Invoices|A client has called. Explain.
2026-06-24 08:40|Callum Reid|Ines Duarte|RE: Invoices|A junior mistake in a report. I'm dealing with the person. We'll tell the clients after the year-end count.
2026-06-24 08:47|Callum Reid|Dexter Lindgren|Keep out of it|It's going to be Blom's report. You keep out of it.
2026-06-24 09:30|Dexter Lindgren|Callum Reid|RE: Keep out of it|But that isn't true.
2026-06-24 09:33|Callum Reid|Dexter Lindgren|RE: RE: Keep out of it|You've got a mortgage, haven't you?
2026-07-03 16:41|Nolan Blom|Callum Reid|I'm telling them myself|I've waited for almost a year. On Monday I'm calling Luma Nord, and I'm telling them what we owe them. Somebody has to.
2026-07-06 08:31|Callum Reid|Human Resources|Blom|He has to go. Today. Reason: a serious mistake in a report.
2026-07-06 09:00|Callum Reid|Nolan Blom|Your position|Please come to room 2. Bring your badge.
2026-07-06 18:12|Dexter Lindgren|Callum Reid|(no subject)|I should have said something this morning.
2026-07-06 18:15|Callum Reid|Dexter Lindgren|RE: (no subject)|You should say nothing. You're good at that.
2026-07-31 10:05|Callum Reid|Dexter Lindgren|Storage report|Repair it for the ones who've called. Luma Nord hasn't called.
2026-08-10 09:00|Callum Reid|IT helpdesk|Old mailbox|Please delete everything in Blom's mailbox from April on. We need the space."""


def changes(con):
    """What Nolan changed in the reports, line by line. In the storage invoice he never touched the line that doubles."""
    join = "LEFT JOIN client_rates r ON r.client_id = t2.k"
    rows = [("2024-04-02", "orders_per_client", "WHERE status = 'OK'", "WHERE status <> 'CANCELLED'", "Pim's report lost people. Now it loses fewer"),
            ("2024-05-21", "carrier_costs", "SUM(cost)", "SUM(cost_per_order)", "wrong column"), ("2024-09-10", "stock_value", "quantity * unit_price", "quantity * unit_cost", "we count what it cost, not what we dream of"),
            ("2024-11-04", "black_friday", "LIMIT 10", "LIMIT 60", "Bram wants sixty"), ("2025-02-12", "slides_for_callum", "COUNT(*) AS n", "COUNT(*) AS fire", "he said: more like fire"),
            ("2025-03-11", "storage_invoice_FINAL_2", join, join, "moved to the new server. it runs at 02:00 now. poor server"), ("2025-03-11", "stock_value", "quantity * unit_cost", "quantity * unit_cost", "moved to the new server"),
            ("2025-05-06", "picks_per_hour", "/ hours", "/ (hours - breaks)", "breaks are holy"), ("2025-07-02", "storage_invoice_FINAL_2", join, join, "new column name, because Callum wanted 'amount'"),
            ("2025-08-14", "storage_invoice_FINAL_2", join, join, "only a comment"), ("2025-12-01", "black_friday", "LIMIT 60", "LIMIT 80", "Bram wants eighty"), ("2026-02-17", "orders_per_client", "GROUP BY c", "GROUP BY c ORDER BY 2", "prettier")]
    con.execute("CREATE TABLE report_changes (change_id INTEGER PRIMARY KEY, changed_on DATE NOT NULL, report VARCHAR(40) NOT NULL, changed_by VARCHAR(40) NOT NULL, line_before VARCHAR(80), line_after VARCHAR(80), note VARCHAR(80))")
    con.executemany("INSERT INTO report_changes VALUES (?, ?, ?, 'Nolan Blom', ?, ?, ?)", [(n, d, r, a, b, note) for n, (d, r, a, b, note) in enumerate(rows, 1)])
    con.execute("CREATE TABLE callum_mails (mail_no INTEGER PRIMARY KEY, sent_at TIMESTAMP NOT NULL, sender VARCHAR(40) NOT NULL, receiver VARCHAR(60) NOT NULL, subject VARCHAR(60), body VARCHAR(300))")
    con.executemany("INSERT INTO callum_mails VALUES (?, ?, ?, ?, ?, ?)", [(n, *line.split("|")) for n, line in enumerate(CALLUM_MAILS.split("\n"), 1)])


def north(con):
    """Orders as Norrgate writes them down: countries in every way there is, and weights in grams, kilos and pounds."""
    rng = random.Random(int(con.execute("SELECT SUM(unit_cost * 100) FROM items").fetchone()[0]) + 5)
    ways = {"BE": ["BE", "Belgium", "Belgie", "BEL", "belgium"], "NL": ["NL", "Netherlands", "Holland", "NLD"], "NO": ["NO", "Norway", "Norge", "NOR", "norway"], "SE": ["SE", "Sweden", "Sverige", "SWE"]}
    con.execute("CREATE TABLE north_orders (order_ref VARCHAR(12) PRIMARY KEY, country VARCHAR(20) NOT NULL, weight DECIMAL(10,2) NOT NULL, unit VARCHAR(4) NOT NULL)")
    for n in range(1, 301):
        unit = rng.choice(["kg", "kg", "g", "lb"])
        weight = rng.randint(200, 9000) if unit == "g" else round(rng.uniform(.5, 40), 1)
        con.execute("INSERT INTO north_orders VALUES (?, ?, ?, ?)", (f"NG-{40000 + n}", rng.choice(ways[rng.choice(["BE", "NL", "NO", "NO", "SE"])]), weight, unit))


def new_system(con):
    """The copy that the new system made of our stock. A few lines got lost, a few became ten times as much, and a few belong to nobody."""
    rng = random.Random(int(con.execute("SELECT SUM(unit_cost * 100) FROM items").fetchone()[0]) + 3)
    con.execute("CREATE TABLE new_stock (location_code VARCHAR(20) NOT NULL, sku VARCHAR(20) NOT NULL, quantity INTEGER NOT NULL)")
    rows = con.execute("SELECT v.location_code, i.sku, SUM(v.quantity) FROM inventory v JOIN items i USING (item_id) GROUP BY 1, 2 ORDER BY 1, 2").fetchall()
    odd = rng.sample(range(len(rows)), rng.randint(17, 24))
    lost, tenfold = set(odd[:rng.randint(6, 9)]), set(odd[-rng.randint(6, 9):])
    for n, (place, sku, quantity) in enumerate(rows):
        if n not in lost:
            con.execute("INSERT INTO new_stock VALUES (?, ?, ?)", (place, sku, quantity * 10 if n in tenfold else quantity))


NEW_TABLE = ["new_stock", "The copy of our stock that the new system has made. It should be the same as inventory.", [
    ["location_code", "The place"], ["sku", "The product, by its code"], ["quantity", "Pieces, according to the new system"]]]
def guestbook(con):
    """The guest book of the open day, and of a few earlier visits. Everybody wrote the date in their own way."""
    rng = random.Random(int(con.execute("SELECT SUM(unit_cost * 100) FROM items").fetchone()[0]) + 4)
    con.execute("CREATE TABLE guestbook (line INTEGER PRIMARY KEY, guest VARCHAR(40) NOT NULL, came_on VARCHAR(20) NOT NULL, message VARCHAR(80))")
    names = [r[0] for r in con.execute("SELECT DISTINCT customer_name FROM customers WHERE customer_type = 'B2C' AND customer_name NOT LIKE '%Blom' ORDER BY customer_id LIMIT 400")]
    said = ["Lovely!", "Where is the cat?", "I met the cat.", "Very big.", "The soup was good.", "My son wants to live here.", "It smells of cardboard. I like that.", "Thank you, Bram!",
            "WHERE IS THE CAT", "I got lost in aisle 9.", "Who is Hugo?", "The bread!!"]
    months = "January February March April May June July August September October November December".split()
    for n, name in enumerate(names, 1):
        day = date(2027, 8, 28) if rng.random() < .55 else date(2027, 1, 4) + timedelta(rng.randrange(230))
        way = rng.randrange(3)
        text = day.isoformat() if way == 0 else f"{day.day}/{day.month}/{day.year}" if way == 1 else f"{day.day} {months[day.month - 1]} {day.year}"
        con.execute("INSERT INTO guestbook VALUES (?, ?, ?, ?)", (n, name, text, rng.choice(said)))


GUEST_TABLE = ["guestbook", "The guest book in the reception, typed over by somebody very patient. Everybody wrote the date in their own way.", [
    ["line", "One line per guest"], ["guest", "Their name"], ["came_on", "The date, as they wrote it"], ["message", "What they wanted to say"]]]
LETTER_TABLE = ["applicants", "Forty letters from people who want to work here, typed over by Hugo.", [
    ["letter_no", "One line per letter"], ["applicant", "Who wrote it. Some people wrote twice"], ["applied_on", "The date of the letter"], ["skills", "What they say that they can do, with commas"], ["letter", "The most beautiful sentence from the letter, chosen by Hugo"]]]
VIEW_TABLE = ["report_views", "Everybody who opened the source of storage_invoice_FINAL_2, since January 2025. Older visits were never kept.", [
    ["view_id", "One line per visit"], ["seen_at", "When"], ["who", "First and last name"], ["version", "The version of the report that they saw"]]]
MAIL_TABLE = ["old_mails", "Nolan's old mailbox. Everything between April and August 2026 is missing.", [
    ["mail_no", "One line per mail"], ["sent_at", "When"], ["sender", "First and last name"], ["receiver", "First and last name, or All staff"], ["subject", "What it's about"], ["body", "The mail itself"]]]
CHANGE_TABLE = ["report_changes", "Every change that Nolan made to a report: the line as it was, and the line as it is.", [
    ["change_id", "One line per change"], ["changed_on", "The date"], ["report", "The name of the report"], ["changed_by", "Who did it"], ["line_before", "The most important line, before"], ["line_after", "The same line, afterwards"], ["note", "What he wrote about it"]]]
CALLUM_TABLE = ["callum_mails", "From Callum's mailbox: everything about the storage report.", [
    ["mail_no", "One line per mail"], ["sent_at", "When"], ["sender", "First and last name"], ["receiver", "First and last name"], ["subject", "What it's about"], ["body", "The mail itself"]]]
NORTH_TABLE = ["north_orders", "300 orders from Norrgate, the way they write things down up there.", [
    ["order_ref", "Their order number"], ["country", "The country, in whatever way somebody felt like"], ["weight", "How heavy. Look at the unit!"], ["unit", "kg, g or lb"]]]
RENEWED = {1: "2025-08", 2: "2025-10", 3: "2026-01", 4: "2025-08"}   # when each client signed a new contract


def books(con, last):
    """Every storage invoice: (client, period, places, rate, report, amount, sent by).

    A client that renewed has two rates, and the old report adds them up: from that month on it pays almost double. In August 2026 the
    report was repaired for everybody, except for the copy that still runs at night for Luma Nord.
    """
    rng = random.Random(int(con.execute("SELECT SUM(unit_cost * 100) FROM items").fetchone()[0]) + 1)
    real = {(c, p): v for c, p, v in con.execute("""SELECT client_id, strftime('%Y-%m', snapshot_date), AVG(locations_used) FROM daily_stock GROUP BY 1, 2""")}
    bills = []
    periods = [f"{y}-{m:02d}" for y in range(2024, 2029) for m in range(1, 13) if "2024-09" <= f"{y}-{m:02d}" < last[:7]]
    for client, rate in con.execute("SELECT client_id, storage_rate FROM clients ORDER BY client_id").fetchall():
        for period in periods:
            places = real.get((client, period)) or real[client, "2026-08"] * rng.uniform(.95, 1.03)
            old, new = round(rate * .96, 3), rate
            broken = client == HIDDEN and period < "2027-10" or period < "2026-08"   # you repair the last one at the end of October 2027
            price = old if period < RENEWED[client] else round(old + new, 3) if broken else new
            days = 30
            bills.append((client, period, round(places, 1), price, "storage_invoice_FINAL_2" if broken else "storage_invoice", round(places * days * price, 2),
                          907 if period == "2027-05" or broken and "2027-05" <= period else NOLAN if broken else 902))  # from invoice night on, that is you
    return bills


INCOME_TABLE = ["storage_income", "What we earned with storage, month by month. From Finance, so it is right to the cent.", [
    ["period", "The month, like 2026-05"], ["places_used", "Average number of places that were in use"], ["amount", "Euros, all clients together"]]]
IMPORT_TABLE = ["import_items", "The product list of a new client, exactly as they sent it. Nobody has cleaned it yet.", [
    ["row_no", "The line in their file"], ["sku", "Their product code"], ["product_name", "What they call it"],
    ["weight_kg", "Weight in kilos. That was the idea"], ["price", "Selling price, as text"], ["in_shop_since", "A date, in whatever way they felt like that day"]]]


def gnomes(con):
    """A new client sends a file: some products twice, some without a weight, some in grams, and dates in three styles."""
    seed = con.execute("SELECT SUM(unit_cost * 100) FROM items").fetchone()[0]
    rng = random.Random(int(seed))
    con.execute("""CREATE TABLE import_items (row_no INTEGER PRIMARY KEY, sku VARCHAR(20) NOT NULL, product_name VARCHAR(80) NOT NULL,
        weight_kg DECIMAL(8,2), price VARCHAR(12), in_shop_since VARCHAR(20))""")
    moods = ["happy", "sleepy", "angry", "worried", "proud", "surprised", "jealous", "in love"]
    jobs = ["with fishing rod", "with wheelbarrow", "with lantern", "reading a book", "on a mushroom", "without hat", "with a smaller gnome", "waving"]
    products = [(f"GNM-{n:04d}", f"Gnome, {mood}, {job}") for n, (mood, job) in enumerate(((m, j) for m in moods for j in jobs), 1)]
    products += [(f"GNM-{n:04d}", f"Hat for gnome, {c}") for n, c in enumerate(["red", "blue", "green", "striped", "too big"], 65)]
    rows = products + rng.sample(products, rng.randint(4, 8))
    rng.shuffle(rows)
    no_weight, grams = rng.randint(5, 9), rng.randint(6, 12)
    kinds = ["none"] * no_weight + ["grams"] * grams + ["kilos"] * (len(rows) - no_weight - grams)
    rng.shuffle(kinds)
    for n, ((sku, name), kind) in enumerate(zip(rows, kinds), 1):
        kilos = round(rng.uniform(.4, 6.5), 1)
        weight = None if kind == "none" else kilos * 1000 if kind == "grams" else kilos
        euros = rng.choice([9.95, 12.5, 14.95, 19.9, 24.5, 39.95])
        y, m, d = rng.randint(2019, 2026), rng.randint(1, 12), rng.randint(1, 28)
        con.execute("INSERT INTO import_items VALUES (?, ?, ?, ?, ?, ?)", (n, sku, name, weight,
                    f"{euros:.2f}".replace(".", rng.choice([".", ".", ","])), rng.choice([f"{y}-{m:02d}-{d:02d}", f"{d}/{m}/{y}", f"{d}.{m}.{y % 100:02d}"])))


COUNT_TABLE = ["stock_count", "The year-end count: what the system says is on a shelf, and what somebody really counted there.", [
    ["count_id", "One line per counted place and product"], ["count_round", "TRIAL and FINAL are from 2026, SECOND is from 29 December 2027"],
    ["location_code", "The place on the shelf"], ["item_id", "The product, see items"], ["system_qty", "Pieces according to the system"],
    ["counted_qty", "Pieces that were really counted"], ["counted_by", "The user_id of whoever counted"], ["counted_at", "When this place was counted"]]]


def count_night(con, name, start, every):
    """People count shelves by hand. A few places are a little off, one is far off (the cat sleeps there), and one person only pretends."""
    con.execute("""CREATE TABLE IF NOT EXISTS stock_count (count_id INTEGER PRIMARY KEY, count_round VARCHAR(10) NOT NULL,
        location_code VARCHAR(20) NOT NULL REFERENCES locations (location_code), item_id INTEGER NOT NULL REFERENCES items (item_id),
        system_qty INTEGER NOT NULL, counted_qty INTEGER NOT NULL, counted_by INTEGER NOT NULL REFERENCES users (user_id), counted_at TIMESTAMP NOT NULL)""")
    # What was on every shelf at that moment, worked out from the log, so it is the same in every later month.
    shelves = con.execute("""
        SELECT location_code, item_id, SUM(q) FROM (
            SELECT to_location AS location_code, item_id, quantity AS q FROM transactions WHERE to_location IS NOT NULL AND expected_qty IS NULL AND transaction_at < ?1
            UNION ALL SELECT from_location, item_id, -quantity FROM transactions WHERE from_location IS NOT NULL AND expected_qty IS NULL AND transaction_at < ?1)
        JOIN locations USING (location_code) WHERE aisle IS NOT NULL GROUP BY 1, 2 HAVING SUM(q) > 0 ORDER BY 1, 2""", (start,)).fetchall()
    towels = {r[0] for r in con.execute("SELECT item_id FROM items WHERE sku_name LIKE '%towel%'")}
    bed = next((s for s in shelves if s[1] in towels and s[2] >= 25), None) or max(shelves, key=lambda s: s[2])
    chosen = [s for n, s in enumerate(shelves) if n % every == 0 or s == bed]
    people = [r[0] for r in con.execute("""SELECT user_id FROM users WHERE user_id BETWEEN 2 AND 60 AND left_on IS NULL AND user_id <> ?
                                           AND hired_on < '2026-08-01' ORDER BY user_id LIMIT 5""", (NOLAN,))]
    share = -(-len(chosen) // len(people))
    off = {7: -1, 19: 2, 31: -3, 44: 1, 52: -2, 66: 4, 78: -1, 85: -5, 97: 3} if name == "TRIAL" else \
        {12: 1, 57: -2, 101: -1, 160: 3, 204: -4, 233: 2, 290: -1, 318: 1, 377: -3, 401: 2, 446: -1, 470: -2}
    off[3 + len(shelves) % 4] = -1 - len(shelves) % 3               # and every branch is off by its own number
    if name == "SECOND":                                         # a year later everything is right, and there is one thing too many: a gnome
        off = {40 + len(shelves) % 50: 1}
    lazy = 2 if name == "TRIAL" else None                       # the third person writes down what the system says, every three seconds
    first = con.execute("SELECT COALESCE(MAX(count_id), 0) FROM stock_count").fetchone()[0]
    for n, (place, item, system) in enumerate(chosen):
        who, turn = divmod(n, share)
        change = 0 if who == lazy else -14 if (place, item, system) == bed and name == "TRIAL" else off.get(n, 0)
        seconds = turn * 3 if who == lazy else turn * 71 + n % 7 * 5
        con.execute("INSERT INTO stock_count VALUES (?, ?, ?, ?, ?, ?, ?, datetime(?, ?))",
                    (first + n + 1, name, place, item, system, max(0, system + change), people[who], start, f"+{seconds} seconds"))


def october(con):
    clean = ("2026-10-01", "2026-10-30")
    facts = {**left_behind(con, "left3", 3, "2026-10-05", "2026-10-20", *clean),
             **named("fine3", lines(con, 4, "2026-10-05", "2026-10-22", *clean, "ORDER BY o.order_id DESC, i.item_id LIMIT 1")[0])}
    # Eleven orders of Casa Morrow in one mail. Some have not left yet when November starts, so only that morning can tell which ones.
    if con.execute("SELECT MAX(transaction_at) BETWEEN '2026-11-02' AND '2026-11-03' FROM transactions").fetchone()[0]:
        rows = con.execute("""SELECT order_number FROM orders WHERE client_id = 1 AND order_status IN ('NEW', 'PICKED') ORDER BY order_id LIMIT 5""").fetchall()
        rows += con.execute("""SELECT order_number FROM orders WHERE client_id = 1 AND shipped_at BETWEEN '2026-10-28' AND '2026-10-31'
                               ORDER BY order_id LIMIT ?""", (11 - len(rows),)).fetchall()
        facts["eleven"] = ", ".join(f"'{r[0]}'" for r in sorted(rows))
    return facts


def september(con):
    clean = ("2026-09-01", "2026-09-30")
    facts = {**left_behind(con, "left2", 4, "2026-09-03", "2026-09-18", *clean),
             **named("fine2", lines(con, 3, "2026-09-03", "2026-09-22", *clean, "ORDER BY o.order_id DESC, i.item_id LIMIT 1")[0]),
             **sent_back(con, "good", 1, *clean, broken=False)}
    # An order of another client, that Milo has no business asking about.
    other = con.execute("""SELECT o.order_number, c.customer_name FROM orders o JOIN customers c USING (customer_id) WHERE o.client_id = 1
                           AND c.customer_type = 'B2C' AND o.shipped_at BETWEEN '2026-09-10' AND '2026-09-20' AND c.customer_name NOT LIKE '%Blom'
                           ORDER BY o.order_id LIMIT 1""").fetchone()
    # The shop that orders most from Oat and Anchor, with a name that only exists once.
    whole = con.execute("""SELECT c.customer_name FROM orders o JOIN customers c USING (customer_id) WHERE o.client_id = 2 AND c.customer_type = 'B2B'
                           AND o.created_at < '2026-09-25' AND (SELECT COUNT(*) FROM customers x WHERE x.customer_name = c.customer_name) = 1
                           GROUP BY c.customer_id ORDER BY COUNT(*) DESC, c.customer_id LIMIT 1""").fetchone()
    return {**facts, "other_order": other[0], "other_customer": other[1], "whole_customer": whole[0]}


def plant(con, item, location, quantity, moment, user):
    """Somebody finds stock during a count. Everything that follows from the log has to follow this too."""
    client, cost, volume = con.execute(
        "SELECT client_id, unit_cost, length_cm * width_cm * height_cm / 1e6 FROM items WHERE item_id = ?", (item,)).fetchone()
    # On a day that ended with an empty shelf, the found stock makes it one shelf more.
    days = con.execute("SELECT snapshot_date FROM daily_stock WHERE client_id = ? AND snapshot_date >= date(?)", (client, moment)).fetchall()
    moved = dict(con.execute("""SELECT date(transaction_at), SUM(CASE WHEN to_location = ?2 THEN quantity ELSE 0 END - CASE WHEN from_location = ?2 THEN quantity ELSE 0 END)
                                FROM transactions WHERE item_id = ?1 AND expected_qty IS NULL AND ?2 IN (from_location, to_location) GROUP BY 1""", (item, location)))
    for (day,) in days:
        there = sum(q for date, q in moved.items() if date <= day)
        con.execute("""UPDATE daily_stock SET units = units + ?, stock_value = ROUND(stock_value + ?, 2), volume_m3 = ROUND(volume_m3 + ?, 2),
                       locations_used = locations_used + ? WHERE client_id = ? AND snapshot_date = ?""",
                    (quantity, quantity * cost, quantity * volume, 0 if there else 1, client, day))
    con.execute("""UPDATE transactions SET expected_qty = expected_qty + ?, counted_qty = counted_qty + ?
                   WHERE transaction_type = 'COUNT' AND item_id = ? AND from_location = ? AND transaction_at > ?""",
                (quantity, quantity, item, location, moment))
    con.execute("""INSERT INTO transactions (transaction_at, transaction_type, client_id, item_id, to_location, quantity, user_id,
                   reason_code, duration_seconds) VALUES (?, 'ADJUST', ?, ?, ?, ?, ?, 'COUNT_DIFFERENCE', 20)""",
                (moment, client, item, location, quantity, user))
    if not con.execute("""UPDATE inventory SET quantity = quantity + ?, last_movement_at = MAX(last_movement_at, ?)
                          WHERE item_id = ? AND location_code = ?""", (quantity, moment, item, location)).rowcount:
        last = con.execute("SELECT MAX(transaction_at) FROM transactions WHERE item_id = ? AND ? IN (from_location, to_location)", (item, location)).fetchone()[0]
        con.execute("INSERT INTO inventory (location_code, item_id, quantity, last_movement_at) VALUES (?, ?, ?, ?)", (location, item, quantity, last))


EXTRA_TABLES = [COUNT_TABLE, IMPORT_TABLE, INCOME_TABLE, INVOICE_TABLE, RATE_TABLE, LOGIN_TABLE, QUERY_TABLE, NEW_TABLE, GUEST_TABLE, LETTER_TABLE, VIEW_TABLE, MAIL_TABLE, CHANGE_TABLE, CALLUM_TABLE, NORTH_TABLE]                         # tables that appear during the story


def extra_tables(con):
    there = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type = 'table'")}
    return [t for t in EXTRA_TABLES if t[0] in there]
