/* The stock market. Every career has its own: the companies and the news come from market.json, a seed decides what happens.
   It looks random, but it isn't completely. SPOILER, the habits that can be found in the data (which company has which one differs per career):
   - three companies follow another one, always the same number of days later
   - three go up and down in slow waves
   - with three, the price follows the sales figures, some weeks after they come out
   - with four, there's a lot of trading in the days before good news
   - and one of the four reporters is usually right, while another one hardly ever is
   The rest is noise, and so are most of the things that look like a pattern. */

/* ---------- making a market: no page needed, so tests can run it as well ---------- */
const dice=seed=>{let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
const seedOf=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
const shuffled=(l,r)=>{l=[...l];for(let i=l.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[l[i],l[j]]=[l[j],l[i]]}return l};
const PAST=20;                                                   // months of history before the game begins, so there's something to look at
function buildMarket(data,seed){
 const days=[];for(let d=new Date(Date.UTC(2025,0,1)),end=Date.UTC(2028,8,8);d<=end;d.setUTCDate(d.getUTCDate()+1))if(d.getUTCDay()%6)days.push(d.toISOString().slice(0,10));
 const starts=Array.from({length:PAST+24},(_,m)=>{const iso=new Date(Date.UTC(2025,m,1)).toISOString().slice(0,10);return days.findIndex(d=>d>=iso)}),firsts=starts.slice(PAST),N=days.length;
 const r=dice(seedOf(seed+'|calendar')),ids=shuffled(data.companies.map(c=>c.id),r),habit={follow:{},wave:{},value:{},loud:new Set(ids.slice(12,16))};
 for(let k=0;k<3;k++){habit.follow[ids[k]]={leader:ids[k+3],lag:7+Math.floor(r()*8)};habit.wave[ids[k+6]]={length:48+r()*36,height:.13+r()*.07,start:r()*6.283};habit.value[ids[k+9]]=true}
 const right=Object.fromEntries(shuffled(data.reporters,r).map((x,k)=>[x,[.74,.54,.44,.24][k]])),luck={.74:1.35,.54:1.05,.44:.8,.24:.45};habit.reporters=right;
 /* the news: the big rumours once each, spread over the two years. And small ones all the time, from long before you started */
 const news=[],push={},loud={},add=(id,day,v)=>{if(day<N)(push[id]=push[id]||{})[day]=(push[id][day]||0)+v};
 const plan=Array.from({length:24},()=>[]);
 for(const x of shuffled(data.companies.flatMap(c=>c.events.map((e,k)=>({c,e,k}))),r)){const free=plan.map((l,m)=>[l.length+r()*.9+(l.some(y=>y.c===x.c)?99:0),m]).sort((a,b)=>a[0]-b[0]);plan[free[0][1]].push(x)}
 const rumour=(c,day,text,d,won,times,after,by)=>{const at=day+4+Math.floor(d()*13),over=1+Math.floor(d()*3);for(let n=0;n<over;n++)add(c.id,at+n,Math.log(times)/over);
  if(won&&habit.loud.has(c.id)&&d()<.85)for(let n=1,l=2+Math.floor(d()*3);n<=l;n++)(loud[c.id]=loud[c.id]||{})[at-n]=1.9+d()*1.6;
  const one={day,kind:'rumour',id:c.id,by,text};news.push(one,{day:at+over-1,kind:won?'up':'down',id:c.id,by,text:after,times,of:one})};
 plan.forEach((l,m)=>l.forEach(({c,e,k})=>{const d=dice(seedOf([seed,c.id,k].join())),by=data.reporters[Math.floor(d()*4)],won=d()<Math.min(.9,e.chance*luck[right[by]]),[lo,hi]=won?e.up:e.down;rumour(c,firsts[m],e.news,d,won,lo*(hi/lo)**d(),won?e.won:e.lost,by)}));
 for(let m=0;m<PAST+24;m++){const d=dice(seedOf(seed+'|small'+m));for(let k=0;k<4;k++){const c=data.companies[Math.floor(d()*data.companies.length)],t=data.small[Math.floor(d()*data.small.length)],by=data.reporters[Math.floor(d()*4)],won=d()<right[by],day=starts[m]+Math.floor(d()*12);rumour(c,day,t.news.replace('{name}',c.name),d,won,won?1.05+d()*.1:.89+d()*.07,(won?t.won:t.lost).replace('{name}',c.name),by)}}
 /* sales figures, on the first of every month */
 const reports=[];for(const c of data.companies){const d=dice(seedOf([seed,c.id,'sales'].join())),bell=()=>Math.sqrt(-2*Math.log(1-d()))*Math.cos(2*Math.PI*d());let sales=400+d()*3000;
  starts.forEach((s,m)=>{const step=.004+.075*bell();sales*=Math.exp(step);reports.push({day:s,id:c.id,sales:Math.round(sales),customers:Math.round(sales*(38+8*bell()))});if(habit.value[c.id]&&m){const wait=4+Math.floor(d()*5);for(let n=0;n<18;n++)add(c.id,s+wait+n,step*1.35/18)}})}
 /* the prices: a bit of trend, a lot of noise, and a habit. The followers come last, because they need to see the others first */
 const prices={},volume={},steps={};
 for(const c of[...data.companies].sort((a,b)=>!!habit.follow[a.id]-!!habit.follow[b.id])){
  const d=dice(seedOf([seed,c.id,'price'].join())),bell=()=>Math.sqrt(-2*Math.log(1-d()))*Math.cos(2*Math.PI*d()),w=habit.wave[c.id],f=habit.follow[c.id],still=f?.6:habit.value[c.id]?.6:1,trend=(c.trend+bell()*.12)/252,line=[],vol=[],own=[];let at=w?.start,speed=1,tall=1,was=w?Math.sin(at)*w.height:0,p=c.price*(.8+d()*.4),usual=20000+d()*180000;
  days.forEach((_,n)=>{let step=trend+(w?Math.max(.018,c.wild):c.wild*still)*bell()+(push[c.id]?.[n]||0);
   if(w){at+=6.283/w.length*speed;if(at>6.283){at-=6.283;speed=.7+d()*.75;tall=.45+d()*.95}const is=Math.sin(at)*w.height*tall;step+=is-was;was=is} // no two waves are the same length or height
   if(f&&n>=f.lag)step+=Math.max(-.7,Math.min(.7,steps[f.leader][n-f.lag]))*.6;
   if(d()<.0022&&n>5){const up=d()<.5,calm=Math.min(1,c.wild/.015),times=(up?(d()<.05?3+d()*3:1.15+d()*.4):.6+d()*.25)**calm;step+=Math.log(times);news.push({day:n,kind:up?'up':'down',id:c.id,times,text:(l=>l[Math.floor(d()*l.length)])(up?data.surprise_up:data.surprise_down).replace('{name}',c.name).replace('{n}',Math.round(Math.abs(times-1)*100))})}
   p=Math.max(.01,p*Math.exp(step));own.push(step);line.push(Math.round(p*100)/100);vol.push(Math.round(usual*Math.exp(.28*bell())*(1+Math.min(3,Math.abs(step)*9))*(loud[c.id]?.[n]||(d()<.012?2+d():1))))});
  prices[c.id]=line;volume[c.id]=vol;steps[c.id]=own}
 news.sort((a,b)=>a.day-b.day);news.forEach((x,k)=>x.nr=k+1);
 return{days,firsts,starts,prices,volume,reports,news,habit}}
if(typeof module!=='undefined')module.exports={buildMarket};

/* ---------- your side of it ---------- */
const PAGES={},AFTER={};                                          // the websites in the browser, and what makes their buttons work
let TRADE,EXCHANGE;

async function openExchange(){
 if(!TRADE){const r=await fetch('market.json');if(!r.ok)throw Error('No market');TRADE=await r.json()}M.items.push(...[...TRADE.moments,...SHOP.moments].filter(x=>M.people[x.from]&&S.month<=(x.until||24)).filter(x=>!S.finished.includes(x.id)||S.pop===x.id||S.open===x.id));Object.assign(M.gifts,TRADE.gifts,SHOP.gifts); // some chats don't belong to a month, but to what you own
 if(S.stocks&&S.stocks.v!==2){S.money=cents(S.money+Object.values(S.stocks.own).reduce((t,x)=>t+x.paid,0));S.stocks=null} // shares from the very first market: you get back what you paid
 if(!S.stocks)S.stocks={v:2,seed:Math.random().toString(36).slice(2),own:{},log:[],told:-1,seen:0};
 if(EXCHANGE?.seed!==S.stocks.seed)EXCHANGE={seed:S.stocks.seed,...buildMarket(TRADE,S.stocks.seed)}}
/* The same market as tables, up to today and not a day further. engine.js puts them next to the warehouse when a query asks for them. */
function marketTables(){
 const n=now(),d=EXCHANGE.days,ids=TRADE.companies.map(c=>c.id),nr=Object.fromEntries(ids.map((x,k)=>[x,k+1])),news=EXCHANGE.news.filter(x=>x.day<=n);
 return{companies:TRADE.companies.map((c,k)=>[k+1,c.name,c.about]),prices:ids.flatMap(id=>EXCHANGE.prices[id].slice(0,n+1).map((p,k)=>[k+1,d[k],nr[id],p,EXCHANGE.volume[id][k]])),
  news:news.map(x=>[x.nr,x.day+1,d[x.day],nr[x.id],x.kind==='rumour'?'rumour':x.of?'result':'surprise',x.by||null,x.text,x.of?.nr||null,x.times?Math.round((x.times-1)*1000)/10:null]),reports:EXCHANGE.reports.filter(x=>x.day<=n).map(x=>[d[x.day].slice(0,7),x.day+1,nr[x.id],x.sales,x.customers])}}
const STOCKTABLES=[['market_companies','The companies on the stock market.',[['company_id','Number of the company'],['name','What it\'s called'],['about','What it does']]],
 ['market_prices','One line per company per trading day, up to today.',[['day_no','Trading day, counted from 1. Weekends don\'t count, so day_no - 5 is a week ago'],['day','The date'],['company_id','Which company'],['price','Price at the end of the day'],['volume','How many shares changed hands']]],
 ['market_news','Everything that was in The Daily Pallet.',[['news_id','Number of the article'],['day_no','Trading day'],['day','The date'],['company_id','Which company'],['kind','rumour, result (of a rumour) or surprise'],['reporter','Who wrote it'],['headline','What it said'],['rumour_id','With a result: the news_id of the rumour'],['effect_pct','With a result or a surprise: what it did to the price, in percent']]],
 ['market_reports','Sales figures. They come out on the first trading day of the month.',[['month','The month, like 2027-02'],['day_no','Trading day on which they came out'],['company_id','Which company'],['sales','Sales, in thousands'],['customers','How many customers']]]];
const FEE=.005;                                                  // Up & Down keeps half a percent of everything you buy or sell
const firm=id=>TRADE.companies.find(c=>c.id===id);
const now=()=>{const t=today(),d=EXCHANGE.days;let n=d.length-1;while(n>0&&d[n]>t)n--;return n};
const priceOf=(id,n=now())=>EXCHANGE.prices[id][n],holding=()=>Object.entries(S.stocks.own).reduce((t,[id,x])=>t+x.n*priceOf(id),0),wealth=()=>EXCHANGE&&M?S.money+holding():S.money;
const known=()=>EXCHANGE.news.filter(x=>x.day<=now()),fresh2=()=>S.month>1||S.paid?known().filter(x=>x.day>=EXCHANGE.firsts[S.month-1]).length:0;
const percent=x=>`${x>=0?'▲':'▼'} ${Math.abs(x*100).toLocaleString('en-GB',{maximumFractionDigits:Math.abs(x)<.1?1:0})}%`,tone=x=>x>=0?'rise':'fall';
const cents=v=>Math.round(v*100)/100;
function trade(id,sum){                                          // more than zero buys, less than zero sells
 const p=priceOf(id),n=now(),x=S.stocks.own[id]||{n:0,paid:0,since:n};
 if(sum>0){sum=Math.min(sum,S.money);if(!(sum>=1))return false;const k=sum*(1-FEE)/p;x.n+=k;x.paid+=sum;S.money=cents(S.money-sum);S.stocks.own[id]=x;S.stocks.log.push([n,id,k]);if(!S.flags.includes('trader'))S.flags.push('trader')}
 else{const part=Math.min(1,-sum/(x.n*p));if(!(part>0))return false;const out=x.n*part;S.money=cents(S.money+out*p*(1-FEE));x.paid*=1-part;x.n-=out;S.stocks.log.push([n,id,-out]);if(part===1||x.n*p<.01)delete S.stocks.own[id]}
 rich();save();return true}
const rich=()=>{if(wealth()>=1e6&&!S.flags.includes('millionaire'))S.flags.push('millionaire')};
/* When a day goes by: something about your own shares, or a new newspaper. */
function bell2(){
 if(!EXCHANGE||S.last||S.month<2&&!S.paid)return;const n=now(),from=S.stocks.told;if(n<=from)return;S.stocks.told=n;rich();
 const mine=EXCHANGE.news.filter(x=>x.day>from&&x.day<=n&&x.times&&S.stocks.own[x.id]&&x.day>S.stocks.own[x.id].since).sort((a,b)=>Math.abs(Math.log(b.times))-Math.abs(Math.log(a.times)))[0];
 if(mine)toast(ic('trending-up',22),`${esc(firm(mine.id).name)} ${percent(mine.times-1)}`,esc(mine.text),()=>{if(['desk','work'].includes(S.scene)){S.page.stock=mine.id;web('market')}},9000);
 else if(from<EXCHANGE.firsts[S.month-1]){const r=EXCHANGE.news.find(x=>x.kind==='rumour'&&x.day===EXCHANGE.firsts[S.month-1]);if(r)toast(ic('newspaper',22),'The Daily Pallet is out',esc(r.text),()=>{if(['desk','work'].includes(S.scene))web('news')},9000)}save()}

/* ---------- charts ---------- */
const spark=(line,up)=>{const lo=Math.min(...line),hi=Math.max(...line)||1,y=v=>26-(v-lo)/(hi-lo||1)*24;return`<svg class="spark ${up?'rise':'fall'}" viewBox="0 0 110 28" preserveAspectRatio="none" aria-hidden="true"><polyline points="${line.map((v,k)=>`${(k*110/Math.max(1,line.length-1)).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/></svg>`};
const nice=v=>v>=1e6?(v/1e6).toFixed(v>=1e7?0:1)+'m':v>=1e4?Math.round(v/1e3)+'k':v>=100?Math.round(v).toLocaleString('en-GB'):v.toFixed(v<10?2:0);
function bigChart(line,from,marks=[],what='Price',volume){              // one line, its scale on the left, and what happened as dots
 const W=small()?400:760,H=small()?230:270,L=52,B=24,lo0=Math.min(...line),hi0=Math.max(...line),pad=(hi0-lo0||hi0||1)*.08,lo=Math.max(0,lo0-pad),hi=hi0+pad,x=k=>L+k*(W-L-10)/Math.max(1,line.length-1),y=v=>H-B-(v-lo)/(hi-lo)*(H-B-12),day=k=>date(EXCHANGE.days[from+k],{day:'numeric',month:'short',year:'2-digit'}),pts=line.map((v,k)=>`${x(k).toFixed(1)},${y(v).toFixed(1)}`).join(' '),up=line.at(-1)>=line[0];
 return`<div class="stockchart ${up?'rise':'fall'}" data-line="${line.join()}" data-from="${from}" data-w="${W}"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${what} from ${euro(line[0])} on ${day(0)} to ${euro(line.at(-1))} on ${day(line.length-1)}">${[0,.5,1].map(q=>{const v=lo+(hi-lo)*q;return`<path class="grid" d="M${L} ${y(v)}H${W-10}"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end">€${nice(v)}</text>`}).join('')}<polygon class="under" points="${x(0)},${H-B} ${pts} ${x(line.length-1)},${H-B}"/><polyline points="${pts}"/>${marks.filter(m=>m.day>=from&&m.day-from<line.length).map(m=>`<circle class="mark ${m.kind}" data-text="${esc(m.text)}" data-k="${m.day-from}" cx="${x(m.day-from)}" cy="${y(line[m.day-from])}" r="5"/>`).join('')}${volume?volume.map((v,k)=>`<rect class="vol" x="${(x(k)-Math.max(.4,(W-L-10)/line.length*.35)).toFixed(1)}" y="${(H-B-v/Math.max(...volume)*(H-B)*.24).toFixed(1)}" width="${Math.max(.8,(W-L-10)/line.length*.7).toFixed(1)}" height="${(v/Math.max(...volume)*(H-B)*.24).toFixed(1)}"/>`).join(''):''}<path class="hair" d="M0 12V${H-B}"/><text x="${L}" y="${H-5}">${day(0)}</text><text x="${W-10}" y="${H-5}" text-anchor="end">${day(line.length-1)}</text></svg><div class="tip" hidden></div></div>`}
function hoverChart(el){
 if(!el)return;const line=el.dataset.line.split(',').map(Number),from=+el.dataset.from,W=+el.dataset.w,svg=el.querySelector('svg'),tip=el.querySelector('.tip'),hair=el.querySelector('.hair'),marks=[...el.querySelectorAll('.mark')];
 el.onpointermove=e=>{const b=svg.getBoundingClientRect(),px=(e.clientX-b.left)/b.width*W,k=Math.max(0,Math.min(line.length-1,Math.round((px-52)/((W-62)/Math.max(1,line.length-1))))),x=52+k*(W-62)/Math.max(1,line.length-1),near=marks.find(m=>Math.abs(m.getAttribute('cx')-x)<9);
  hair.setAttribute('transform',`translate(${x})`);hair.style.opacity=1;tip.hidden=false;tip.innerHTML=`<b>${euro(line[k])}</b> ${date(EXCHANGE.days[from+k],{day:'numeric',month:'long',year:'numeric'})}${near?`<span>${esc(near.dataset.text)}</span>`:''}`;tip.style.left=Math.max(0,Math.min(b.width-tip.offsetWidth,x/W*b.width-tip.offsetWidth/2))+'px'};
 el.onpointerleave=()=>{tip.hidden=true;hair.style.opacity=0}}

/* ---------- two websites: the market and the newspaper ---------- */
const RANGE=[['1M',21],['6M',126],['1Y',252],['All',9999]];
const change=(id,back)=>{const n=now(),l=EXCHANGE.prices[id];return l[n]/l[Math.max(0,n-back)]-1};
function worthLine(){                                            // what your shares were worth, day by day, since the first one
 const log=S.stocks.log;if(!log.length)return null;const from=log[0][0],n=now(),out=[];for(let d=from;d<=n;d++){const own={};for(const[at,id,k]of log)if(at<=d)own[id]=(own[id]||0)+k;out.push(cents(Object.entries(own).reduce((t,[id,k])=>t+Math.max(0,k)*priceOf(id,d),0)))}return{from,line:out}}
PAGES.market=()=>{
 const id=S.page.stock,c=id&&firm(id),n=now();
 if(c){const own=S.stocks.own[id],p=priceOf(id),range=S.page.range||'6M',from=Math.max(0,n-RANGE.find(r=>r[0]===range)[1]),line=EXCHANGE.prices[id].slice(from,n+1),told=known().filter(x=>x.id===id),win=own&&own.n*p/own.paid-1;
  return`<button class="plain" data-stock="">${ic('arrow-left',15)}All companies</button><div class="stockhead"><div><h3>${esc(c.name)}</h3><p>${esc(c.about)}</p></div><div><b>${euro(p)}</b><span class="${tone(line.at(-1)/line[0]-1)}">${percent(line.at(-1)/line[0]-1)}<small> ${range==='All'?'since January 2025':range}</small></span></div></div>
  <div class="seg ranges">${RANGE.map(([r])=>`<button data-range="${r}" aria-pressed="${r===range}">${r}</button>`).join('')}</div>${bigChart(line,from,told.filter(x=>x.times),'Price',EXCHANGE.volume[id].slice(from,n+1))}<p class="legend"><i></i>Price<i class="v"></i>Shares sold that day<i class="m"></i>News</p>
  <div class="deal"><form id="buyform"><h4>Buy</h4><label>For how much? You have ${euro(S.money)}<input id="sum" inputmode="decimal" placeholder="€" autocomplete="off"></label><div class="tones">${[100,500,1000,5000].filter(x=>x<=S.money).map(x=>`<button type="button" class="chip" data-sum="${x}">€${x.toLocaleString('en-GB')}</button>`).join('')}<button type="button" class="chip" data-sum="${Math.max(0,S.money)}">Everything</button></div><button ${S.money<1?'disabled':''}>Buy</button><small>Up & Down keeps half a percent of everything you buy or sell.</small><p class="r" aria-live="polite"></p></form>
  <div><h4>Yours</h4>${own?`<p class="have"><b>${euro(own.n*p)}</b><span class="${tone(win)}">${percent(win)}</span></p><p>${own.n.toLocaleString('en-GB',{maximumFractionDigits:2})} shares. You paid ${euro(own.paid)}.</p><div class="acts start"><button class="alt" data-sell=".5">Sell half</button><button data-sell="1">Sell all</button></div>`:'<p>Nothing yet.</p>'}</div></div>
  ${told.length?`<h4>In the news</h4><ul class="headlines">${told.slice(-6).reverse().map(x=>`<li><time>${date(EXCHANGE.days[x.day],SHORT)}</time><span>${esc(x.text)}</span>${x.times?`<em class="${tone(x.times-1)}">${percent(x.times-1)}</em>`:`<em>${esc(x.by)}</em>`}</li>`).join('')}</ul>`:''}`}
 const total=holding(),paid=Object.values(S.stocks.own).reduce((t,x)=>t+x.paid,0),w=worthLine(),mine=x=>S.stocks.own[x.id]?S.stocks.own[x.id].n*priceOf(x.id):0,list=[...TRADE.companies].sort((a,b)=>mine(b)-mine(a));
 return`${S.stocks.log.length?`<div class="stockhead"><div><small>Your shares</small><b class="huge">${euro(total)}</b></div>${paid?`<div><span class="${tone(total/paid-1)}">${percent(total/paid-1)}</span><small>${total>=paid?'+':'-'}${euro(Math.abs(total-paid))} since you bought them</small></div>`:''}</div>${w&&w.line.length>3?bigChart(w.line,w.from,[],'Your shares'):''}`:'<p>Buy a small piece of a company. If it goes up, you\'re a genius. If it goes down, it was the market.</p>'}
 <div class="analyse">${ic('database',22)}<p><b>It only looks like luck.</b> Every price, every article and every sales figure since January 2025 is in our database, in the tables that start with market_. Most of it is noise. Some of it isn't.</p><button data-analyse>Analyse it</button></div>
 <ul class="stocks">${list.map(x=>{const v=mine(x),q=change(x.id,21);return`<li><button data-stock="${x.id}"><span class="who"><b>${esc(x.name)}</b><small>${esc(x.about)}</small></span>${spark(EXCHANGE.prices[x.id].slice(Math.max(0,n-63),n+1),q>=0)}<span class="price"><b>${euro(priceOf(x.id))}</b><small class="${tone(q)}">${percent(q)}</small></span><span class="own">${v?`${euro(v)}<small>yours</small>`:''}</span></button></li>`}).join('')}</ul><p>The percentage is for the last month. You can lose everything here.</p>`};
PAGES.news=()=>{
 const first=EXCHANGE.firsts[S.month-1],all=known(),rumours=all.filter(x=>x.day>=first&&x.kind==='rumour').reverse(),results=all.filter(x=>x.times&&x.day>=first-21).sort((a,b)=>b.day-a.day||Math.abs(Math.log(b.times))-Math.abs(Math.log(a.times))),lead=results.filter(x=>x.day>=first-8&&(x.times>2.5||x.times<.4)).sort((a,b)=>Math.abs(Math.log(b.times))-Math.abs(Math.log(a.times)))[0]||rumours[0]||results[0];
 S.stocks.seen=S.month*1000+fresh2();save();
 const row=x=>`<article><button data-paper="${x.id}"><small>${date(EXCHANGE.days[x.day],SHORT)}, ${esc(firm(x.id).name)}${x.kind==='rumour'?`. By ${esc(x.by)}`:''}</small><b>${esc(x.text)}</b>${x.times?`<em class="${tone(x.times-1)}">${percent(x.times-1)}</em>`:''}</button></article>`;
 return`<p class="dateline"><span>${date(today(),LONG)}</span><span>No. ${4180+now()}</span><span>€1.90, or free if you find one</span></p>${lead?`<div class="lead"><button data-paper="${lead.id}"><small>${esc(firm(lead.id).name)}${lead.by?`. By ${esc(lead.by)}`:''}</small><h3>${esc(lead.text)}</h3></button>${lead.times?`<p class="${tone(lead.times-1)}">${percent(lead.times-1)}</p>`:''}${bigChart(EXCHANGE.prices[lead.id].slice(Math.max(0,now()-63),now()+1),Math.max(0,now()-63),all.filter(x=>x.id===lead.id&&x.times))}</div>`:''}
 <div class="columns"><section><h4>This month, people are saying</h4>${rumours.filter(x=>x!==lead).map(row).join('')||'<p>Very little. It\'s almost suspicious.</p>'}</section><section><h4>What became of it</h4>${results.filter(x=>x!==lead).slice(0,7).map(row).join('')||'<p>We\'re still waiting. So is everybody.</p>'}</section><section><h4>Also</h4><p>${esc(TRADE.filler[S.month-1])}</p></section></div>`};
AFTER.market=(el,again)=>{
 const q=el.querySelector('[data-analyse]');if(q)q.onclick=()=>{S.page.analyst=1;if(!/market_/.test(S.sql.free||''))S.sql.free=`-- the last twenty days of one company, next to its own average\nSELECT day, price, volume,\n       ROUND(AVG(price) OVER (ORDER BY day_no ROWS 19 PRECEDING), 2) AS average_20_days\nFROM market_prices\nWHERE company_id = 1\nORDER BY day_no DESC\nLIMIT 20;`;save();if(S.scene==='shop')return again();work()};
 el.querySelectorAll('[data-stock]').forEach(b=>b.onclick=()=>{S.page.stock=b.dataset.stock;again(0)});el.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>{S.page.range=b.dataset.range;again()});hoverChart(el.querySelector('.stockchart'));
 const f=el.querySelector('#buyform');if(!f)return;const x=f.querySelector('#sum'),id=S.page.stock;f.querySelectorAll('[data-sum]').forEach(b=>b.onclick=()=>{x.value=b.dataset.sum;x.focus()});
 f.onsubmit=e=>{e.preventDefault();const t=x.value.replace(/[€\s]/g,''),v=Number(/,\d{1,2}$/.test(t)?t.replace(/\./g,'').replace(',','.'):t.replace(/,/g,'')),r=f.querySelector('.r');if(!(v>=1)){r.textContent='At least one euro, please.';return}if(v>S.money+.001){r.textContent=`You have ${euro(S.money)}. The rest is a wish.`;return buzz()}if(trade(id,v)){good();again()}};
 el.querySelectorAll('[data-sell]').forEach(b=>b.onclick=()=>{const own=S.stocks.own[id];if(own&&trade(id,b.dataset.sell==='1'?-Infinity:-own.n*priceOf(id)*b.dataset.sell)){good();again()}})};
AFTER.news=el=>{el.querySelectorAll('[data-paper]').forEach(b=>b.onclick=()=>{S.page.stock=b.dataset.paper;web('market')});hoverChart(el.querySelector('.stockchart'))};
