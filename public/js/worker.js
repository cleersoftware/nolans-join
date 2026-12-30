/* Builds the warehouse on this device and answers queries. Runs beside the page, so the page never freezes. */
import {loadPyodide} from '../vendor/pyodide/pyodide.mjs';
const get=async f=>{const r=await fetch(new URL('../'+f,import.meta.url));if(!r.ok)throw Error('Could not load '+f);return r.json()};
/* Pyodide wants its standard library as a zip, so make one here from plain source: an uncompressed zip is only headers and files. */
const crcs=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0});
const crc=b=>{let c=~0;for(const x of b)c=crcs[(c^x)&255]^(c>>>8);return~c>>>0};
function zip(files){const enc=new TextEncoder,parts=[],list=[];let at=0;
 const num=(...v)=>{const b=new DataView(new ArrayBuffer(v.reduce((t,[,n])=>t+n,0)));let o=0;for(const[x,n]of v){n===2?b.setUint16(o,x,true):b.setUint32(o,x,true);o+=n}return new Uint8Array(b.buffer)};
 for(const[path,text]of files){const name=enc.encode(path),body=enc.encode(text),same=[[20,2],[0,2],[0,2],[0,2],[0x5C21,2],[crc(body),4],[body.length,4],[body.length,4],[name.length,2],[0,2]];
  const head=num([0x04034b50,4],...same);parts.push(head,name,body);list.push(num([0x02014b50,4],[20,2],...same,[0,2],[0,2],[0,2],[0,4],[at,4]),name);at+=head.length+name.length+body.length}
 const size=list.reduce((t,b)=>t+b.length,0);return new Blob([...parts,...list,num([0x06054b50,4],[0,2],[0,2],[files.length,2],[files.length,2],[size,4],[at,4],[0,2])])}
const boot=async()=>loadPyodide({indexURL:new URL('../vendor/pyodide/',import.meta.url).href,stdLibURL:URL.createObjectURL(zip(await get('vendor/pyodide/library.json')))});
/* Finished warehouses are kept in this browser, so each one is only built once. The last two are enough. Without room it simply builds again. */
const shelf=async(what,name,value)=>{try{
 const db=await new Promise((ok,no)=>{const r=indexedDB.open('nolans-join',1);r.onupgradeneeded=()=>r.result.createObjectStore('warehouses');r.onsuccess=()=>ok(r.result);r.onerror=no});
 const run=(mode,f)=>new Promise((ok,no)=>{const t=db.transaction('warehouses',mode),r=f(t.objectStore('warehouses'));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=no});
 if(what==='get')return await run('readonly',s=>s.get(name));
 const old=(await run('readonly',s=>s.getAllKeys())).filter(k=>k!==name),last=await run('readonly',s=>s.get('last'));
 for(const k of old)if(k!==last&&k!=='last')await run('readwrite',s=>s.delete(k));
 await run('readwrite',s=>{s.put(name,'last');return s.put(value,name)})}catch{}};
