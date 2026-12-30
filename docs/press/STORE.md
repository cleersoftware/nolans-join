# Texts for a shop page

No spoilers in here. Everything below is ready to copy.

## Title

**Nolan's Join**

With a subtitle, where a shop allows one:

- Nolan's Join: an office mystery in SQL *(first choice)*
- Nolan's Join: a career in queries
- Nolan's Join: somebody else's desk

## One line

> You got his job, his desk and his 63 unfinished queries. Nobody wants to say what happened to him.

Other ones to try:

- It's a bit like a walk in the woods with a voice on the radio, except that the woods are a database.
- An office mystery that you solve with SQL.
- He left a plant, 63 queries, and no explanation.

## Short description (under 300 characters, for Steam and search results)

> It's your first day at a warehouse. There's a plant on your desk, and everybody goes quiet when you ask who used to sit there. Write real SQL, answer your mail, make friends (or don't), and work your way up from intern to the top. And find out what happened to Nolan.

## Long description

**It's your first day at South-East Logistics & Warehousing.** You've got a mailbox, a chat, and a login for the database. There's a plant on your desk. The man who used to sit here left in August, and when you ask why, everybody suddenly has to get coffee.

So you start with the easy things. How many products do we really store? Did that parcel leave too late? Who made an account for the cat? You write real SQL queries on a real warehouse, with every box that ever came in or went out. And the more you can look up, the more you notice.

**What you do**

- **Write real SQL,** and later a bit of Python. You start with one table. By the end you take apart queries that nobody has dared to touch for years.
- **Live through 24 months:** Black Friday, a night of counting with cold pizza, visitors who weren't invited, and a day that doesn't exist, according to the computer.
- **Get to know your colleagues.** Noor types without capitals. Bram types ONLY WITH CAPITALS, from his forklift. Be kind to them, or don't. They remember.
- **Build your own tools:** forms, boards and alarms that your colleagues start using too.
- **Have a life after work.** Move out of your parents' house, or into a camper van in the car park. Buy a car that breaks down.
- **Play the stock market.** A paper company has just become an AI paper company. It isn't all luck: every price is in the database, and there's something hidden in it.
- **Find out what happened to Nolan.** There's more than one ending.

**Is it for me?**

- *Never written a query?* You start very small, every question has hints, and your colleague Dexter can come onto your screen and type it for you. With typos.
- *You write SQL for a living?* It gets hard. And you'll recognise every single meeting.

No account, no adverts, no internet needed after installing. Nothing you do ever leaves your computer.

## Facts

| | |
| --- | --- |
| Genre | Story, puzzle, simulation |
| Players | One |
| Length | Many evenings: 24 chapters |
| Language | English |
| Price | Free |
| Systems | Windows, macOS, Linux, or in the browser |
| Age | Suitable for everybody. A little office drama, no violence |

**Tags:** story rich, mystery, detective, programming, SQL, educational, office, simulation, choices matter, singleplayer, funny, relaxing, hacking, investigation

## For social media

> i made a game about starting a new job. you get the desk of a guy called nolan. he left a plant and 63 sql queries. nobody wants to talk about him. it's free, and yes, you have to write the queries yourself

> "DELIVERIES. HOW MANY ARE STILL COMING. I NEED TO PLAN THE DOCK." Everybody has a Bram at work. In my game he's got a forklift.

## About AI

Some shops, Steam and itch.io among them, ask if a game contains things that were made with AI. An honest answer that you can copy:

> The portraits of the characters and many of the pictures in the game were made with AI tools. The code and the texts were written with the help of an AI assistant, and directed, played and edited by a human.

## Pictures

| File | For |
| --- | --- |
| `*-wide-1280x720.jpg` | YouTube, a presentation, the top of a page |
| `*-itch-630x500.jpg` | The cover on itch.io (in double size, so it stays sharp) |
| `*-square-1080x1080.jpg` | Threads and Instagram |
| `*-link-1200x630.jpg` | The preview when somebody shares a link |
| `*-steam-920x430.jpg` | The header on Steam |
| `screenshot-1` to `6` | Screenshots, 1920 x 1080 |

There are three designs: `laptop`, `circles` and `chat`.

## Before it goes online

- The cars in the game have made-up names, but some of the pictures still look a lot like real models. That's usually fine for a free game, but it's good to know.
- The wallpapers are from Pexels. A line of thanks on the page is nice.
- Icons are from Lucide (ISC), and Pyodide (MPL-2.0) runs the database. Their licences are in the game already.

## The trailer

50 seconds, 60 frames per second, in 1920x1080 and 1080x1920. The videos themselves are too big for this repository, but everything they're made of is in `trailer/`:

- `trailer.html` is the film. Open it in a browser to watch it without sound (add `?w=1080&h=1920` for the tall one). All the texts are in there.
- `music.py` makes the music and the sounds: `python3 music.py music.wav`. They're made with sums, so there are no rights on them that belong to somebody else.
- `frames.cjs` draws the frames: `node frames.cjs h frames 60` (or `v`). Then put them together:

```bash
ffmpeg -framerate 60 -i frames/%05d.jpg -i music.wav -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" -c:v libx264 -crf 17 -af loudnorm=I=-14:TP=-1 -ar 48000 -c:a aac -b:a 256k -movflags +faststart -shortest trailer.mp4
```
