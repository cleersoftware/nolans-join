/* Talks to the worker that holds the warehouse. */
// Every month has two snapshots of the warehouse: its first day and its last day. M.days says how many days each one holds.
let W=null,n=0;const waiting=new Map;
const call=(what,...args)=>new Promise((ok,no)=>{
 if(!W){W=new Worker('js/worker.js',{type:'module'});W.onmessage=({data:d})=>{const w=waiting.get(d.id);waiting.delete(d.id);w&&(d.error?w[1](Error(d.error)):w[0](d.ok))};
  W.onerror=e=>{for(const w of waiting.values())w[1](Error(e.message||'The warehouse could not start in this browser'));waiting.clear();W=null}}
 waiting.set(++n,[ok,no]);W.postMessage({id:n,what,args})});
const key=snap=>[S.branch,M.days[snap-1],S.name].join('|');
// The first warehouse also tells which orders the clients will write about: they are different in every branch.
const open=async snap=>{const s=S,k=key(snap);await call('build',k,S.branch,M.days[snap-1],S.name||'New Intern',!!M.limited&&snap===1);if(snap===1&&!s.facts){s.facts=await call('facts',k,S.month);if(s===S){save();rounds();S.scene==='desk'&&!S.open&&['Mail','Chat'].includes(S.app)&&$('#cover').hidden?inbox(S.app):arrivals()}}};
let lent=false;
/* The stock market lies next to the warehouse as four tables. It's only fetched when a query mentions it, and again when a day has gone by. */
const ticker=async(snap,sql)=>{if(!EXCHANGE||!/market_/i.test(sql))return;const day=S.stocks.seed+'|'+now();if(await call('marketday',key(snap))!==day)await call('market',key(snap),day,JSON.stringify(marketTables()))};
const lend=async(snap,list=S.myviews)=>{if(!lent&&!list.length)return{};lent=true;await ticker(snap,JSON.stringify(list));return call('views',key(snap),JSON.stringify(list))};
const ask=(snap,sql,fields='{}')=>open(snap).then(()=>ticker(snap,sql)).then(()=>lend(snap)).then(()=>call('query',key(snap),sql,fields));
const one=async(snap,sql)=>{const r=await ask(snap,sql);if(r.error)throw Error(r.error);return r.rows[0]?.[0]};