const start=(async()=>{const[py,files]=await Promise.all([boot(),get('warehouse.json')]);
 py.FS.mkdirTree('/game/warehouse');for(const[name,text]of files)py.FS.writeFile('/game/warehouse/'+name,text);
 py.runPython(`
import contextlib, io, json, os, sqlite3, sys, time, traceback
sys.path.insert(0, "/game")
from warehouse import Config, generate, schema, story

LIMITED, LENT = set(), {}                                         # which of the player's views a warehouse already knows
DB, FACTS, PATHS = {}, {}, {}

def room(key):
    """A place for one more warehouse. Only this one and the one before it stay in memory."""
    while len(DB) > 1:
        old = next(iter(DB))
        DB.pop(old).close()
        os.unlink(PATHS.pop(old))
    PATHS[key] = f"/game/{key.replace('|', '-').encode().hex()[:60]}.sqlite3"
    return PATHS[key]

def ready(key):
    return key in DB

def build(key, branch, days, player, limited):
    path = room(key)
    generate(Config.from_dict(story.settings(branch, days)), path)
    story.add_people(path, player)
    FACTS[key] = story.add_cases(path)
    unlock(key, limited)
    return json.dumps(FACTS[key])

def adopt(key, limited, told):
    """A warehouse that was built before and kept on this device."""
    FACTS[key] = json.loads(told)
    unlock(key, limited)

def unlock(key, limited):
    path = PATHS[key]
    con = sqlite3.connect(f"file:{path}?mode=ro", uri=True)      # really read-only: SQLite refuses every change
    if limited:
        story.limit_access(con)
    con.set_authorizer(story.only_reading(limited))
    LENT.pop(key, None)
    MARKET.pop(key, None)
    if limited:
        LIMITED.add(key)
    DB[key] = con

MARKET = {}
def marketday(key):
    con = DB[key]
    there = con.execute("SELECT COUNT(*) FROM sqlite_temp_master WHERE type = 'table' AND name LIKE 'market%'").fetchone()[0]
    return json.dumps(MARKET.get(key) if there == 4 else None)

def market(key, day, told):
    """The player's stock market, in temporary tables beside the warehouse."""
    con, data = DB[key], json.loads(told)
    con.set_authorizer(None)
    try:
        for name, columns in (("companies", "company_id INTEGER PRIMARY KEY, name TEXT, about TEXT"), ("prices", "day_no INTEGER, day TEXT, company_id INTEGER, price REAL, volume INTEGER"),
                              ("news", "news_id INTEGER PRIMARY KEY, day_no INTEGER, day TEXT, company_id INTEGER, kind TEXT, reporter TEXT, headline TEXT, rumour_id INTEGER, effect_pct REAL"),
                              ("reports", "month TEXT, day_no INTEGER, company_id INTEGER, sales INTEGER, customers INTEGER")):
            con.execute(f"DROP TABLE IF EXISTS temp.market_{name}")
            con.execute(f"CREATE TEMP TABLE market_{name} ({columns})")
            con.executemany(f"INSERT INTO temp.market_{name} VALUES ({','.join('?' * (columns.count(',') + 1))})", data[name])
        con.execute("CREATE INDEX temp.market_by_company ON market_prices (company_id, day_no, price, volume)")
        con.execute("CREATE INDEX temp.market_by_day ON market_prices (day_no, company_id, price)")
        con.commit()
    finally:
        con.set_authorizer(story.only_reading(key in LIMITED))
    MARKET[key] = day
    LENT.pop(key, None)                                          # a view on the market may only work from now on
    return "true"

def views(key, wanted):
    """The player's own views. They are temporary, so nothing in the warehouse changes. Returns what is wrong with them, if anything."""
    if key in LENT and LENT[key][0] == wanted:
        return LENT[key][1]
    con, wrong = DB[key], {}
    con.set_authorizer(None)
    try:
        for (name,) in con.execute("SELECT name FROM sqlite_temp_master WHERE type = 'view' AND name NOT IN ('transactions', 'v_transactions')").fetchall():
            con.execute(f'DROP VIEW temp."{name}"')
        for v in json.loads(wanted):
            try:
                con.execute(f'CREATE TEMP VIEW "{v["name"]}" AS {v["sql"].strip().rstrip(";")}')
                con.execute(f'SELECT * FROM "{v["name"]}" LIMIT 1').fetchall()
            except sqlite3.Error as e:
                wrong[v["name"]] = str(e)
    finally:
        con.set_authorizer(story.only_reading(key in LIMITED))
    LENT[key] = wanted, json.dumps(wrong)
    return LENT[key][1]

def query(key, sql, fields="{}", limit=300, seconds=8):
    con, begin = DB[key], time.monotonic()
    steps = 0                                                    # how hard SQLite had to work: the same on every computer
    def watch():
        nonlocal steps
        steps += 1
        return time.monotonic() - begin > seconds
    con.set_progress_handler(watch, 20000)
    try:
        cur = con.execute(sql, json.loads(fields))
        if cur.description is None:
            return json.dumps({"columns": [], "rows": []})
        rows = cur.fetchmany(limit + 1)
        return json.dumps({"columns": [d[0] for d in cur.description], "rows": [[f"<{len(v)} bytes>" if isinstance(v, bytes) else v for v in r] for r in rows[:limit]],
                           "more": len(rows) > limit, "steps": steps, "ms": round((time.monotonic() - begin) * 1000, 1)})
    except (sqlite3.Error, sqlite3.Warning, ValueError) as e:
        text = str(e)
        if "interrupted" in text:
            text = "This query took longer than 8 seconds, so it was stopped. Is a join missing its ON?"
        return json.dumps({"error": text})
    finally:
        con.set_progress_handler(None, 0)

def python(key, code, seconds=8):
    """Runs what the player wrote. ask("SELECT ...") gives them the rows of a query."""
    con, begin, out, walks = DB[key], time.monotonic(), io.StringIO(), []
    def draw(run, tunnels=(1, 25)):
        walks.append([[[int(a), int(b)] for a, b in run], [int(t) for t in tunnels]])
    def slow(frame, event, arg):
        if time.monotonic() - begin > seconds:
            raise TimeoutError("This ran for more than 8 seconds, so it was stopped. Is there a loop that never ends?")
        return slow
    def ask(sql):
        return con.execute(sql).fetchall()
    try:
        program = compile(code, "your code", "exec")
        with contextlib.redirect_stdout(out):
            sys.settrace(slow)
            try:
                exec(program, {"ask": ask, "draw": draw, "__name__": "__main__"})
            finally:
                sys.settrace(None)
        return json.dumps({"out": out.getvalue()[:20000], "walk": walks[-1] if walks else None, "ms": round((time.monotonic() - begin) * 1000, 1)})
    except BaseException as e:
        line = next((f.lineno for f in reversed(traceback.extract_tb(e.__traceback__)) if f.filename == "your code"), getattr(e, "lineno", None))
        return json.dumps({"out": out.getvalue()[:20000], "error": f"{type(e).__name__}{f' on line {line}' if line else ''}: {getattr(e, 'msg', None) or e}"})

def facts(key, month):
    return json.dumps(FACTS[key][str(month)])

def tables(key=None):
    con = DB.get(key)
    ready = [[v, f"Ready-made: {about}", [[d[0], ""] for d in con.execute(f"SELECT * FROM {v} LIMIT 0").description]] for v, (about, _) in schema.VIEWS.items()] if con else []
    return json.dumps([[t.name, t.about, [[c.name, c.about] for c in t.columns]] for t in schema.TABLES if t.name != "dataset_info"]
                      + (story.extra_tables(con) if con else []) + ready)
`);
 const f=n=>py.globals.get(n),version=crc(new TextEncoder().encode(JSON.stringify(files)));
 return{build:async(key,branch,days,player,limited)=>{if(f('ready')(key))return;const name=key+'|'+version,kept=await shelf('get',name);
  if(kept){py.FS.writeFile(f('room')(key),kept.bytes);f('adopt')(key,limited,kept.told);return}
  const told=f('build')(key,branch,days,player,limited);await shelf('put',name,{told,bytes:py.FS.readFile(py.globals.get('PATHS').get(key))})},query:py.globals.get('query'),views:py.globals.get('views'),market:py.globals.get('market'),marketday:py.globals.get('marketday'),facts:py.globals.get('facts'),python:py.globals.get('python'),tables:py.globals.get('tables')}})();
start.catch(()=>{});
let line=Promise.resolve();
onmessage=({data:{id,what,args}})=>{line=line.then(async()=>{try{const f=await start,r=await f[what](...args);postMessage({id,ok:typeof r==='string'?JSON.parse(r):true})}catch(e){postMessage({id,error:String(e.message||e).trim().split('\n').pop()})}})};
