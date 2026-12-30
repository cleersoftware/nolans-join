<p align="center"><img src="desktop/icon.svg" width="72" alt=""></p>

<h1 align="center">Nolan's Join</h1>

<p align="center"><b>It's your first day. There's a plant on your desk, 63 unfinished queries in your folder,<br>and everybody goes a little quiet when you ask who used to sit here.</b></p>

![Your first mail](docs/mail.png)

You're the new intern at **South-East Logistics & Warehousing**: porridge, bookcases, headphones, about 1,400 colleagues and one cat.
You have a mailbox, a chat, and a login for the database. Nobody has time to explain anything. The first question is how many products
you actually store. The website says 150. The website is wrong.

That's how it starts. How it ends depends on what you look up, whom you believe, and what you do when you find something
that you weren't supposed to find.

It's a bit like a walk in the woods with a voice on the radio, except that the woods are a database.

## What's waiting for you

**Two years, from intern to the top.** 24 months, each with its own kind of trouble: a Black Friday that nobody is ready for, a night of
counting with cold pizza, a heatwave, a new customer whose product list is a disaster, visitors who weren't invited, and a day that,
according to the computer, doesn't exist.

**Real queries on real data.** You don't pick the right answer from a list. You write SQL, and later a bit of Python, against a complete
warehouse with every box that ever came in or went out. When a customer says that something was missing, you can find out if it's true.

![Writing a query](docs/query.png)

**Colleagues who remember.** Noor started on the same day as you and types without capitals. Bram only types WITH capitals. Marit has
been putting out fires for eleven years. Priya checks everything twice and has a secret cupboard. Dexter sits next to you, listens to
whales, and knows everything. Be kind to them, or don't. They won't forget it, and it can come back months later.

![Noor, on day one](docs/chat.png)

**Somebody who helps.** Stuck? Ask Dexter. If you let him, he comes onto your screen and types it out for you. With typos.

![Dexter on your screen](docs/dexter.png)

**Build your own tools.** When you've typed the same query for the fourth time, turn it into a form with fields and a button. Your colleagues
might start using it as well. Then it had better be right. Later on you write views that everybody uses, alarms that watch while you sleep,
and a page where customers help themselves.

**A life after work.** Your parents keep leaving flat adverts next to your plate. Rent a room, lease a car or trust the train, buy a faster
laptop or a present for the cat. It all costs money, and it all comes back to you, usually on the wrong morning. Or put
it into shares, when the newspaper says that a paper company is now an AI paper company. You might get very rich. You might also own paper. It isn't all
luck, by the way: every price is in the database, and there's something hidden in it.

**More than mails.** Pack parcels against the clock, count shelves in two seconds, build boards that nobody looks at, work out how
far people walk, and answer a call when everything's on fire and you've got fifteen minutes.

![How far do we walk?](docs/map.png)

**And one question that won't go away.** What happened to Nolan?

## Is it for me?

- **You've never written a query?** You start very small, and every question has hints. By the first winter you'll be joining tables.
- **You write SQL for a living?** It gets hard. You'll take apart queries that nobody has dared to touch for years, and you'll recognise
  every single meeting.
- **You only want the story?** Let Dexter type. He doesn't mind.

It takes many evenings. Your career is saved, and there's more than one ending. When it's over you can start again at another branch,
with a different warehouse and other answers.

## Play

**macOS and Linux.** Open Terminal and paste:

```bash
curl -fsSL https://raw.githubusercontent.com/cleersoftware/nolans-join/main/install.sh | sh
```

**Windows.** Open PowerShell and paste:

```powershell
irm https://raw.githubusercontent.com/cleersoftware/nolans-join/main/install.ps1 | iex
```

You get an icon, and that's it. No account, no internet needed after that, and nothing you do ever leaves your computer. Run the same line
again to update. Your career stays in the `Nolan's Join` folder in your home folder.

To remove the game, use `curl -fsSL <the same link> | sh -s -- --uninstall`, or on Windows `$env:NOLANS_JOIN_UNINSTALL = 1` followed by
the install line.

**From the source:** with Python installed, `python3 play.py` opens the game in your browser.

---

<p align="center"><sub>P.S. Your badge works on every door except the cold store. That one sticks, so push.</sub></p>

<p align="center"><sub>Want to look behind the scenes? <a href="docs/DEVELOPING.md">How it's built</a>. Careful, there are spoilers.<br>
Built with <a href="https://pyodide.org">Pyodide</a> (MPL-2.0), parts of Python's standard library (PSF licence) and icons from <a href="https://lucide.dev">Lucide</a> (ISC).<br>
The code is <a href="LICENSE">MIT</a>. The pictures are not: see <a href="NOTICE.md">NOTICE</a>.</sub></p>
