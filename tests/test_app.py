"""The desktop app keeps the career in a file, and answers only to its own page."""
import json
import sys
import tempfile
import unittest
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
import play


class App(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.home = Path(self.folder.name)
        self.game = play.start(self.home)
        self.url = f"http://127.0.0.1:{self.game.server_port}/"

    def tearDown(self):
        self.game.shutdown()
        self.game.server_close()
        self.folder.cleanup()

    def ask(self, path="", data=None, **headers):
        request = urllib.request.Request(self.url + path, data, headers, method="PUT" if data is not None else "GET")
        with urllib.request.urlopen(request, timeout=5) as answer:
            return answer.read().decode()

    def test_a_new_player_has_no_career(self):
        self.assertIn("window.CAREER=null", self.ask())

    def test_the_career_comes_back(self):
        career = {"scene": "work", "name": "Zoë </script><b>"}
        self.ask("career", json.dumps(career).encode())
        page = self.ask()
        self.assertNotIn("Zoë </script>", page)
        self.assertEqual(json.loads(page.split("window.CAREER=")[1].split("</script>")[0]), career)

    def test_a_damaged_file_starts_fresh_and_bad_data_is_refused(self):
        (self.home / "career.json").write_text('{"scene": "wo')
        self.assertIn("window.CAREER=null", self.ask())
        with self.assertRaises(urllib.error.HTTPError) as refused:
            self.ask("career", b"not json")
        self.assertEqual(refused.exception.code, 400)

    def test_other_websites_are_refused(self):
        for path, data in (("", None), ("career", b"{}")):
            with self.assertRaises(urllib.error.HTTPError) as refused:
                self.ask(path, data, Host="example.com")
            self.assertEqual(refused.exception.code, 403)


if __name__ == "__main__":
    unittest.main()
