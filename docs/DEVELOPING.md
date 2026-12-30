# Working on Nolan's Join

How the game is built, how to change it and how to release it. **It contains spoilers here and there.** The [README](../README.md) doesn't.

## Run it from the source

```bash
python3 play.py
```

This opens the game in your browser. With `pip install -r desktop/requirements.txt` it gets its own window.

To look at one month without playing up to it, open `http://127.0.0.1:8770/#try-19` (month 19). Nothing is saved, so your own career stays as it is.

## Make a release

```bash
git tag v0.1.0
git push origin v0.1.0
```

GitHub then builds the game for Windows, macOS and Linux, installs each one, runs a real query in its window, and publishes them
together. The install lines in the README need a public repository and at least one release.

## How it works

- **The warehouse is built on the player's device.** `warehouse/` is a Python simulator that runs in the browser
  through Pyodide. A branch, a player name and a number of days are all it needs, so no server has to store a dataset.
- **Complaints can be checked.** `warehouse/story.py` picks real orders for the client mails and plants the stock that was left behind,
  so the log, the stock and the totals still agree. Every branch gets its own orders.
- **The past never changes.** The career is planned for two years. Moving on a month adds new days and leaves the old ones as they were.
- **The login really is read-only.** The database is opened in read-only mode.
- **The career is a file.** The app keeps it in `career.json`. On a website it is saved in the browser instead.
- **Single player.** There is no server and there are no accounts. Everything runs on the player's computer.

