# Licences

The code and the texts of Nolan's Join are under the [MIT licence](LICENSE). Two things are not:

## Pictures

The pictures and screenshots in `public/people/`, `public/shop/`, `public/walls/`, `docs/` and `desktop/` are **not** under the MIT licence.

- Wallpapers in `public/walls/` are from [Pexels](https://www.pexels.com) and fall under the [Pexels licence](https://www.pexels.com/license/). Thank you to the photographers.
- The portraits and many of the other pictures were made with AI tools. They are here to play and build the game with.

Product names and designs that you may recognise in a picture belong to their owners, who have nothing to do with this game.

## Other people's work

| What | Where | Licence |
| --- | --- | --- |
| [Pyodide](https://github.com/pyodide/pyodide) 314.0.8, unchanged. The source is at that link, under the tag `314.0.8`. | `public/vendor/pyodide/` | [MPL-2.0](public/vendor/pyodide/LICENSE) |
| Parts of the standard library of [Python](https://www.python.org) 3.14, and a few modules of Pyodide (MPL-2.0) | `public/vendor/pyodide/library.json` | [PSF](public/vendor/python-LICENSE) |
| Icons from [Lucide](https://lucide.dev) | `public/js/icons.js` | [ISC and MIT](public/vendor/lucide-LICENSE) |
| [Data factory](https://github.com/cleersoftware/datafactory), changed | `warehouse/` | [MIT](warehouse/LICENSE) |

The desktop app also contains Python, [pywebview](https://pywebview.flowrl.com) (BSD) and the packages it needs. Their licences are inside the app.
On Linux it uses [PySide6 and Qt](https://doc.qt.io/qtforpython-6/) under the [LGPL-3.0](desktop/PySide6-LICENSE). They are separate files in
the app's folder, so you can replace them with your own version.
