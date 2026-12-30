"""Makes public/vendor/pyodide/library.json: the parts of Python's standard library that the game uses, as plain source.

The full library is a 2.5 MB zip, and some hosts refuse to serve archives. Run this again after a Pyodide update:

    npm pack pyodide@314.0.8 && tar xzf pyodide-314.0.8.tgz
    python3 tools/make_library.py package/python_stdlib.zip

If the simulator starts to import something new, add it to MODULES. `node tests/play.cjs month` tells you if one is missing.
"""
import json
import sys
import zipfile
from pathlib import Path

MODULES = """
__future__ _collections_abc _colorize _opcode_metadata _py_warnings _pyodide/__init__ _pyodide/_base
_pyodide/_core_docs _pyodide/_future_helper _pyodide/_importhook _pyodide/docs_argspec _pyodide/docstring
_pyodide/jsbind _sitebuiltins _ssl _weakrefset abc annotationlib ast asyncio/__init__ asyncio/base_events
asyncio/base_futures asyncio/base_subprocess asyncio/base_tasks asyncio/constants asyncio/coroutines asyncio/events
asyncio/exceptions asyncio/format_helpers asyncio/futures asyncio/graph asyncio/locks asyncio/log asyncio/mixins
asyncio/protocols asyncio/queues asyncio/runners asyncio/selector_events asyncio/sslproto asyncio/staggered
asyncio/streams asyncio/subprocess asyncio/taskgroups asyncio/tasks asyncio/threads asyncio/timeouts
asyncio/transports asyncio/trsock asyncio/unix_events base64 bisect bz2 codecs codeop collections/__init__
compression/__init__ compression/_common/__init__ compression/_common/_streams compression/zstd/__init__
compression/zstd/_zstdfile concurrent/__init__ concurrent/futures/__init__ concurrent/futures/_base contextlib
contextvars copy copyreg dataclasses datetime dis encodings/__init__ encodings/aliases encodings/utf_8 enum fnmatch
functools genericpath glob heapq importlib/__init__ importlib/_abc importlib/_bootstrap
importlib/_bootstrap_external importlib/abc importlib/machinery importlib/util inspect io json/__init__ json/decoder
json/encoder json/scanner keyword linecache locale logging/__init__ lzma ntpath opcode operator os pathlib/__init__
pathlib/_os posixpath pyodide/__init__ pyodide/_package_loader pyodide/_state pyodide/code pyodide/common
pyodide/ffi/__init__ pyodide/webloop random re/__init__ re/_casefix re/_compiler re/_constants re/_parser reprlib
selectors shutil signal site socket sqlite3/__init__ sqlite3/dbapi2 ssl stat string/__init__ struct subprocess
tempfile textwrap threading token tokenize traceback types typing warnings weakref zipfile/__init__
zipfile/_path/__init__ zipfile/_path/glob zipimport
""".split()

if __name__ == "__main__":
    with zipfile.ZipFile(sys.argv[1]) as z:
        rows = [json.dumps([m + ".py", z.read(m + ".py").decode()]) for m in MODULES]
    target = Path(__file__).parent.parent / "public/vendor/pyodide/library.json"
    target.write_text("[\n" + ",\n".join(rows) + "\n]\n")
    print(len(rows), "modules,", round(target.stat().st_size / 1e6, 1), "MB")