| Where | What |
| --- | --- |
| `public/story/month1.json` and so on | Every mail, chat, question, hint and wrong-answer reply. Change the story here. |
| `public/js/game.js` | Time, money, trust, warnings, the crisis, the report viewer, the endings and all scenes |
| `public/style.css` | The look, in light and dark. It follows Lombik. The HR portal has its own colours, because it is another company's software. |
| `public/people/` | Portraits. Put `marit.jpg` here and add `"marit": "marit.jpg"` to `photos` in the story file. Without a photo, people get their initials. |
| `play.py`, `desktop/` | The desktop app, its icon and the build recipe |
| `public/js/worker.js` | Runs the simulator and the queries beside the page |
| `warehouse/` | The simulator, copied from [datafactory](https://github.com/cleersoftware/datafactory) and changed so time can move on. `story.py` adds the cast. After a change, run `python3 tools/make_warehouse.py`. |

Right answers are not stored: each question has a reference query that runs on the player's own warehouse.

## Tests

```bash
python3 -m unittest discover tests
```

This checks that the past stays the same, that the data adds up, and that every question has an answer in all six branches.
With Playwright installed, `node tests/play.cjs month` plays the game in a browser. The other parts are `sql`, `phone`, `missed`, `fired`, `slow`,
`python`, `steps`, `question` and `endings`. `auto7` plays month 7 by itself, `auto7.2` does it with other choices, and `auto7-9` plays three months in a row. `MONTHS=7` limits the first command
to one month, because checking all 24 in every branch takes a while.

## Other people's work

[Pyodide](https://pyodide.org) (MPL-2.0), parts of Python's standard library (PSF licence) and icons from
[Lucide](https://lucide.dev) (ISC). Their files are in `public/vendor/` and `public/js/icons.js`.
All the licences are in [NOTICE.md](../NOTICE.md).

## Things the player builds

An ask can end in something that stays in the game:

| `kind` | What it makes | How it is judged |
| --- | --- | --- |
| `tool` | A form. `:names` in the query become fields. The player decides what it shows, and what it says if nothing is found (`none` is our example, `only` asks for exactly these columns). With `portal`, customers get it too, and `:me` is whoever is logged in. | `tests`: values to `put` in, and what it has to say (`want`, `not`, or a number from `sql`) |
| `board` | A chart on a board, also for the TV | The same rows as `sql` |
| `view` | A view that works in every query | Its `columns`, and `checks`: questions that somebody asks it |
| `alarm` | A query that runs at the start of every month and rings if it finds something | The same lines as `sql` |

## Add something to the shop

Everything that costs money is in `public/shop.json`. Add a line, start the game, done. No code needed. A present looks like this:

```json
{"name": "A very small umbrella", "about": "For the cat.", "price": 12, "image": "shop/umbrella.jpg", "month": 9}
```

| Field | What it does | Needed? |
| --- | --- | --- |
| `name` | What it's called | yes |
| `price` | In euros. For `homes` and `rides` it's per month | yes |
| `about` | One line below the name | no |
| `image` | Path of a picture, from `public/`. Without one you get an icon | only for `wallpapers` |
| `month` | For sale in this month only. September 2026 is 1, August 2028 is 24 | no |
| `from` | For sale from this month on. Without `month` and `from` it's always for sale | no |
| `trust` | Who likes you more for it: `{"bram": 5}` | no |
| `thing` | Something for your desk, by its name in `gifts` in the story | no |
| `id` | Made from the name if you leave it out. Add one if you ever want to change the name, or people lose what they bought | no |

It goes in one of these lists. Each list is a website in the game's browser:

- `wallpapers`: put the picture in `public/walls/`. Landscape, about 2000 pixels wide.
- `things`: presents and nonsense.
- `rides`: `cash` is what it costs to buy, `price` is a lease per month (leave one out if that isn't possible), `salary` is what the bank wants to see for the lease, and `running` is petrol and
  insurance per month (`electric` changes the word). If you sell a car that you've bought, you get 70 percent back.
- `homes` and `rides`: also `start` (what a home costs once), `km` (how far a home is from work), `reach` (how far a ride goes: 25 for a bicycle, nothing for a car) and `minutes` (extra time on the last day).
  The names in front, like `"flat"`, are used in the story: `"if": {"home": "flat"}` or `{"ride": "train"}` shows a message only to people who live or travel like that.
  A car has a `kind`: `old` (always at the garage), `lease` (sensible), `moto` (wet) or `sport` (expensive to repair). The story asks for the kind, so a new car takes part right away.
- `moments` are chats that come when you live somewhere or travel with something, in whichever month that is: `"if": {"ride": "tractor"}`. `until` is the last month in which
  somebody can still send it, and `gifts` holds the names of things that end up on your desk.
- `computers`: `seconds` is how long a query takes. From slow to fast.

`sites` holds the name, the slogan and the colour of every website. `search` holds what the browser finds: `words` that somebody may type, and what it says.

`python3 -m unittest tests.test_story -k shop` tells you if you've forgotten something.

## Add a company to the stock market

`public/market.json` holds the companies. Every career has its own seed, so in every career something else comes true. Add a line to `companies`:

```json
{"id": "cheese", "name": "Holey Holding", "about": "Cheese, and what's not there.", "price": 25, "wild": 0.02, "trend": 0.03, "events": [
  {"news": "Holey Holding wants to sell the holes separately.", "chance": 0.3, "up": [3, 6], "won": "The holes are sold out.", "down": [0.5, 0.8], "lost": "Nobody could find them."}
]}
```

- `wild` is how much the price jumps around on a normal day: 0.006 is steel, 0.03 is soup.
- `trend` is roughly how much it grows in a year.
- `events` are rumours. Each one is in the newspaper on the first of some month. One to three weeks later the price goes times something from `up` (with that `chance`) or from `down`.
- `small` are little rumours that can be about any company, and `surprise_up` and `surprise_down` come out of nowhere. `{name}` and `{n}` are filled in.
- `moments` are chats that depend on what you own (`"if": {"worth": 100000}`) or how often you've traded (`{"trades": 4}`).

The market isn't random: at the top of `public/js/market.js` it says which habits are hidden in it. **That's a spoiler.** Players can find them with SQL, in the tables
`market_companies`, `market_prices`, `market_news` and `market_reports`, which always stop at today.
